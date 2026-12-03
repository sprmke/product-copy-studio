import { describe, expect, it } from 'vitest';
import type { ProductRow } from './api';
import { productsToWrite } from './batch';

const row = (id: number, written: boolean): ProductRow =>
  ({ product: { id }, result: written ? {} : null }) as unknown as ProductRow;

describe('productsToWrite', () => {
  it('queues only unwritten products when some are still missing', () => {
    expect(productsToWrite([row(1, true), row(2, false), row(3, true), row(4, false)])).toEqual([
      2, 4,
    ]);
  });

  it('queues every product when the action means a full rewrite', () => {
    expect(productsToWrite([row(1, true), row(2, true)])).toEqual([1, 2]);
  });

  it('queues the whole catalogue before anything is written', () => {
    expect(productsToWrite([row(1, false), row(2, false)])).toEqual([1, 2]);
  });
});
