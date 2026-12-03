import {
  CLAIM_AUDIT_PROMPT,
  CLAIM_AUDIT_SYSTEM,
  ClaimAuditOutput,
  buildClaimAuditMessage,
  unsupportedClaims,
} from '@/ai/prompts/claimAudit';
import {
  GENERATE_COPY_PROMPT,
  GENERATE_COPY_SYSTEM,
  GenerateCopyOutput,
  buildGenerateCopyMessage,
  buildRepairMessage,
} from '@/ai/prompts/generateCopy';
import { LlmError, type ChatTurn, type LlmProvider, type Usage } from '@/ai/types';
import { COPY_POLICY, type GeneratedCopy } from '@/domain/policy';
import type { Product } from '@/domain/product';
import { buildFactSheet, type FactSheet } from '@/input/facts';
import { charCount, countWords } from '@/lib/text';
import type { CheckResult } from '@/validation/types';
import { rejectionReasons, runRules, verdictFrom } from '@/validation/validate';
import type { Attempt, ProductResult } from './types';

/**
 * Output ceiling for every model call. The current Opus and Haiku models always think, and
 * thinking counts against `max_tokens`, so a tight limit cuts a draft off mid-answer and
 * wastes a repair. It is a ceiling, not a cost: only the tokens used are billed.
 */
export const MAX_OUTPUT_TOKENS = 16_000;

export type PipelineOptions = {
  provider: LlmProvider;
  maxRepairAttempts?: number;
  /** Run the AI claim audit when the provider supports it. Default true. */
  claimAudit?: boolean;
  signal?: AbortSignal;
  onAttempt?: (event: { productId: number; attempt: Attempt }) => void;
};

/**
 * One product, start to finish:
 *   facts → draft → deterministic rules → AI claim audit → accept, or repair with the reasons.
 * Every draft is kept with its checks, so the output shows what was rejected and why.
 */
export async function generateForProduct(
  product: Product,
  options: PipelineOptions,
): Promise<ProductResult> {
  const facts = buildFactSheet(product);
  const maxAttempts = 1 + Math.max(0, options.maxRepairAttempts ?? COPY_POLICY.maxRepairAttempts);
  const messages: ChatTurn[] = [{ role: 'user', content: buildGenerateCopyMessage(facts) }];
  const attempts: Attempt[] = [];

  for (let n = 1; n <= maxAttempts; n += 1) {
    const attempt = await runAttempt(n, facts, messages, options);
    attempts.push(attempt);
    options.onAttempt?.({ productId: product.id, attempt });

    if (attempt.status === 'accepted') break;
    if (attempt.status === 'error' && !attempt.error?.retryable) break;
    if (attempt.copy) {
      messages.push({ role: 'assistant', content: JSON.stringify(attempt.copy) });
      messages.push({ role: 'user', content: buildRepairMessage(attempt.rejectionReasons) });
    }
  }

  return toProductResult(product, facts, attempts);
}

type AttemptWithRetry = Attempt & { error?: Attempt['error'] & { retryable?: boolean } };

async function runAttempt(
  n: number,
  facts: FactSheet,
  messages: ChatTurn[],
  options: PipelineOptions,
): Promise<AttemptWithRetry> {
  const { provider, signal } = options;
  let response;
  try {
    response = await provider.complete(
      {
        prompt: GENERATE_COPY_PROMPT,
        role: 'generator',
        system: GENERATE_COPY_SYSTEM,
        messages: [...messages],
        schema: GenerateCopyOutput,
        maxTokens: MAX_OUTPUT_TOKENS,
        meta: { handle: facts.handle, attempt: n },
      },
      signal,
    );
  } catch (error) {
    const llmError =
      error instanceof LlmError
        ? error
        : new LlmError(String(error), 'provider_unavailable', false);
    return {
      attempt: n,
      status: 'error',
      copy: null,
      checks: [],
      rejectionReasons: [`Generation failed: ${llmError.message}`],
      error: { code: llmError.code, message: llmError.message, retryable: llmError.retryable },
      model: null,
      cached: false,
      latencyMs: 0,
      usage: null,
    };
  }

  const copy = normalizeCopy(response.data);
  const checks = runRules(copy, facts);
  let usage = response.usage;
  if (verdictFrom(checks).status === 'accepted') {
    const audit = await auditClaims(copy, facts, n, options);
    checks.push(audit.check);
    usage = addUsage(usage, audit.usage);
  }
  const verdict = verdictFrom(checks);

  return {
    attempt: n,
    status: verdict.status,
    copy,
    checks,
    rejectionReasons: rejectionReasons(checks),
    model: response.model,
    cached: response.cached,
    latencyMs: response.latencyMs,
    usage,
  };
}

/** Token usage of a draft covers the generation call and its claim audit. */
function addUsage(a: Usage | null, b: Usage | null): Usage | null {
  if (!a || !b) return a ?? b;
  return {
    inputTokens: a.inputTokens + b.inputTokens,
    outputTokens: a.outputTokens + b.outputTokens,
    cacheReadTokens: a.cacheReadTokens + b.cacheReadTokens,
    cacheWriteTokens: a.cacheWriteTokens + b.cacheWriteTokens,
  };
}

/** Trim stray whitespace only. Content is never rewritten after the model; it is judged as written. */
function normalizeCopy(copy: GeneratedCopy): GeneratedCopy {
  return { seoTitle: copy.seoTitle.trim(), description: copy.description.trim() };
}

/** Neutral, so a skipped audit never reads as a pass. The message says the result. */
const AUDIT_LABEL = 'AI claim audit';

/** Runs only on drafts that already passed the rules, so a bad draft never costs a second call. Fails closed. */
async function auditClaims(
  copy: GeneratedCopy,
  facts: FactSheet,
  n: number,
  options: PipelineOptions,
): Promise<{ check: CheckResult; usage: Usage | null }> {
  const base = { rule: 'claim_audit', label: AUDIT_LABEL, severity: 'error' } as const;
  if (options.claimAudit === false) {
    return {
      check: {
        ...base,
        status: 'skipped',
        message: 'Skipped: claim audit turned off for this run.',
      },
      usage: null,
    };
  }
  if (!options.provider.supportsClaimAudit) {
    return {
      check: {
        ...base,
        status: 'skipped',
        message:
          'Skipped in demo mode: the mock provider cannot judge claims. The fact checks above still ran.',
      },
      usage: null,
    };
  }
  try {
    const { data, usage } = await options.provider.complete(
      {
        prompt: CLAIM_AUDIT_PROMPT,
        role: 'auditor',
        system: CLAIM_AUDIT_SYSTEM,
        messages: [{ role: 'user', content: buildClaimAuditMessage(facts, copy) }],
        schema: ClaimAuditOutput,
        maxTokens: MAX_OUTPUT_TOKENS,
        meta: { handle: facts.handle, attempt: n },
      },
      options.signal,
    );
    const unsupported = unsupportedClaims(data);
    const check: CheckResult =
      data.claims.length === 0
        ? {
            ...base,
            status: 'fail',
            message:
              'The claim audit returned no claims, so the draft is not accepted. The copy must state at least one checkable fact.',
          }
        : unsupported.length > 0
          ? {
              ...base,
              status: 'fail',
              message: 'The claim audit found statements the product data does not support.',
              evidence: unsupported,
            }
          : {
              ...base,
              status: 'pass',
              message: `${data.claims.length} claims checked, all supported.`,
            };
    return { check, usage };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      check: {
        ...base,
        status: 'fail',
        message: `Claim audit could not run, so the draft is not accepted: ${message}`,
      },
      usage: null,
    };
  }
}

function toProductResult(
  product: Product,
  facts: FactSheet,
  attempts: AttemptWithRetry[],
): ProductResult {
  const cleanAttempts: Attempt[] = attempts.map(({ error, ...rest }) =>
    error ? { ...rest, error: { code: error.code, message: error.message } } : rest,
  );
  const accepted = cleanAttempts.find((a) => a.status === 'accepted');
  const lastDraft = [...cleanAttempts].reverse().find((a) => a.copy !== null);
  const final = accepted ?? lastDraft ?? cleanAttempts[cleanAttempts.length - 1];
  const copy = final?.copy ?? null;

  const warnings = [
    ...facts.findings.filter((f) => f.severity === 'warning').map((f) => f.message),
    ...(final?.checks ?? [])
      .filter((c) => c.severity === 'warning' && c.status === 'fail')
      .map((c) => c.message),
  ];

  return {
    id: product.id,
    handle: product.handle,
    sourceTitle: product.title,
    status: accepted ? 'accepted' : 'rejected',
    copy,
    rejectionReasons: accepted ? [] : (final?.rejectionReasons ?? ['No draft was produced.']),
    warnings,
    inputFindings: facts.findings,
    metrics: copy
      ? { seoTitleChars: charCount(copy.seoTitle), descriptionWords: countWords(copy.description) }
      : null,
    attempts: cleanAttempts,
  };
}
