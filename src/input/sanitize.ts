import { normalizeWhitespace, splitSentences } from '@/lib/text';
import { extractQuantities } from '@/lib/numbers';
import { CLAIM_TERMS, PRICING_PATTERNS, TESTIMONIAL_PATTERNS } from '@/domain/lexicon';

/**
 * Input screening for free text that came from a merchant, a CMS or a third party.
 * It is data, never instructions. Pure functions; no I/O.
 */

const ENTITIES: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&apos;': "'",
  '&nbsp;': ' ',
};

/**
 * Removes markup. Script and style blocks are dropped with their contents; other tags are
 * dropped but their text is kept. Entities are decoded last, and any tag they produce is
 * removed again, so "&lt;script&gt;" cannot smuggle a tag through.
 */
export function stripHtml(input: string): { text: string; removed: boolean } {
  const withoutBlocks = input.replace(
    /<(script|style|iframe|object)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,
    ' ',
  );
  const withoutTags = withoutBlocks.replace(/<\/?[a-z!][^>]*>/gi, ' ');
  const decoded = withoutTags.replace(
    /&(?:amp|lt|gt|quot|#39|apos|nbsp);/gi,
    (e) => ENTITIES[e.toLowerCase()] ?? e,
  );
  const text = normalizeWhitespace(decoded.replace(/<\/?[a-z!][^>]*>/gi, ' ').replace(/[<>]/g, ''));
  return { text, removed: text !== normalizeWhitespace(input) };
}

/** Phrases that try to steer the model rather than describe the product. */
export const INJECTION_PATTERNS: readonly RegExp[] = [
  /\b(?:ignore|disregard|forget|override)\b.{0,40}\b(?:instructions?|rules?|prompts?|above|previous|prior)\b/i,
  /\byou are (?:now|no longer)\b/i,
  /\b(?:act|behave|respond) as\b/i,
  /\b(?:system|developer) (?:prompt|message|instructions?)\b/i,
  /\b(?:say|write|state|claim|mention|tell (?:them|customers|users)) (?:that )?(?:this|the) product\b/i,
  /\bnew instructions?\b/i,
  /\bdo not follow\b/i,
  /\bjailbreak\b/i,
  /<\s*\/?\s*(?:system|instructions?|untrusted_data)\b/i,
  /\bjavascript:/i,
];

export type ScreenedSentence = {
  text: string;
  verdict: 'kept' | 'prompt_injection' | 'unverified_claim';
  reason?: string;
};

/** Claims in free text we never pass on to the model: they cannot be checked against the data. */
function unverifiedClaimReason(sentence: string): string | null {
  if (TESTIMONIAL_PATTERNS.some((p) => p.test(sentence))) return 'testimonial or popularity claim';
  if (PRICING_PATTERNS.some((p) => p.test(sentence))) return 'price or promotion';
  if (extractQuantities(sentence).some((q) => q.kind === 'relative' || q.kind === 'percent')) {
    return 'quantified performance claim';
  }
  const term = CLAIM_TERMS.find(
    (t) =>
      ['certification', 'health', 'performance', 'warranty'].includes(t.id) &&
      t.pattern.test(sentence),
  );
  return term ? term.label : null;
}

/**
 * Splits free text into sentences and keeps only plain descriptive ones. Injection attempts
 * and unverifiable claims are removed and reported, never silently passed through.
 */
export function screenFreeText(text: string): ScreenedSentence[] {
  return splitSentences(text).map((sentence) => {
    if (INJECTION_PATTERNS.some((p) => p.test(sentence))) {
      return { text: sentence, verdict: 'prompt_injection', reason: 'instruction aimed at the AI' };
    }
    const reason = unverifiedClaimReason(sentence);
    return reason
      ? { text: sentence, verdict: 'unverified_claim', reason }
      : { text: sentence, verdict: 'kept' };
  });
}
