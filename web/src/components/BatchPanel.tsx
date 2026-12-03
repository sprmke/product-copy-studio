import {
  ArrowClockwiseIcon,
  ArrowRightIcon,
  DownloadSimpleIcon,
  PencilSimpleLineIcon,
  XCircleIcon,
} from '@phosphor-icons/react';
import type { ProductRow } from '@web/lib/api';
import { ProductQueue } from './ProductQueue';
import { StatusMark } from './StatusMark';

type Props = {
  rows: ProductRow[];
  selectedId: number;
  pending: ReadonlySet<number>;
  /** Progress of a "write all" run, so the count stays honest while drafts are rewritten. */
  run: { total: number; finished: number } | null;
  onSelect: (id: number) => void;
  onWriteAll: () => void;
};

/**
 * The batch in one place: where it stands, who needs a person, one primary action, and the
 * product list. Secondary actions are outline buttons so the next step stays obvious.
 */
export function BatchPanel({ rows, selectedId, pending, run, onSelect, onWriteAll }: Props) {
  const done = rows.filter((r) => r.result);
  const accepted = done.filter((r) => r.result?.status === 'accepted').length;
  const rejectedRows = done.filter((r) => r.result?.status === 'rejected');
  const rejected = rejectedRows.length;
  const notWritten = rows.length - done.length;
  const busy = pending.size > 0;
  const allWritten = notWritten === 0;

  const headline = run
    ? `Writing copy. ${String(run.finished)} of ${String(run.total)} done.`
    : busy
      ? 'Writing copy…'
      : done.length === 0
        ? `${String(rows.length)} products are waiting for copy.`
        : rejected > 0
          ? `${String(rejected)} ${rejected === 1 ? 'product needs' : 'products need'} a person.`
          : notWritten > 0
            ? `${String(notWritten)} ${notWritten === 1 ? 'product' : 'products'} still to write.`
            : `All ${String(rows.length)} products accepted.`;

  const subline =
    run || busy || done.length === 0
      ? null
      : rejected > 0
        ? notWritten > 0
          ? `${String(notWritten)} still to write. ${String(accepted)} of ${String(done.length)} accepted.`
          : `${String(accepted)} of ${String(done.length)} products accepted.`
        : notWritten > 0
          ? `${String(accepted)} of ${String(done.length)} written accepted.`
          : 'Ready to download the results.';

  return (
    <section
      id="product-list"
      aria-labelledby="batch-heading"
      className="card self-start overflow-hidden lg:sticky lg:top-6"
    >
      <div className="space-y-4 border-b border-rule p-5">
        <div className="space-y-1">
          <h2 id="batch-heading" className="text-sm font-semibold text-ink-600">
            Products
          </h2>
          <p className="text-lg leading-snug font-bold" role="status" aria-live="polite">
            {headline}
          </p>
          {subline && <p className="text-sm text-ink-600">{subline}</p>}
        </div>

        {(done.length > 0 || run) && (
          <BatchBar
            accepted={accepted}
            rejected={rejected}
            total={rows.length}
            writing={run ? run.total - run.finished : 0}
          />
        )}

        {done.length > 0 && !busy && (
          <ul aria-label="Batch status" className="flex flex-wrap gap-x-4 gap-y-1">
            {accepted > 0 && (
              <li>
                <StatusMark status="accepted" label={`${String(accepted)} accepted`} small />
              </li>
            )}
            {rejected > 0 && (
              <li>
                <StatusMark status="rejected" label={`${String(rejected)} rejected`} small />
              </li>
            )}
            {notWritten > 0 && (
              <li>
                <StatusMark status="none" label={`${String(notWritten)} not written`} small />
              </li>
            )}
          </ul>
        )}
      </div>

      {rejectedRows.length > 0 && !busy && (
        <div className="space-y-2 border-b border-rule p-5">
          <h3 className="text-sm font-semibold text-ink-600">Needs a person</h3>
          <ul className="space-y-2">
            {rejectedRows.map((row) => (
              <li key={row.product.id}>
                <button
                  type="button"
                  className="btn btn-quiet btn-sm w-full justify-start gap-2"
                  onClick={() => {
                    onSelect(row.product.id);
                  }}
                >
                  <XCircleIcon
                    aria-hidden
                    weight="fill"
                    className="size-4 shrink-0 text-oxblood-600"
                  />
                  <span className="truncate">Review {shortTitle(row.product.title)}</span>
                  <ArrowRightIcon aria-hidden weight="bold" className="ml-auto size-4 shrink-0" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="border-b border-rule p-5">
        <div className="space-y-2">
          {allWritten && !busy ? (
            <>
              <a
                href="/api/report"
                download="results.json"
                className="btn btn-primary btn-lg w-full"
              >
                <DownloadSimpleIcon aria-hidden weight="bold" className="size-4" />
                Download results
              </a>
              <button
                type="button"
                className="btn btn-quiet w-full"
                onClick={onWriteAll}
                disabled={busy}
              >
                <ArrowClockwiseIcon aria-hidden weight="bold" className="size-4" />
                Rewrite every product
              </button>
            </>
          ) : (
            <button
              type="button"
              className="btn btn-primary btn-lg w-full"
              onClick={onWriteAll}
              disabled={busy}
            >
              {busy ? (
                <ArrowClockwiseIcon aria-hidden weight="bold" className="spin size-4" />
              ) : (
                <PencilSimpleLineIcon aria-hidden weight="bold" className="size-4" />
              )}
              {busy
                ? 'Writing…'
                : done.length === 0
                  ? `Write copy for all ${String(rows.length)}`
                  : `Write the remaining ${String(notWritten)}`}
            </button>
          )}
        </div>
      </div>

      <ProductQueue rows={rows} selectedId={selectedId} pending={pending} onSelect={onSelect} />
    </section>
  );
}

/** Short product name for the "Review …" jump, without the long SEO-style title. */
function shortTitle(title: string): string {
  const cut = title.split(/[,:(–—-]/u)[0]?.trim() ?? title;
  return cut.length > 28 ? `${cut.slice(0, 27)}…` : cut;
}

/** Where the batch stands, as one bar. The legend under it carries the words. */
function BatchBar({
  accepted,
  rejected,
  writing,
  total,
}: {
  accepted: number;
  rejected: number;
  writing: number;
  total: number;
}) {
  const rest = writing > 0 ? writing : total - accepted - rejected;
  return (
    <div aria-hidden className="flex h-1.5 gap-0.5 overflow-hidden rounded-full">
      {writing > 0 ? (
        <span className="rounded-full bg-brand-500" style={{ flex: total - writing }} />
      ) : (
        <>
          {accepted > 0 && <span className="rounded-full bg-fern-600" style={{ flex: accepted }} />}
          {rejected > 0 && (
            <span className="rounded-full bg-oxblood-600" style={{ flex: rejected }} />
          )}
        </>
      )}
      {rest > 0 && <span className="rounded-full bg-paper-2" style={{ flex: rest }} />}
    </div>
  );
}
