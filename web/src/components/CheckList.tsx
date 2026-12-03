import { CaretDownIcon, CheckCircleIcon } from '@phosphor-icons/react';
import type { Check } from '@web/lib/api';
import { StatusMark } from './StatusMark';

/** Failures first, then skipped; within each, the server's rule order. */
const ORDER = { fail: 0, skipped: 1, pass: 2 } as const;

/**
 * What needs attention is always visible. Passing checks fold into a native <details>, so
 * they stay one click away (and findable with Find in page) without burying a failure
 * under a dozen green rows.
 */
export function CheckList({ checks }: { checks: Check[] }) {
  const sorted = [...checks].sort((a, b) => ORDER[a.status] - ORDER[b.status]);
  const open = sorted.filter((c) => c.status !== 'pass');
  const passed = sorted.filter((c) => c.status === 'pass');

  return (
    <div className="card divide-y divide-rule overflow-hidden">
      {open.length > 0 && (
        <ul className="divide-y divide-rule">
          {open.map((check) => (
            <CheckRow key={check.rule} check={check} />
          ))}
        </ul>
      )}
      {passed.length > 0 && (
        <details className="group">
          <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2.5 px-5 text-sm font-semibold hover:bg-paper-2 [&::-webkit-details-marker]:hidden">
            <CheckCircleIcon
              aria-hidden
              weight="fill"
              className="size-[1.125rem] shrink-0 text-fern-600"
            />
            <span className="mr-auto">
              {passed.length} {passed.length === 1 ? 'check' : 'checks'} passed
            </span>
            <span className="text-xs font-semibold text-ink-600 group-open:hidden">Show</span>
            <span className="hidden text-xs font-semibold text-ink-600 group-open:inline">
              Hide
            </span>
            <CaretDownIcon
              aria-hidden
              className="size-4 text-ink-600 transition-transform duration-[var(--dur-steady)] group-open:rotate-180"
            />
          </summary>
          <ul className="divide-y divide-rule border-t border-rule">
            {passed.map((check) => (
              <CheckRow key={check.rule} check={check} />
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

function CheckRow({ check }: { check: Check }) {
  const status =
    check.status === 'pass' ? 'accepted' : check.status === 'skipped' ? 'skipped' : 'rejected';
  const warning = check.status === 'fail' && check.severity === 'warning';
  const failed = check.status === 'fail' && !warning;
  const skipped = check.status === 'skipped';
  return (
    <li
      className="grid grid-cols-[1.25rem_1fr] gap-x-3 px-5 py-3.5"
      data-rule={check.rule}
      data-status={check.status}
    >
      <span className={`pt-px ${warning ? '[&_*]:text-saffron-600' : ''}`}>
        {/* The visible word below carries the status; the glyph is decoration. */}
        <StatusMark status={status} label="" compact />
      </span>
      <div className="min-w-0">
        <p className="text-sm font-semibold">
          {check.label}
          {failed && <span className="ml-2 text-xs font-semibold text-oxblood-600">Failed</span>}
          {skipped && <span className="ml-2 text-xs font-semibold text-ink-600">Not run</span>}
          {warning && (
            <span className="ml-2 text-xs font-semibold text-saffron-600">Warning only</span>
          )}
        </p>
        <p className="text-sm text-ink-600">{check.message}</p>
        {check.status === 'fail' && check.evidence && check.evidence.length > 0 && (
          <p className="mt-1 text-sm break-words">
            <span className="text-ink-600">Found: </span>
            {check.evidence.map((e, i) => (
              <span key={e}>
                {i > 0 && ', '}
                <q className="font-semibold">{e}</q>
              </span>
            ))}
          </p>
        )}
      </div>
    </li>
  );
}
