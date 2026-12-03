import type { ProductRow } from './api';

/**
 * Plain-language state for one product. The brief's words (accepted / rejected) stay as the
 * label; the hint says what it means for the person reading it.
 */
export type Tone = 'accepted' | 'rejected' | 'pending' | 'none';

export type ProductState = { tone: Tone; label: string; hint: string };

export function productState(row: ProductRow, pending: boolean): ProductState {
  if (pending) return { tone: 'pending', label: 'Writing', hint: 'Writing and checking drafts' };
  const result = row.result;
  if (!result) return { tone: 'none', label: 'Not written', hint: '' };
  if (result.status === 'accepted') {
    return { tone: 'accepted', label: 'Accepted', hint: 'Ready to publish' };
  }
  return {
    tone: 'rejected',
    label: 'Rejected',
    hint: result.copy ? 'Needs a person' : 'No draft came back',
  };
}

type Result = NonNullable<ProductRow['result']>;

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** One sentence under the verdict: what happened, in numbers a reader can check. */
export function verdictSummary(result: Result): string {
  const tries = result.attempts.length;
  if (result.status === 'accepted') {
    const fixed =
      tries === 1
        ? ''
        : tries === 2
          ? ' The first try broke a rule, so the AI was told why and fixed it.'
          : ` The first ${tries - 1} tries broke rules, so the AI was told why and fixed them.`;
    // A skipped check (the claim audit in demo mode) is not a pass, so never claim "every check".
    const skipped = (result.attempts.find((a) => a.status === 'accepted')?.checks ?? []).filter(
      (c) => c.status === 'skipped',
    );
    if (skipped.length === 0) return `Passed every check on ${ordinal(tries)} try.${fixed}`;
    const names = skipped.map((c) => c.label).join(' and ');
    return `Passed every check that ran on ${ordinal(tries)} try.${fixed} The ${names} did not run, so read the claims once before publishing.`;
  }
  if (!result.copy)
    return `The AI did not return a usable draft (${plural(tries, 'try', 'tries')}).`;
  return `Still breaks ${plural(result.rejectionReasons.length, 'rule', 'rules')} after ${plural(tries, 'try', 'tries')}.`;
}

function ordinal(n: number): string {
  if (n === 1) return 'the first';
  if (n === 2) return 'the second';
  if (n === 3) return 'the third';
  return `the ${String(n)}th`;
}

/** What the person should do next with a rejected product. */
export function nextStep(row: ProductRow): string | null {
  const result = row.result;
  if (!result || result.status === 'accepted') return null;
  if (!result.copy) return 'Try again. If it keeps failing, check the API key and the server log.';
  if (row.facts.findings.some((f) => f.code === 'sparse_data')) {
    return 'Add features or a short description for this product in data/products.json, then rewrite this product. The AI will not invent details to fill the space.';
  }
  return 'Rewrite this product. If the same words keep failing, the copy may need a fact the product data does not have.';
}
