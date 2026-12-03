import type { z } from 'zod';
import type { PromptRef } from './prompt';

export type ProviderName = 'anthropic' | 'mock';

/** Which configured model a call should use. Callers never hard-code model ids. */
export type ModelRole = 'generator' | 'auditor';

export type ChatTurn = { role: 'user' | 'assistant'; content: string };

export type StructuredRequest<T> = {
  prompt: PromptRef;
  role: ModelRole;
  system: string;
  messages: ChatTurn[];
  schema: z.ZodType<T>;
  maxTokens: number;
  /** Not sent to the model. Lets the mock pick a script and logs say what the call was for. */
  meta: { handle: string; attempt: number };
};

export type Usage = {
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
};

export type StructuredResponse<T> = {
  data: T;
  model: string;
  usage: Usage | null;
  /** True when served from the local response cache (no provider call, no cost). */
  cached: boolean;
  latencyMs: number;
};

export interface LlmProvider {
  readonly name: ProviderName;
  readonly models: Record<ModelRole, string>;
  /** The mock cannot judge claims, so the pipeline marks the audit as skipped. */
  readonly supportsClaimAudit: boolean;
  complete<T>(request: StructuredRequest<T>, signal?: AbortSignal): Promise<StructuredResponse<T>>;
}

/** A provider call that produced no usable draft. `retryable` decides if the pipeline tries again. */
export class LlmError extends Error {
  constructor(
    message: string,
    readonly code:
      | 'refusal'
      | 'truncated'
      | 'invalid_output'
      | 'provider_unavailable'
      | 'auth'
      | 'bad_request'
      | 'aborted',
    readonly retryable: boolean,
    options?: { cause?: unknown },
  ) {
    super(message, options);
    this.name = 'LlmError';
  }
}
