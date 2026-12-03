import { randomUUID } from 'node:crypto';
import { mkdir, rename, rm, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { RunReportSchema, type RunReport } from '@/pipeline/types';

/** Validates the report against its schema, then writes it atomically (temp file + rename). */
export async function writeReport(path: string, report: RunReport): Promise<void> {
  const valid = RunReportSchema.parse(report);
  await mkdir(dirname(path), { recursive: true });
  const temp = `${path}.${randomUUID()}.tmp`;
  try {
    await writeFile(temp, `${JSON.stringify(valid, null, 2)}\n`, 'utf8');
    await rename(temp, path);
  } catch (error) {
    await rm(temp, { force: true }).catch(() => undefined);
    throw error;
  }
}
