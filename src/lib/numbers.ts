/**
 * Finds the quantities a piece of text asserts: digits, number words and relative amounts
 * ("half", "twice"). Used to check that every number in the copy also appears in the facts.
 *
 * "one" is deliberately ignored: it is far more often a pronoun ("this one") than a count.
 */

const NUMBER_WORDS: Record<string, number> = {
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  dozen: 12,
  fifteen: 15,
  twenty: 20,
  thirty: 30,
  fifty: 50,
  hundred: 100,
  thousand: 1000,
  single: 1,
  pair: 2,
};

/** Relative amounts are claims about performance, never product facts in this catalogue. */
const RELATIVE_WORDS = [
  'half',
  'halves',
  'halved',
  'double',
  'doubles',
  'twice',
  'triple',
  'quarter',
];

export type QuantityMention = {
  text: string;
  value: number | null;
  kind: 'digit' | 'word' | 'relative' | 'percent';
};

const DIGIT_PATTERN = /(\d+(?:[.,]\d+)?)\s*(%|percent\b)?/gi;
const WORD_PATTERN = new RegExp(`\\b(${Object.keys(NUMBER_WORDS).join('|')})\\b`, 'gi');
const RELATIVE_PATTERN = new RegExp(`\\b(${RELATIVE_WORDS.join('|')})\\b`, 'gi');

export function extractQuantities(text: string): QuantityMention[] {
  const mentions: QuantityMention[] = [];
  for (const match of text.matchAll(DIGIT_PATTERN)) {
    const raw = match[1] ?? '';
    const value = Number(raw.replace(',', '.'));
    mentions.push({
      text: match[0].trim(),
      value: Number.isFinite(value) ? value : null,
      kind: match[2] ? 'percent' : 'digit',
    });
  }
  for (const match of text.matchAll(WORD_PATTERN)) {
    const word = (match[1] ?? '').toLowerCase();
    mentions.push({ text: match[0], value: NUMBER_WORDS[word] ?? null, kind: 'word' });
  }
  for (const match of text.matchAll(RELATIVE_PATTERN)) {
    mentions.push({ text: match[0], value: null, kind: 'relative' });
  }
  return mentions;
}

/** Every numeric value stated in the evidence text, as digits or words. */
export function numericValues(text: string): Set<number> {
  const values = new Set<number>();
  for (const mention of extractQuantities(text)) {
    if (mention.value !== null && mention.kind !== 'percent') values.add(mention.value);
  }
  return values;
}
