import { extractQuantities } from '@/lib/numbers';
import { findMatches } from '@/lib/text';
import { CLAIM_TERMS, PRICING_PATTERNS, TESTIMONIAL_PATTERNS } from '@/domain/lexicon';
import type { Rule } from '../types';

/**
 * Grounding rules: the copy may only say what the product data says. These are the
 * deterministic half of the check; the AI claim audit covers paraphrases that no word
 * list can anticipate.
 */

const both = ({ seoTitle, description }: { seoTitle: string; description: string }) =>
  `${seoTitle}\n${description}`;

export const noPricing: Rule = {
  code: 'no_pricing',
  label: 'No prices, discounts or promotions',
  severity: 'error',
  check: (copy) => {
    const hits = findMatches(both(copy), PRICING_PATTERNS);
    return hits.length > 0
      ? {
          passed: false,
          message: 'Mentions price, discounts or promotions. Copy never quotes a price.',
          evidence: hits,
        }
      : { passed: true, message: 'No pricing.' };
  },
};

export const noTestimonials: Rule = {
  code: 'no_testimonials',
  label: 'No reviews, ratings or popularity claims',
  severity: 'error',
  check: (copy) => {
    const hits = findMatches(both(copy), TESTIMONIAL_PATTERNS);
    return hits.length > 0
      ? {
          passed: false,
          message: 'Cites reviews, customers or popularity that the data does not include.',
          evidence: hits,
        }
      : { passed: true, message: 'No social proof.' };
  },
};

export const numbersGrounded: Rule = {
  code: 'numbers_grounded',
  label: 'Every number comes from the product data',
  severity: 'error',
  check: (copy, facts) => {
    const allowed = new Set(facts.allowedNumbers);
    const unsupported = extractQuantities(both(copy)).filter(
      (q) =>
        q.kind === 'relative' || q.kind === 'percent' || q.value === null || !allowed.has(q.value),
    );
    const evidence = [...new Set(unsupported.map((q) => q.text))];
    return evidence.length > 0
      ? {
          passed: false,
          message: `Uses numbers or amounts not in the product data. Allowed: ${allowed.size > 0 ? [...allowed].join(', ') : 'none'}.`,
          evidence,
        }
      : { passed: true, message: 'All numbers match the data.' };
  },
};

export const claimsGrounded: Rule = {
  code: 'claims_grounded',
  label: 'Claims are backed by the product data',
  severity: 'error',
  check: (copy, facts) => {
    const text = both(copy);
    const unsupported: string[] = [];
    const labels: string[] = [];
    for (const term of CLAIM_TERMS) {
      const hits = findMatches(text, [term.pattern]);
      if (hits.length === 0) continue;
      const evidence = term.evidence ?? term.pattern;
      if (!evidence.test(facts.evidenceText)) {
        unsupported.push(...hits);
        labels.push(term.label);
      }
    }
    return unsupported.length > 0
      ? {
          passed: false,
          message: `Makes claims the product data does not support: ${[...new Set(labels)].join('; ')}.`,
          evidence: [...new Set(unsupported)],
        }
      : { passed: true, message: 'No unsupported claim terms.' };
  },
};
