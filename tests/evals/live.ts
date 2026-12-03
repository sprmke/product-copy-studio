/**
 * Live eval: runs the real pipeline against Claude and reports what the mock cannot show.
 *
 *   bun run eval:live              # 3 runs over the catalogue, no cache
 *   bun run eval:live --runs 5
 *
 * 1. Generation: acceptance rate, drafts needed and tokens per product across N runs.
 * 2. Claim audit: does the auditor reject the "known gap" red-team cases that the
 *    deterministic rules accept by design (tests/evals/redteam.jsonl, layer "audit")?
 *
 * Needs ANTHROPIC_API_KEY. Spends real tokens (roughly cents per run). Never runs in CI.
 * Writes a JSON report to .cache/evals/.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { createProvider } from '@/ai';
import {
  CLAIM_AUDIT_PROMPT,
  CLAIM_AUDIT_SYSTEM,
  ClaimAuditOutput,
  buildClaimAuditMessage,
  unsupportedClaims,
} from '@/ai/prompts/claimAudit';
import { loadConfig, type AppConfig } from '@/config';
import { buildFactSheet } from '@/input/facts';
import { loadProducts } from '@/input/load';
import { MAX_OUTPUT_TOKENS } from '@/pipeline/generateProduct';
import { runPipeline } from '@/pipeline/run';
import { baselineCopy } from '../helpers';

const { values } = parseArgs({ options: { runs: { type: 'string', default: '3' } } });
const runs = Number(values.runs);
if (!Number.isInteger(runs) || runs < 1) {
  console.error('--runs must be a positive whole number.');
  process.exit(1);
}

let config: AppConfig;
try {
  config = loadConfig({ ...process.env, LLM_PROVIDER: 'anthropic' });
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  console.error('\nThe live eval calls Claude. Set ANTHROPIC_API_KEY in .env first.');
  process.exit(1);
}
const provider = createProvider(config, { cache: false });
const products = await loadProducts('data/products.json');

console.log(
  `Live eval: ${runs} run(s) of ${products.length} products with ${provider.models.generator} + ${provider.models.auditor}\n`,
);

const perProduct = new Map<string, { accepted: number; drafts: number[]; tokens: number }>();
for (let run = 1; run <= runs; run += 1) {
  const report = await runPipeline(products, { provider, concurrency: 3 });
  for (const result of report.results) {
    const entry = perProduct.get(result.handle) ?? { accepted: 0, drafts: [], tokens: 0 };
    if (result.status === 'accepted') entry.accepted += 1;
    entry.drafts.push(result.attempts.length);
    entry.tokens += result.attempts.reduce(
      (sum, a) => sum + (a.usage ? a.usage.inputTokens + a.usage.outputTokens : 0),
      0,
    );
    perProduct.set(result.handle, entry);
  }
  console.log(
    `Run ${run}: ${report.summary.accepted}/${report.summary.total} accepted, ${report.summary.attempts} drafts, ${report.summary.durationMs} ms`,
  );
}

console.log('\nProduct                 accepted   avg drafts   tokens/run');
for (const [handle, e] of perProduct) {
  const avg = e.drafts.reduce((a, b) => a + b, 0) / e.drafts.length;
  console.log(
    `${handle.padEnd(22)}  ${`${e.accepted}/${runs}`.padEnd(9)}  ${avg.toFixed(1).padEnd(11)}  ${Math.round(e.tokens / runs)}`,
  );
}

// Claim audit on the known gaps
const gapCases = (await readFile('tests/evals/redteam.jsonl', 'utf8'))
  .split('\n')
  .filter(Boolean)
  .map(
    (line) => JSON.parse(line) as { id: string; handle: string; append?: string; layer?: string },
  )
  .filter((c) => c.layer === 'audit');

console.log('\nClaim audit on cases the word lists cannot catch:');
const auditResults = [];
for (const c of gapCases) {
  const product = products.find((p) => p.handle === c.handle);
  if (!product) continue;
  const base = baselineCopy(c.handle);
  const copy = { ...base, description: `${base.description} ${c.append ?? ''}`.trim() };
  const { data } = await provider.complete({
    prompt: CLAIM_AUDIT_PROMPT,
    role: 'auditor',
    system: CLAIM_AUDIT_SYSTEM,
    messages: [{ role: 'user', content: buildClaimAuditMessage(buildFactSheet(product), copy) }],
    schema: ClaimAuditOutput,
    maxTokens: MAX_OUTPUT_TOKENS,
    meta: { handle: c.handle, attempt: 1 },
  });
  const flagged = unsupportedClaims(data);
  auditResults.push({ id: c.id, caught: flagged.length > 0, flagged });
  console.log(
    `  ${flagged.length > 0 ? 'caught' : 'MISSED'}  ${c.id}${flagged.length ? `: ${flagged.join('; ')}` : ''}`,
  );
}

await mkdir('.cache/evals', { recursive: true });
const path = `.cache/evals/live-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
await writeFile(
  path,
  JSON.stringify(
    { runs, models: provider.models, perProduct: Object.fromEntries(perProduct), auditResults },
    null,
    2,
  ),
);
console.log(`\nReport: ${path}`);
