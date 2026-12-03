import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { main } from '@/cli/index';
import { RunReportSchema } from '@/pipeline/types';

let dir: string;
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'copy-cli-'));
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
  vi.stubEnv('LLM_PROVIDER', 'mock');
});
afterEach(async () => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  await rm(dir, { recursive: true, force: true });
});

describe('CLI (brief requirement 4: write results to a JSON file)', () => {
  it('writes a schema-valid report with copy, status and reasons for every product', async () => {
    const out = join(dir, 'results.json');
    expect(await main(['--output', out])).toBe(0);

    const report = RunReportSchema.parse(JSON.parse(await readFile(out, 'utf8')));
    expect(report.results).toHaveLength(5);
    for (const result of report.results) {
      expect(['accepted', 'rejected']).toContain(result.status);
      expect(result.copy?.seoTitle).toBeTruthy();
      if (result.status === 'rejected') expect(result.rejectionReasons.length).toBeGreaterThan(0);
      else expect(result.rejectionReasons).toEqual([]);
    }
  });

  it('filters with --only and exits 2 under --strict when something is rejected', async () => {
    const out = join(dir, 'only.json');
    expect(await main(['--output', out, '--only', '4', '--strict'])).toBe(2);
    const report = RunReportSchema.parse(JSON.parse(await readFile(out, 'utf8')));
    expect(report.results.map((r) => r.id)).toEqual([4]);
  });

  it('fails with a clear message on an invalid products file', async () => {
    const bad = join(dir, 'bad.json');
    await writeFile(bad, JSON.stringify([{ id: 1, handle: 'x' }]));
    await expect(main(['--input', bad, '--output', join(dir, 'x.json')])).rejects.toThrow(
      /does not match the product schema/,
    );
  });

  it('on Ctrl+C keeps the previous results file and exits 130', async () => {
    const out = join(dir, 'results.json');
    await writeFile(out, 'previous run');
    const run = main(['--output', out], { signal: AbortSignal.abort() });
    expect(await run).toBe(130);
    expect(await readFile(out, 'utf8')).toBe('previous run');
  });

  it('rejects an unknown flag instead of ignoring it', async () => {
    await expect(main(['--outptu', 'x.json'])).rejects.toThrow(/Unknown option/);
  });
});
