import { COPY_POLICY } from '@/domain/policy';
import { countWords, findMatches, splitSentences } from '@/lib/text';
import { HYPE_PATTERNS, SUPERLATIVE_PATTERNS } from '@/domain/lexicon';
import type { Rule } from '../types';

const both = ({ seoTitle, description }: { seoTitle: string; description: string }) =>
  `${seoTitle}\n${description}`;

export const sentenceLength: Rule = {
  code: 'sentence_length',
  label: `Short sentences (≤ ${COPY_POLICY.maxSentenceWords} words)`,
  severity: 'error',
  check: ({ description }) => {
    const long = splitSentences(description).filter(
      (s) => countWords(s) > COPY_POLICY.maxSentenceWords,
    );
    return long.length > 0
      ? {
          passed: false,
          message: `${long.length} sentence${long.length > 1 ? 's are' : ' is'} longer than ${COPY_POLICY.maxSentenceWords} words.`,
          evidence: long,
        }
      : { passed: true, message: 'All sentences are short.' };
  },
};

export const noHype: Rule = {
  code: 'no_hype',
  label: 'No promotional exaggeration',
  severity: 'error',
  check: (copy) => {
    const hits = findMatches(both(copy), HYPE_PATTERNS);
    return hits.length > 0
      ? {
          passed: false,
          message: 'Uses promotional exaggeration the brand voice rules out.',
          evidence: hits,
        }
      : { passed: true, message: 'No hype words.' };
  },
};

export const noSuperlatives: Rule = {
  code: 'no_superlatives',
  label: 'No superlatives or rankings',
  severity: 'error',
  check: (copy) => {
    const hits = findMatches(both(copy), SUPERLATIVE_PATTERNS);
    return hits.length > 0
      ? {
          passed: false,
          message: 'Makes a ranking claim the product data cannot support.',
          evidence: hits,
        }
      : { passed: true, message: 'No superlatives.' };
  },
};

export const exclamationLimit: Rule = {
  code: 'exclamation_limit',
  label: `At most ${COPY_POLICY.maxExclamations} exclamation mark`,
  severity: 'error',
  check: (copy) => {
    const count = (both(copy).match(/!/g) ?? []).length;
    return count > COPY_POLICY.maxExclamations
      ? {
          passed: false,
          message: `Uses ${count} exclamation marks; friendly copy needs ${COPY_POLICY.maxExclamations} at most.`,
        }
      : { passed: true, message: `${count} exclamation mark${count === 1 ? '' : 's'}.` };
  },
};

/** Three or more capitals in a row that are not a unit or a size code. */
const SHOUTING = /\b(?!(?:S|M|L|XL|XXL|CM|MM|UK|EU|US|USB|LED)\b)[A-Z]{3,}\b/g;

export const noShouting: Rule = {
  code: 'no_shouting',
  label: 'No words in capitals',
  severity: 'warning',
  check: (copy) => {
    const hits = [...new Set(both(copy).match(SHOUTING) ?? [])];
    return hits.length > 0
      ? { passed: false, message: 'Capitalised words read as shouting.', evidence: hits }
      : { passed: true, message: 'Normal casing.' };
  },
};
