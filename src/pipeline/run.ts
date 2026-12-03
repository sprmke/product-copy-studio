import { CLAIM_AUDIT_PROMPT } from '@/ai/prompts/claimAudit';
import { GENERATE_COPY_PROMPT } from '@/ai/prompts/generateCopy';
import { promptLabel } from '@/ai/prompt';
import type { LlmProvider } from '@/ai/types';
import { COPY_POLICY } from '@/domain/policy';
import type { Product } from '@/domain/product';
import { generateForProduct, type PipelineOptions } from './generateProduct';
import type { ProductResult, RunReport } from './types';

/** Runs `worker` over `items` with at most `limit` in flight, keeping input order in the result. */
export async function mapWithConcurrency<T, R>(
  items: readonly T[],
  limit: number,
  worker: (item: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  const lanes = Array.from({ length: Math.max(1, Math.min(limit, items.length)) }, async () => {
    while (next < items.length) {
      const index = next;
      next += 1;
      results[index] = await worker(items[index] as T);
    }
  });
  await Promise.all(lanes);
  return results;
}

export async function runPipeline(
  products: readonly Product[],
  options: PipelineOptions & { concurrency?: number },
): Promise<RunReport> {
  const started = performance.now();
  const results = await mapWithConcurrency(products, options.concurrency ?? 3, (product) =>
    generateForProduct(product, options),
  );
  return buildReport(results, options.provider, Math.round(performance.now() - started));
}

export function buildReport(
  results: ProductResult[],
  provider: LlmProvider,
  durationMs: number,
): RunReport {
  const attempts = results.flatMap((r) => r.attempts);
  return {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    provider: provider.name,
    models: provider.models,
    prompts: [promptLabel(GENERATE_COPY_PROMPT), promptLabel(CLAIM_AUDIT_PROMPT)],
    policy: { ...COPY_POLICY },
    summary: {
      total: results.length,
      accepted: results.filter((r) => r.status === 'accepted').length,
      rejected: results.filter((r) => r.status === 'rejected').length,
      attempts: attempts.length,
      cacheHits: attempts.filter((a) => a.cached).length,
      inputTokens: attempts.reduce((sum, a) => sum + (a.usage?.inputTokens ?? 0), 0),
      outputTokens: attempts.reduce((sum, a) => sum + (a.usage?.outputTokens ?? 0), 0),
      durationMs,
    },
    results: [...results].sort((a, b) => a.id - b.id),
  };
}
