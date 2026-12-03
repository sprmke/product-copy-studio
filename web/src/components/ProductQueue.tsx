import type { ProductRow } from '@web/lib/api';
import { productState } from '@web/lib/verdict';
import { StatusMark } from './StatusMark';

type Props = {
  rows: ProductRow[];
  selectedId: number;
  pending: ReadonlySet<number>;
  onSelect: (id: number) => void;
};

/** The product list: name, then verdict and what it means, in one scan. */
export function ProductQueue({ rows, selectedId, pending, onSelect }: Props) {
  return (
    <nav aria-label="Products">
      <ul className="space-y-0.5 p-2">
        {rows.map((row) => {
          const state = productState(row, pending.has(row.product.id));
          const selected = row.product.id === selectedId;
          return (
            <li key={row.product.id}>
              <button
                type="button"
                onClick={() => {
                  onSelect(row.product.id);
                }}
                aria-current={selected ? 'true' : undefined}
                className={`w-full cursor-pointer rounded-xl px-3 py-2.5 text-left transition-colors duration-[var(--dur-steady)] ${
                  selected ? 'bg-brand-50' : 'hover:bg-paper-2'
                }`}
              >
                <span
                  className={`line-clamp-2 text-[0.9375rem] leading-snug font-semibold ${selected ? 'text-brand-700' : 'text-ink-900'}`}
                >
                  {row.product.title}
                </span>
                <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm">
                  <StatusMark status={state.tone} label={state.label} small />
                  {state.hint && <span className="text-xs text-ink-600">{state.hint}</span>}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
