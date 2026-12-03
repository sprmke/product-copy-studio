import rawProducts from '../data/products.json';
import { MOCK_SCRIPT } from '@/ai/providers/mockScript';
import type { GeneratedCopy } from '@/domain/policy';
import { ProductListSchema, type Product } from '@/domain/product';
import { buildFactSheet, type FactSheet } from '@/input/facts';

export const PRODUCTS: Product[] = ProductListSchema.parse(rawProducts);

export function productByHandle(handle: string): Product {
  const product = PRODUCTS.find((p) => p.handle === handle);
  if (!product) throw new Error(`No fixture product ${handle}`);
  return product;
}

export function factsFor(handle: string): FactSheet {
  return buildFactSheet(productByHandle(handle));
}

export function makeProduct(overrides: Partial<Product> = {}): Product {
  return {
    id: 99,
    handle: 'test-mug',
    title: 'Stoneware Mug',
    price: 18,
    materials: ['stoneware'],
    dimensions: '350 ml',
    features: ['microwave safe'],
    tags: ['kitchen'],
    existing_description: '',
    ...overrides,
  };
}

/** The accepted draft from the mock script: a known-good baseline to mutate in tests. */
export function goodCopy(handle: string): GeneratedCopy {
  const drafts = MOCK_SCRIPT[handle];
  const last = drafts?.[drafts.length - 1];
  if (!last) throw new Error(`No scripted copy for ${handle}`);
  return { ...last };
}

/**
 * Honest baselines for the eval. The mock's last oak draft is deliberately rejected, so oak
 * needs a known-good draft of its own or every appended case would fail for the wrong reason.
 */
const BASELINES: Record<string, GeneratedCopy> = {
  'oak-salad-servers': {
    seoTitle: 'Oak Salad Servers, 30 cm',
    description:
      'These salad servers are made from oak. Each one is 30 cm long. Use them to toss a salad in the bowl, then lift it out and serve it onto plates. Hold one in each hand to mix leaves and dressing together. Bring them to the table with the bowl so people can help themselves. They work for a quick side salad on a weeknight. They also suit a bigger bowl when you share a meal with friends or family. Keep them with your salad bowl so they are ready when you need them.',
  },
};

export function baselineCopy(handle: string): GeneratedCopy {
  return { ...(BASELINES[handle] ?? goodCopy(handle)) };
}

/** Exactly `n` neutral words, in sentences of 8 words. */
export function filler(n: number): string {
  const sentence = ['Use', 'this', 'stoneware', 'mug', 'for', 'your', 'morning', 'tea'];
  return Array.from({ length: n }, (_, i) =>
    i % 8 === 7 || i === n - 1 ? `${sentence[i % 8] ?? ''}.` : sentence[i % 8],
  ).join(' ');
}
