import Anthropic from '@anthropic-ai/sdk';
import { describe, expect, it, vi } from 'vitest';
import {
  GENERATE_COPY_PROMPT,
  GENERATE_COPY_SYSTEM,
  GenerateCopyOutput,
} from '../prompts/generateCopy';
import { LlmError, type StructuredRequest } from '../types';
import { createAnthropicProvider, toLlmError } from './anthropic';

const MODELS = { generator: 'claude-opus-5-5', auditor: 'claude-haiku-5-5' };

const request: StructuredRequest<{ seoTitle: string; description: string }> = {
  prompt: GENERATE_COPY_PROMPT,
  role: 'generator',
  system: GENERATE_COPY_SYSTEM,
  messages: [{ role: 'user', content: 'facts' }],
  schema: GenerateCopyOutput,
  maxTokens: 2000,
  meta: { handle: 'h', attempt: 1 },
};

function fakeResponse(overrides: Record<string, unknown> = {}) {
  return {
    model: 'claude-opus-5-5',
    stop_reason: 'end_turn',
    parsed_output: { seoTitle: 'T', description: 'D' },
    usage: {
      input_tokens: 900,
      output_tokens: 150,
      cache_read_input_tokens: 600,
      cache_creation_input_tokens: 0,
    },
    ...overrides,
  };
}

function providerWith(parse: ReturnType<typeof vi.fn>) {
  const client = { beta: { messages: { parse } } } as unknown as Pick<Anthropic, 'beta'>;
  return createAnthropicProvider({ models: MODELS, client });
}

describe('Anthropic provider', () => {
  it('sends a structured-output request with caching, fallback and the role model', async () => {
    const parse = vi.fn().mockResolvedValue(fakeResponse());
    const controller = new AbortController();
    await providerWith(parse).complete(request, controller.signal);

    const [params, options] = parse.mock.calls[0] as [
      Record<string, unknown>,
      { signal: AbortSignal },
    ];
    expect(params).toMatchObject({
      model: 'claude-opus-5-5',
      max_tokens: 2000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: [{ type: 'text', text: GENERATE_COPY_SYSTEM, cache_control: { type: 'ephemeral' } }],
      messages: [{ role: 'user', content: 'facts' }],
      output_config: { effort: 'low' },
    });
    expect(params.output_config).toHaveProperty('format');
    expect(options.signal).toBe(controller.signal);
  });

  it('uses the auditor model for the auditor role', async () => {
    const parse = vi.fn().mockResolvedValue(fakeResponse());
    await providerWith(parse).complete({ ...request, role: 'auditor' });
    expect(parse.mock.calls[0]?.[0]).toMatchObject({
      model: 'claude-haiku-5-5',
      output_config: { effort: 'medium' },
    });
  });

  it('asks for a server-side fallback only on models that have one (not Haiku)', async () => {
    const parse = vi.fn().mockResolvedValue(fakeResponse());
    await providerWith(parse).complete({ ...request, role: 'auditor' });
    const params = parse.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(params).not.toHaveProperty('fallbacks');
    expect(params).not.toHaveProperty('betas');
  });

  it('returns parsed data and token usage, including cache reads', async () => {
    const result = await providerWith(vi.fn().mockResolvedValue(fakeResponse())).complete(request);
    expect(result).toMatchObject({
      data: { seoTitle: 'T', description: 'D' },
      model: 'claude-opus-5-5',
      cached: false,
      usage: { inputTokens: 900, outputTokens: 150, cacheReadTokens: 600, cacheWriteTokens: 0 },
    });
  });

  it.each([
    [{ stop_reason: 'refusal' }, 'refusal', false],
    [{ stop_reason: 'max_tokens' }, 'truncated', true],
    [{ parsed_output: null }, 'invalid_output', true],
  ])('maps %o to a %s error (retryable: %s)', async (overrides, code, retryable) => {
    const promise = providerWith(vi.fn().mockResolvedValue(fakeResponse(overrides))).complete(
      request,
    );
    await expect(promise).rejects.toMatchObject({ name: 'LlmError', code, retryable });
  });
});

describe('toLlmError', () => {
  it.each([
    [new Anthropic.AuthenticationError(401, {}, 'bad key', new Headers()), 'auth'],
    [new Anthropic.BadRequestError(400, {}, 'bad', new Headers()), 'bad_request'],
    [new Anthropic.RateLimitError(429, {}, 'slow down', new Headers()), 'provider_unavailable'],
    [new Anthropic.InternalServerError(500, {}, 'oops', new Headers()), 'provider_unavailable'],
    [new Anthropic.APIConnectionError({ message: 'offline' }), 'provider_unavailable'],
    [new Anthropic.APIUserAbortError(), 'aborted'],
    [new SyntaxError('Unexpected token'), 'invalid_output'],
    [new Error('???'), 'provider_unavailable'],
  ])('%s → %s', (error, code) => {
    expect(toLlmError(error).code).toBe(code);
  });

  it('never marks auth or bad requests as retryable', () => {
    expect(
      toLlmError(new Anthropic.AuthenticationError(401, {}, 'x', new Headers())).retryable,
    ).toBe(false);
  });

  it('passes an LlmError through unchanged', () => {
    const original = new LlmError('x', 'refusal', false);
    expect(toLlmError(original)).toBe(original);
  });
});
