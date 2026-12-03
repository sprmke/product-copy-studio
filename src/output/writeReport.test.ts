import { mkdir, mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createMockProvider } from '@/ai/providers/mock';
import { buildReport } from '@/pipeline/run';
import { RunReportSchema } from '@/pipeline/types';
import { writeReport } from './writeReport';

describe('writeReport', () => {
  let dir: string;
  const report = buildReport([], createMockProvider(), 0);

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'copy-report-'));
  });
  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  it('validates and writes a schema-valid report', async () => {
    const path = join(dir, 'nested', 'results.json');
    await writeReport(path, report);
    const written = RunReportSchema.parse(JSON.parse(await readFile(path, 'utf8')));
    expect(written.summary).toMatchObject({ total: 0, accepted: 0, rejected: 0 });
  });

  it('leaves no temp file behind when the rename fails', async () => {
    const path = join(dir, 'results.json');
    await mkdir(path);
    await expect(writeReport(path, report)).rejects.toBeInstanceOf(Error);
    expect((await readdir(dir)).filter((file) => file.endsWith('.tmp'))).toEqual([]);
  });

  it('refuses a report that does not match the schema', async () => {
    const invalid = { ...report, summary: { ...report.summary, total: -1 } };
    await expect(writeReport(join(dir, 'bad.json'), invalid)).rejects.toThrow();
  });
});
