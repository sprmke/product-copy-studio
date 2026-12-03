import { InfoIcon, ProhibitIcon, WarningIcon } from '@phosphor-icons/react';
import type { ProductRow } from '@web/lib/api';

/**
 * What the AI was allowed to use, and what was taken out first. Words a merchant knows:
 * no "untrusted", no "screening".
 */
export function SourcePanel({ row }: { row: ProductRow }) {
  const { product, facts } = row;
  const removed = facts.findings.filter(
    (f) => f.code === 'prompt_injection_removed' || f.code === 'unverified_claim_removed',
  );
  const notes = facts.findings.filter(
    (f) => f.code !== 'prompt_injection_removed' && f.code !== 'unverified_claim_removed',
  );
  const fields: [string, string][] = [
    ['Name', facts.title || product.title],
    ['Made of', facts.materials.join(', ') || 'Not given'],
    ['Size', facts.dimensions || 'Not given'],
    ['Features', facts.features.join(', ') || 'None given'],
  ];

  return (
    <div className="space-y-7">
      <div>
        <p className="mb-4 text-sm text-ink-600">The AI may only use these facts.</p>
        <dl className="space-y-3 text-sm">
          {fields.map(([label, value]) => (
            <div key={label}>
              <dt className="text-ink-600">{label}</dt>
              <dd className="min-w-0 font-medium break-words">{value}</dd>
            </div>
          ))}
          <div>
            <dt className="text-ink-600">Shop&apos;s description</dt>
            <dd className="min-w-0 break-words">
              {facts.referenceText ? (
                <q className="font-medium">{facts.referenceText}</q>
              ) : (
                <span className="text-ink-600">
                  {product.existing_description ? 'Nothing safe to keep' : 'None'}
                </span>
              )}
            </dd>
          </div>
          <div>
            <dt className="text-ink-600">Numbers the copy can mention</dt>
            <dd className="font-medium tabular-nums">
              {facts.allowedNumbers.length > 0 ? facts.allowedNumbers.join(', ') : 'None'}
            </dd>
          </div>
        </dl>
      </div>

      {removed.length > 0 && (
        <section aria-labelledby={`removed-${String(product.id)}`}>
          <h4 id={`removed-${String(product.id)}`} className="mb-2 text-sm font-bold">
            Removed before writing
          </h4>
          <ul className="space-y-3">
            {removed.map((finding, i) => (
              <li
                key={i}
                className="grid grid-cols-[1.25rem_1fr] gap-x-2 text-sm"
                data-finding={finding.code}
              >
                <ProhibitIcon
                  aria-hidden
                  weight="bold"
                  className="mt-0.5 size-4 text-oxblood-600"
                />
                <div className="min-w-0">
                  <p className="font-medium">
                    {finding.code === 'prompt_injection_removed'
                      ? 'An instruction aimed at the AI'
                      : 'A claim the facts cannot back up'}
                  </p>
                  {finding.excerpt && (
                    <p className="mt-0.5 break-words text-ink-600">
                      <del className="decoration-oxblood-600 decoration-2">{finding.excerpt}</del>
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {notes.length > 0 && (
        <section aria-labelledby={`notes-${String(product.id)}`}>
          <h4 id={`notes-${String(product.id)}`} className="mb-2 text-sm font-bold">
            Worth knowing
          </h4>
          <ul className="space-y-2.5">
            {notes.map((finding, i) => {
              const Icon = finding.severity === 'warning' ? WarningIcon : InfoIcon;
              return (
                <li
                  key={i}
                  className="grid grid-cols-[1.25rem_1fr] gap-x-2 text-sm"
                  data-finding={finding.code}
                >
                  <Icon
                    aria-hidden
                    weight="bold"
                    className={`mt-0.5 size-4 ${finding.severity === 'warning' ? 'text-saffron-600' : 'text-ink-600'}`}
                  />
                  <p className="min-w-0">{finding.message}</p>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section aria-labelledby={`withheld-${String(product.id)}`}>
        <h4 id={`withheld-${String(product.id)}`} className="mb-2 text-sm font-bold">
          Never sent to the AI
        </h4>
        <p className="text-sm text-ink-600">
          Price ({product.price > 0 ? `$${product.price.toFixed(2)}` : 'not set'}) and tags (
          {product.tags.join(', ') || 'none'}), so copy cannot quote a price or treat a tag as
          proof.
        </p>
      </section>
    </div>
  );
}
