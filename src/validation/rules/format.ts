import { COPY_POLICY } from '@/domain/policy';
import { charCount, countWords, findMatches, words } from '@/lib/text';
import { META_TEXT_PATTERNS } from '@/domain/lexicon';
import type { Rule } from '../types';

export const seoTitleLength: Rule = {
  code: 'seo_title_length',
  label: `SEO title is 1–${COPY_POLICY.seoTitleMaxChars} characters`,
  severity: 'error',
  check: ({ seoTitle }) => {
    const length = charCount(seoTitle.trim());
    if (length === 0) return { passed: false, message: 'SEO title is empty.' };
    if (length > COPY_POLICY.seoTitleMaxChars) {
      return {
        passed: false,
        message: `SEO title is ${length} characters; the limit is ${COPY_POLICY.seoTitleMaxChars}.`,
        evidence: [seoTitle],
      };
    }
    return { passed: true, message: `${length} characters.` };
  },
};

const STOP_WORDS = new Set([
  'with',
  'and',
  'for',
  'the',
  'set',
  'pack',
  'from',
  'size',
  'extra',
  'even',
  'heat',
]);

/** The title should say what the product is, using a word from the catalogue title. */
export const seoTitleNamesProduct: Rule = {
  code: 'seo_title_names_product',
  label: 'SEO title names the product',
  severity: 'warning',
  check: ({ seoTitle }, facts) => {
    const titleWords = new Set(
      words(seoTitle.toLowerCase()).map((w) => w.replace(/[^\p{L}\p{N}-]/gu, '')),
    );
    const keywords = words(facts.title.toLowerCase())
      .map((w) => w.replace(/[^\p{L}\p{N}-]/gu, ''))
      .filter((w) => w.length > 2 && !STOP_WORDS.has(w));
    const shared = keywords.filter((w) => titleWords.has(w));
    return shared.length > 0
      ? { passed: true, message: `Uses "${shared.slice(0, 3).join('", "')}".` }
      : {
          passed: false,
          message: 'SEO title shares no keyword with the product title.',
          evidence: [seoTitle],
        };
  },
};

export const descriptionWordCount: Rule = {
  code: 'description_word_count',
  label: `Description is ${COPY_POLICY.descriptionMinWords}–${COPY_POLICY.descriptionMaxWords} words`,
  severity: 'error',
  check: ({ description }) => {
    const count = countWords(description);
    const { descriptionMinWords: min, descriptionMaxWords: max } = COPY_POLICY;
    if (count < min)
      return {
        passed: false,
        message: `Description has ${count} words; it needs at least ${min}.`,
      };
    if (count > max)
      return { passed: false, message: `Description has ${count} words; the maximum is ${max}.` };
    return { passed: true, message: `${count} words.` };
  },
};

const MARKUP_PATTERNS: readonly RegExp[] = [
  /<\/?[a-z][^>]*>/i, // HTML tags
  /&(?:[a-z]+|#\d+);/i, // HTML entities
  /\*\*|__|`/, // markdown emphasis / code
  /^\s*(?:#{1,6}\s|[-*•]\s|\d+\.\s)/m, // markdown headings and list items
  /\bhttps?:\/\/|\bwww\./i, // links
  /\p{Extended_Pictographic}/u, // emoji
];

export const plainText: Rule = {
  code: 'plain_text',
  label: 'Plain text: no HTML, markdown, links or emoji',
  severity: 'error',
  check: ({ seoTitle, description }) => {
    const hits = findMatches(`${seoTitle}\n${description}`, MARKUP_PATTERNS);
    if (/[\r\n]/.test(seoTitle)) hits.push('line break in title');
    return hits.length > 0
      ? {
          passed: false,
          message: 'Copy contains markup or formatting that a storefront would render.',
          evidence: hits,
        }
      : { passed: true, message: 'Plain text.' };
  },
};

export const noMetaText: Rule = {
  code: 'no_meta_text',
  label: 'No AI commentary or leaked instructions',
  severity: 'error',
  check: ({ seoTitle, description }) => {
    const hits = findMatches(`${seoTitle}\n${description}`, META_TEXT_PATTERNS);
    return hits.length > 0
      ? {
          passed: false,
          message:
            'Copy talks about the AI, its instructions or the source data instead of the product.',
          evidence: hits,
        }
      : { passed: true, message: 'Product copy only.' };
  },
};
