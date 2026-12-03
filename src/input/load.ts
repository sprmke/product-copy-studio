import { readFile } from 'node:fs/promises';
import { ProductListSchema, type Product } from '@/domain/product';

/** Reads and validates the catalogue file. Bad input fails fast with the exact field at fault. */
export async function loadProducts(path: string): Promise<Product[]> {
  let raw: unknown;
  try {
    raw = JSON.parse(await readFile(path, 'utf8'));
  } catch (error) {
    throw new Error(
      `Could not read ${path}: ${error instanceof Error ? error.message : String(error)}`,
      { cause: error },
    );
  }
  const parsed = ProductListSchema.safeParse(raw);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `- [${i.path.join('.')}] ${i.message}`)
      .join('\n');
    throw new Error(`${path} does not match the product schema:\n${issues}`);
  }
  return parsed.data;
}
