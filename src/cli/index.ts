#!/usr/bin/env bun
import { parseArgs } from 'node:util';
import { createProvider } from '@/ai';
import { loadConfig } from '@/config';
import { loadProducts } from '@/input/load';
import { writeReport } from '@/output/writeReport';
import { runPipeline } from '@/pipeline/run';
import type { RunReport } from '@/pipeline/types';

const HELP = `Generate and validate product copy.

Usage: bun run generate [options]

Options:
  -i, --input <path>        Products JSON (default: data/products.json)
  -o, --output <path>       Results JSON (default: output/results.json)
  -p, --provider <name>     mock | anthropic (default: LLM_PROVIDER or mock)
      --only <ids>          Comma-separated product ids, e.g. 1,3
  -c, --concurrency <n>     Products in flight at once (default: 3)
      --no-cache            Always call the provider; skip the response cache
      --no-audit            Skip the AI claim audit (deterministic rules still run)
      --strict              Exit with code 2 if any product is rejected
                            (Ctrl+C exits 130 and leaves the output file unchanged)
  -h, --help                Show this help`;

export async function main(
  argv: string[] = process.argv.slice(2),
  options: { signal?: AbortSignal } = {},
): Promise<number> {
  const { values } = parseArgs({
    args: argv,
    options: {
      input: { type: 'string', short: 'i', default: 'data/products.json' },
      output: { type: 'string', short: 'o', default: 'output/results.json' },
      provider: { type: 'string', short: 'p' },
      only: { type: 'string' },
      concurrency: { type: 'string', short: 'c', default: '3' },
      'no-cache': { type: 'boolean', default: false },
      'no-audit': { type: 'boolean', default: false },
      strict: { type: 'boolean', default: false },
      help: { type: 'boolean', short: 'h', default: false },
    },
    strict: true,
  });

  if (values.help) {
    console.log(HELP);
    return 0;
  }

  const config = loadConfig({
    ...process.env,
    ...(values.provider ? { LLM_PROVIDER: values.provider } : {}),
  });
  const provider = createProvider(config, { cache: !values['no-cache'] });

  let products = await loadProducts(values.input);
  if (values.only) {
    const ids = new Set(values.only.split(',').map((id) => Number(id.trim())));
    products = products.filter((p) => ids.has(p.id));
    if (products.length === 0) throw new Error(`No products match --only ${values.only}`);
  }

  const concurrency = Number(values.concurrency);
  if (!Number.isInteger(concurrency) || concurrency < 1)
    throw new Error('--concurrency must be a positive whole number');

  console.log(
    `Generating copy for ${products.length} product(s) with ${provider.name} (${provider.models.generator})…\n`,
  );
  // Ctrl+C cancels in-flight provider calls. A cancelled run is incomplete, so it must not
  // replace the last good results file.
  const controller = new AbortController();
  const onInterrupt = () => {
    controller.abort();
  };
  process.once('SIGINT', onInterrupt);
  const signal = options.signal
    ? AbortSignal.any([controller.signal, options.signal])
    : controller.signal;

  let report: RunReport;
  try {
    report = await runPipeline(products, {
      provider,
      concurrency,
      claimAudit: !values['no-audit'],
      signal,
      onAttempt: ({ productId, attempt }) => {
        const handle = products.find((p) => p.id === productId)?.handle ?? productId;
        console.log(
          `  ${String(handle).padEnd(22)} attempt ${attempt.attempt}: ${attempt.status}${attempt.cached ? ' (cache)' : ''}`,
        );
      },
    });
  } finally {
    process.off('SIGINT', onInterrupt);
  }

  if (signal.aborted) {
    console.log(`\nCancelled. ${values.output} was not changed.`);
    return 130;
  }

  await writeReport(values.output, report);
  printSummary(report, values.output);
  return values.strict && report.summary.rejected > 0 ? 2 : 0;
}

function printSummary(report: RunReport, path: string): void {
  console.log('');
  for (const result of report.results) {
    const mark = result.status === 'accepted' ? 'ACCEPTED' : 'REJECTED';
    console.log(`${mark}  #${result.id} ${result.handle}`);
    if (result.copy)
      console.log(
        `          "${result.copy.seoTitle}" (${result.metrics?.seoTitleChars} chars, ${result.metrics?.descriptionWords} words)`,
      );
    for (const reason of result.rejectionReasons) console.log(`          - ${reason}`);
  }
  const { accepted, total, attempts, cacheHits, durationMs } = report.summary;
  console.log(
    `\n${accepted}/${total} accepted, ${attempts} drafts, ${cacheHits} from cache, ${durationMs} ms.`,
  );
  console.log(`Wrote ${path}`);
}

if (import.meta.main) {
  main()
    .then((code) => process.exit(code))
    .catch((error: unknown) => {
      console.error(`\nError: ${error instanceof Error ? error.message : String(error)}`);
      process.exit(1);
    });
}
