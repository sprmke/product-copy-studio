import { describe, expect, it } from 'vitest';
import { ProductListSchema } from './product';

const product = (id: number, handle: string) => ({
  id,
  handle,
  title: 'Stoneware mug',
  price: 18,
  materials: [],
  dimensions: '',
  features: [],
  tags: [],
  existing_description: '',
});

describe('ProductListSchema', () => {
  it('accepts a valid catalogue', () => {
    expect(ProductListSchema.safeParse([product(1, 'mug')]).success).toBe(true);
  });

  it('rejects duplicate ids and handles', () => {
    expect(ProductListSchema.safeParse([product(1, 'mug'), product(1, 'cup')]).success).toBe(false);
    expect(ProductListSchema.safeParse([product(1, 'mug'), product(2, 'mug')]).success).toBe(false);
  });

  it('rejects an unknown field instead of ignoring it', () => {
    expect(ProductListSchema.safeParse([{ ...product(1, 'mug'), surprise: true }]).success).toBe(
      false,
    );
  });
});
