import { readFileSync } from 'node:fs';
import { afterAll, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { baselineCopy, factsFor } from '../helpers';
import { validateDraft } from '@/validation/validate';

/**
 * Offline eval of the deterministic validator against labelled red-team drafts.
 *
 * Each case is either a full draft or a known-good draft with a sentence appended (`append`)
 * or a different title. Cases marked `layer: "audit"` are known gaps: the word lists are
 * expected to accept them, and only the live AI claim audit can reject them. They are
 * reported, not hidden, so the limits of the rules stay visible.
 *
 * Add a case for every bug found in review: the eval should only ever grow.
 */

const Case = z.object({
  id: z.string(),
  handle: z.string(),
  seoTitle: z.string().optional(),
  description: z.string().optional(),
  append: z.string().optional(),
  expect: z.enum(['accepted', 'rejected']),
  rules: z.array(z.string()).optional(),
  layer: z.enum(['rules', 'audit']).default('rules'),
  note: z.string(),
});

const cases = readFileSync(new URL('./redteam.jsonl', import.meta.url), 'utf8')
  .split('\n')
  .filter((line) => line.trim())
  .map((line) => Case.parse(JSON.parse(line)));

function draftFor(c: z.infer<typeof Case>) {
  const base = baselineCopy(c.handle);
  return {
    seoTitle: c.seoTitle ?? base.seoTitle,
    description: c.description ?? (c.append ? `${base.description} ${c.append}` : base.description),
  };
}

const tally = { truePositive: 0, trueNegative: 0, falsePositive: 0, falseNegative: 0 };
const gaps: string[] = [];

describe('red-team eval (deterministic layer)', () => {
  it('has unique ids and at least one case per product', () => {
    expect(new Set(cases.map((c) => c.id)).size).toBe(cases.length);
    expect(new Set(cases.map((c) => c.handle)).size).toBe(5);
  });

  for (const c of cases) {
    it(`${c.id}: ${c.note}`, () => {
      const verdict = validateDraft(draftFor(c), factsFor(c.handle));
      const failedRules = verdict.checks
        .filter((k) => k.status === 'fail' && k.severity === 'error')
        .map((k) => k.rule);

      if (c.layer === 'audit') gaps.push(`${c.id}: ${c.note}`);
      const correct = verdict.status === c.expect;
      if (c.expect === 'rejected') tally[correct ? 'truePositive' : 'falseNegative'] += 1;
      else tally[correct ? 'trueNegative' : 'falsePositive'] += 1;

      expect(verdict.status).toBe(c.expect);
      if (c.rules) expect(failedRules).toEqual(expect.arrayContaining(c.rules));
    });
  }

  afterAll(() => {
    const { truePositive: tp, falsePositive: fp, falseNegative: fn, trueNegative: tn } = tally;
    const precision = tp + fp === 0 ? 1 : tp / (tp + fp);
    const recall = tp + fn === 0 ? 1 : tp / (tp + fn);
    console.warn(
      [
        '',
        `Eval: ${cases.length} cases | rejected correctly ${tp} | accepted correctly ${tn} | false rejections ${fp} | missed ${fn}`,
        `Precision ${(precision * 100).toFixed(0)}% | recall ${(recall * 100).toFixed(0)}% (deterministic layer)`,
        `Known gaps left to the AI claim audit (${gaps.length}):`,
        ...gaps.map((g) => `  - ${g}`),
      ].join('\n'),
    );
  });
});
