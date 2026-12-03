/**
 * Text measurement used by both input preparation and validation.
 * Pure: no I/O. Runs in Bun, Node and the browser.
 */

const segmenter = new Intl.Segmenter('en', { granularity: 'grapheme' });

/** Visible character count (grapheme clusters), so "é" or an emoji counts as one. */
export function charCount(text: string): number {
  return Array.from(segmenter.segment(text)).length;
}

export function normalizeWhitespace(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

/** A word is any whitespace-separated token with at least one letter or digit. */
export function words(text: string): string[] {
  return normalizeWhitespace(text)
    .split(' ')
    .filter((token) => /[\p{L}\p{N}]/u.test(token));
}

export function countWords(text: string): number {
  return words(text).length;
}

const ABBREVIATIONS = ['e.g.', 'i.e.', 'etc.', 'approx.', 'vs.', 'no.', 'dia.'];

/**
 * Splits prose into sentences on . ! ? followed by whitespace. Decimals ("19.95") never
 * split because no space follows the dot; a few common abbreviations are protected.
 */
export function splitSentences(text: string): string[] {
  let guarded = normalizeWhitespace(text);
  ABBREVIATIONS.forEach((abbr, index) => {
    guarded = guarded.replaceAll(new RegExp(escapeRegExp(abbr), 'gi'), `\uE000${index}\uE000`);
  });
  return guarded
    .split(/(?<=[.!?…]["')\]]?)\s+/u)
    .map((sentence) =>
      sentence.replace(/\uE000(\d+)\uE000/g, (_, i: string) => ABBREVIATIONS[Number(i)] ?? ''),
    )
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length > 0);
}

export function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Every match of every pattern, de-duplicated ignoring case, in first-seen order. */
export function findMatches(text: string, patterns: readonly RegExp[]): string[] {
  const found = new Map<string, string>();
  for (const pattern of patterns) {
    const global = new RegExp(
      pattern.source,
      pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`,
    );
    for (const match of text.matchAll(global)) {
      const value = match[0].trim();
      if (!found.has(value.toLowerCase())) found.set(value.toLowerCase(), value);
    }
  }
  return [...found.values()];
}
