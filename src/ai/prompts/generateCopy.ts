import { COPY_POLICY, GeneratedCopySchema } from '@/domain/policy';
import type { FactSheet } from '@/input/facts';
import { definePrompt } from '../prompt';
import { UNTRUSTED_DATA_RULE, inlineValue, wrapUntrusted } from '../untrusted';

export const GENERATE_COPY_PROMPT = definePrompt({ id: 'generate_copy', version: '2026-12-02.1' });

export const GenerateCopyOutput = GeneratedCopySchema;

const P = COPY_POLICY;

/**
 * Static for every product and every attempt, so it is the cacheable prefix.
 * Product data goes in the user turn, never here.
 */
export const GENERATE_COPY_SYSTEM = `You write product copy for an online homewares store.

For the product in <product_facts>, write:
1. seoTitle: at most ${P.seoTitleMaxChars} characters including spaces. Say what the product is first, using words from the product title. Add one useful detail from the facts if it fits.
2. description: ${P.descriptionMinWords} to ${P.descriptionMaxWords} words. Aim for about 100. Plain prose in one or two paragraphs.

Brand voice: friendly, practical and honest. Short sentences, each under ${P.maxSentenceWords} words. Talk to the shopper as "you". Say what the product is, what it is made of and how they would use it.

Hard rules. Every draft is checked automatically and rejected if it breaks one:
- Use only the facts given. Do not add specifications, measurements, numbers, materials, certifications, safety, care or cleaning instructions, compatibility, origin, durability, environmental, health or performance claims that the facts do not state.
- Everyday uses must follow directly from what the product is (a coffee dripper brews coffee). Do not describe results, such as taste, speed or savings.
- Write numbers and measurements exactly as the facts give them. Do not invent counts or fractions.
- Never mention price, value, discounts, sales, shipping or stock.
- No promotional exaggeration: no "revolutionary", "best", "perfect", "ultimate", "amazing", "premium", "luxury" or similar, and no superlatives or comparisons with other products.
- No reviews, ratings, testimonials or popularity claims.
- At most ${P.maxExclamations} exclamation mark. No markdown, HTML, lists, links or emoji.
- When the facts are thin, describe what is known plainly. Do not pad the text with invented detail.

${UNTRUSTED_DATA_RULE}`;

function list(items: string[]): string {
  return items.length > 0 ? items.map((item) => inlineValue(item)).join(', ') : '(none given)';
}

/** The facts turn, shared by the writer and the claim auditor. */
export function buildFactsMessage(facts: FactSheet): string {
  const lines = [
    '<product_facts>',
    `title: ${inlineValue(facts.title)}`,
    `materials: ${list(facts.materials)}`,
    `dimensions: ${facts.dimensions ? inlineValue(facts.dimensions) : '(none given)'}`,
    `features: ${list(facts.features)}`,
    '</product_facts>',
  ];
  if (facts.referenceText) {
    lines.push(
      '',
      'Reference text from the existing listing:',
      wrapUntrusted('existing_description', facts.referenceText),
    );
  }
  return lines.join('\n');
}

export function buildGenerateCopyMessage(facts: FactSheet): string {
  return [buildFactsMessage(facts), '', 'Write the seoTitle and description now.'].join('\n');
}

/** Feedback turn after a rejected draft: the validator's reasons, verbatim. */
export function buildRepairMessage(reasons: string[]): string {
  return [
    'That draft was rejected by the automated checks:',
    ...reasons.map((reason) => `- ${reason}`),
    '',
    'Write a new seoTitle and description that fix every point above. Keep everything else within the rules. Do not add new claims to make up length.',
  ].join('\n');
}
