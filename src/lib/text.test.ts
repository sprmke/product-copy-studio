import { describe, expect, it } from 'vitest';
import { charCount, countWords, findMatches, splitSentences } from './text';

describe('charCount', () => {
  it('counts graphemes, not UTF-16 units', () => {
    expect(charCount('café')).toBe(4);
    expect(charCount('👍🏽 ok')).toBe(4);
  });
});

describe('countWords', () => {
  it('counts whitespace-separated tokens', () => {
    expect(countWords('Short sentences.  Plain   words.')).toBe(4);
  });
  it('treats hyphenated words and numbers with units as written', () => {
    expect(countWords('Pre-seasoned skillet, 26 cm.')).toBe(4);
  });
  it('ignores stray punctuation tokens', () => {
    expect(countWords('Oak servers - 30 cm')).toBe(4);
  });
  it('returns 0 for empty or blank text', () => {
    expect(countWords('')).toBe(0);
    expect(countWords('   ')).toBe(0);
  });
});

describe('splitSentences', () => {
  it('splits on terminal punctuation', () => {
    expect(splitSentences('One. Two! Three? Four')).toEqual(['One.', 'Two!', 'Three?', 'Four']);
  });
  it('does not split decimals or common abbreviations', () => {
    expect(splitSentences('It costs 19.95 today. Use it e.g. for tea.')).toEqual([
      'It costs 19.95 today.',
      'Use it e.g. for tea.',
    ]);
  });
  it('keeps closing quotes with their sentence', () => {
    expect(splitSentences('She said "hi." Then left.')).toEqual(['She said "hi."', 'Then left.']);
  });
});

describe('findMatches', () => {
  it('returns each match once, ignoring case, in first-seen order', () => {
    expect(findMatches('Approved. FDA approved. fda', [/\bapproved\b/i, /\bfda\b/i])).toEqual([
      'Approved',
      'FDA',
    ]);
  });
});
