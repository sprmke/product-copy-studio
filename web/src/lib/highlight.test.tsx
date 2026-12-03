import { describe, expect, it } from 'vitest';
import { segment } from './highlight';

describe('segment', () => {
  it('returns one plain segment when nothing is flagged', () => {
    expect(segment('Plain copy.', [])).toEqual([{ text: 'Plain copy.', mark: null }]);
  });

  it('marks every occurrence, ignoring case', () => {
    expect(segment('Approved. FDA approved.', [{ text: 'approved', labels: ['Claims'] }])).toEqual([
      { text: 'Approved', mark: ['Claims'] },
      { text: '. FDA ', mark: null },
      { text: 'approved', mark: ['Claims'] },
      { text: '.', mark: null },
    ]);
  });

  it('merges overlapping flags into one mark that keeps every label', () => {
    expect(
      segment('best ever pan', [
        { text: 'best ever', labels: ['Hype'] },
        { text: 'best', labels: ['Superlative'] },
      ]),
    ).toEqual([
      { text: 'best ever', mark: ['Hype', 'Superlative'] },
      { text: ' pan', mark: null },
    ]);
  });

  it('keeps "50% off" as one mark when two rules flag parts of it', () => {
    expect(
      segment('Now 50% off.', [
        { text: '50%', labels: ['Numbers'] },
        { text: '50% off', labels: ['Pricing'] },
      ]),
    ).toEqual([
      { text: 'Now ', mark: null },
      { text: '50% off', mark: ['Numbers', 'Pricing'] },
      { text: '.', mark: null },
    ]);
  });

  it('ignores blank needles', () => {
    expect(segment('abc', [{ text: '  ', labels: ['x'] }])).toEqual([{ text: 'abc', mark: null }]);
  });
});
