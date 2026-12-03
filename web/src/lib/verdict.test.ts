import { describe, expect, it } from 'vitest';
import type { ProductRow } from './api';
import { nextStep, productState, verdictSummary } from './verdict';

type Result = NonNullable<ProductRow['result']>;

type Check = Result['attempts'][number]['checks'][number];

const attempt = (status: 'accepted' | 'rejected' | 'error', checks: Partial<Check>[] = []) =>
  ({ status, checks }) as Result['attempts'][number];

function row(result: Partial<Result> | null, findings: string[] = []): ProductRow {
  return {
    product: { id: 1 },
    facts: { findings: findings.map((code) => ({ code })) },
    result: result
      ? ({
          status: 'accepted',
          copy: { seoTitle: 't', description: 'd' },
          rejectionReasons: [],
          attempts: [attempt('accepted')],
          ...result,
        } as Result)
      : null,
  } as unknown as ProductRow;
}

describe('productState', () => {
  it('names each state in plain words, keeping the brief’s accepted / rejected', () => {
    expect(productState(row(null), false)).toEqual({
      tone: 'none',
      label: 'Not written',
      hint: '',
    });
    expect(productState(row(null), true).tone).toBe('pending');
    expect(productState(row({}), false)).toMatchObject({
      label: 'Accepted',
      hint: 'Ready to publish',
    });
    expect(productState(row({ status: 'rejected' }), false)).toMatchObject({
      label: 'Rejected',
      hint: 'Needs a person',
    });
    expect(productState(row({ status: 'rejected', copy: null }), false).hint).toBe(
      'No draft came back',
    );
  });
});

describe('verdictSummary', () => {
  it('says how many tries it took and that earlier ones were fixed', () => {
    expect(verdictSummary(row({})['result'] as Result)).toBe(
      'Passed every check on the first try.',
    );
    const two = row({ attempts: [attempt('rejected'), attempt('accepted')] }).result as Result;
    expect(verdictSummary(two)).toBe(
      'Passed every check on the second try. The first try broke a rule, so the AI was told why and fixed it.',
    );
  });

  it('never says "every check" when a check was skipped', () => {
    const skipped = row({
      attempts: [
        attempt('accepted', [
          { rule: 'no_hype', status: 'pass' },
          { rule: 'claim_audit', label: 'AI claim audit', status: 'skipped' },
        ]),
      ],
    }).result as Result;
    expect(verdictSummary(skipped)).toBe(
      'Passed every check that ran on the first try. The AI claim audit did not run, so read the claims once before publishing.',
    );
  });

  it('counts the rules a rejected product still breaks', () => {
    const r = row({
      status: 'rejected',
      rejectionReasons: ['a'],
      attempts: [attempt('rejected'), attempt('rejected'), attempt('rejected')],
    }).result as Result;
    expect(verdictSummary(r)).toBe('Still breaks 1 rule after 3 tries.');
  });
});

describe('nextStep', () => {
  it('asks for more data when the facts are thin, instead of suggesting a rewrite', () => {
    expect(nextStep(row({ status: 'rejected' }, ['sparse_data']))).toMatch(/^Add features/);
    expect(nextStep(row({ status: 'rejected' }))).toMatch(/^Rewrite this product/);
    expect(nextStep(row({}))).toBeNull();
  });
});
