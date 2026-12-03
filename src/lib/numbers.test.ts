import { describe, expect, it } from 'vitest';
import { extractQuantities, numericValues } from './numbers';

describe('extractQuantities', () => {
  it('finds digits, decimals and percentages', () => {
    const found = extractQuantities('26 cm, 19.95 and 50% off');
    expect(found.map((q) => [q.text, q.value, q.kind])).toEqual([
      ['26', 26, 'digit'],
      ['19.95', 19.95, 'digit'],
      ['50%', 50, 'percent'],
    ]);
  });
  it('reads number words and ignores "one"', () => {
    expect(
      extractQuantities('This one has three holes and two spouts').map((q) => q.value),
    ).toEqual([3, 2]);
  });
  it('flags relative amounts as claims with no value', () => {
    expect(extractQuantities('cuts drying time in half, twice as fast')).toEqual([
      { text: 'half', value: null, kind: 'relative' },
      { text: 'twice', value: null, kind: 'relative' },
    ]);
  });
  it('treats leading zeros as the same number ("size 02" is 2)', () => {
    expect(numericValues('fits size 02 filters')).toEqual(new Set([2]));
  });
});
