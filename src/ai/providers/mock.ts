import { GENERATE_COPY_PROMPT } from '../prompts/generateCopy';
import {
  LlmError,
  type LlmProvider,
  type StructuredRequest,
  type StructuredResponse,
} from '../types';
import { MOCK_SCRIPT } from './mockScript';

export const MOCK_MODELS = { generator: 'mock-scripted', auditor: 'mock-none' } as const;

/**
 * Offline provider. Returns scripted drafts (see `mockScript.ts`) so the whole pipeline,
 * the UI and the tests run without a key or network. It cannot judge claims, so the
 * pipeline records the AI claim audit as skipped.
 */
export function createMockProvider(
  options: { script?: typeof MOCK_SCRIPT; latencyMs?: number } = {},
): LlmProvider {
  const script = options.script ?? MOCK_SCRIPT;
  const latency = options.latencyMs ?? 0;

  return {
    name: 'mock',
    models: { ...MOCK_MODELS },
    supportsClaimAudit: false,
    async complete<T>(
      request: StructuredRequest<T>,
      signal?: AbortSignal,
    ): Promise<StructuredResponse<T>> {
      if (request.prompt.id !== GENERATE_COPY_PROMPT.id) {
        throw new LlmError(
          `The mock provider has no script for prompt "${request.prompt.id}".`,
          'bad_request',
          false,
        );
      }
      if (latency > 0) await sleep(latency, signal);
      if (signal?.aborted) throw new LlmError('Request cancelled.', 'aborted', false);

      const drafts = script[request.meta.handle];
      if (!drafts || drafts.length === 0) {
        throw new LlmError(
          `The mock provider has no script for "${request.meta.handle}".`,
          'bad_request',
          false,
        );
      }
      // Past the end of the script, repeat the last draft (a model that stopped improving).
      const draft = drafts[Math.min(request.meta.attempt, drafts.length) - 1];
      const parsed = request.schema.safeParse(draft);
      if (!parsed.success)
        throw new LlmError('Mock draft does not match the schema.', 'invalid_output', true);

      return {
        data: parsed.data,
        model: MOCK_MODELS[request.role],
        usage: null,
        cached: false,
        latencyMs: latency,
      };
    },
  };
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', done);
      resolve();
    };
    const timer = setTimeout(done, ms);
    signal?.addEventListener('abort', done, { once: true });
  });
}
