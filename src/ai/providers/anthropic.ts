import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import {
  LlmError,
  type LlmProvider,
  type ModelRole,
  type StructuredRequest,
  type StructuredResponse,
} from '../types';

/**
 * The only file that talks to a live LLM. `scripts/check-ai-gateway.ts` fails CI if the SDK
 * or a provider host appears anywhere else.
 *
 * - Structured output: `output_config.format` from the zod schema, parsed by the SDK.
 * - Prompt caching: the system prompt is identical for every product and attempt, so it
 *   carries `cache_control` and later calls read it from cache.
 * - Refusals: server-side fallback (`fallbacks: "default"`) re-runs a declined request on a
 *   fallback model; if the whole chain declines we raise a typed, non-retryable error.
 *   Haiku models have no server-side fallback, so their requests do not ask for one and a
 *   refusal there fails the claim audit closed.
 * - Retries: the SDK retries 408/409/429/5xx and connection errors with backoff.
 */

export type AnthropicProviderOptions = {
  apiKey?: string;
  models: Record<ModelRole, string>;
  /** Copywriting is a short, well-specified task; `low` keeps latency and cost down. */
  effort?: Partial<Record<ModelRole, 'low' | 'medium' | 'high'>>;
  timeoutMs?: number;
  maxRetries?: number;
  /** Injected in tests. */
  client?: Pick<Anthropic, 'beta'>;
};

/** Models with no server-side refusal fallback. Sending `fallbacks` to them does nothing. */
const NO_SERVER_FALLBACK = /^claude-haiku-/;

export function createAnthropicProvider(options: AnthropicProviderOptions): LlmProvider {
  const client =
    options.client ??
    new Anthropic({
      ...(options.apiKey ? { apiKey: options.apiKey } : {}),
      timeout: options.timeoutMs ?? 60_000,
      maxRetries: options.maxRetries ?? 3,
    });
  const effort = { generator: 'low', auditor: 'medium', ...options.effort } as const;

  return {
    name: 'anthropic',
    models: options.models,
    supportsClaimAudit: true,
    async complete<T>(
      request: StructuredRequest<T>,
      signal?: AbortSignal,
    ): Promise<StructuredResponse<T>> {
      const model = options.models[request.role];
      const started = performance.now();
      let response;
      try {
        response = await client.beta.messages.parse(
          {
            model,
            max_tokens: request.maxTokens,
            ...(NO_SERVER_FALLBACK.test(model)
              ? {}
              : { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const }),
            output_config: {
              format: betaZodOutputFormat(request.schema),
              effort: effort[request.role],
            },
            system: [{ type: 'text', text: request.system, cache_control: { type: 'ephemeral' } }],
            messages: request.messages,
          },
          signal ? { signal } : undefined,
        );
      } catch (error) {
        throw toLlmError(error);
      }

      if (response.stop_reason === 'refusal') {
        throw new LlmError('The model declined to write this copy.', 'refusal', false);
      }
      if (response.stop_reason === 'max_tokens') {
        throw new LlmError('The response was cut off before it finished.', 'truncated', true);
      }
      if (!response.parsed_output) {
        throw new LlmError(
          'The response did not match the expected JSON shape.',
          'invalid_output',
          true,
        );
      }

      return {
        data: response.parsed_output,
        model: response.model,
        cached: false,
        latencyMs: Math.round(performance.now() - started),
        usage: {
          inputTokens: response.usage.input_tokens,
          outputTokens: response.usage.output_tokens,
          cacheReadTokens: response.usage.cache_read_input_tokens ?? 0,
          cacheWriteTokens: response.usage.cache_creation_input_tokens ?? 0,
        },
      };
    },
  };
}

/** Typed SDK errors, most specific first. Never string-match on messages. */
export function toLlmError(error: unknown): LlmError {
  if (error instanceof LlmError) return error;
  if (error instanceof Anthropic.APIUserAbortError)
    return new LlmError('Request cancelled.', 'aborted', false, { cause: error });
  if (
    error instanceof Anthropic.AuthenticationError ||
    error instanceof Anthropic.PermissionDeniedError
  ) {
    return new LlmError(
      'The Anthropic API key is missing or not allowed to use this model.',
      'auth',
      false,
      { cause: error },
    );
  }
  if (error instanceof Anthropic.BadRequestError || error instanceof Anthropic.NotFoundError) {
    return new LlmError(
      `The provider rejected the request: ${error.message}`,
      'bad_request',
      false,
      { cause: error },
    );
  }
  if (
    error instanceof Anthropic.RateLimitError ||
    error instanceof Anthropic.InternalServerError ||
    error instanceof Anthropic.APIConnectionError
  ) {
    // The SDK has already retried with backoff by the time we see these.
    return new LlmError(
      'The provider is unavailable or rate limited. Try again shortly.',
      'provider_unavailable',
      false,
      { cause: error },
    );
  }
  if (error instanceof Anthropic.APIError) {
    return new LlmError(`Provider error: ${error.message}`, 'provider_unavailable', false, {
      cause: error,
    });
  }
  if (error instanceof SyntaxError) {
    return new LlmError('The response was not valid JSON.', 'invalid_output', true, {
      cause: error,
    });
  }
  return new LlmError(
    error instanceof Error ? error.message : 'Unknown provider error.',
    'provider_unavailable',
    false,
    { cause: error },
  );
}
