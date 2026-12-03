import type { ProductRow } from './api';

/**
 * The products a batch write should cover. When anything is still unwritten, the action
 * means "write the remaining"; only those products are queued. Once every product has a
 * result, the same action means "rewrite every product".
 */
export function productsToWrite(rows: readonly ProductRow[]): number[] {
  const missing = rows.filter((row) => !row.result).map((row) => row.product.id);
  return missing.length > 0 ? missing : rows.map((row) => row.product.id);
}
