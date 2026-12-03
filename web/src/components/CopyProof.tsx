import type { Attempt } from '@web/lib/api';
import type { ReactNode } from 'react';
import { CheckCircleIcon, PencilSimpleLineIcon } from '@phosphor-icons/react';
import { segment, type Mark } from '@web/lib/highlight';
import { charCount, countWords } from '@/lib/text';
import { CopyButton } from './CopyButton';
import { LimitMeter } from './LimitMeter';

/** Rules whose evidence is a whole sentence or title; underlining it adds noise, the check list says it. */
const UNMARKED = new Set(['seo_title_length', 'seo_title_names_product', 'description_word_count']);

type Policy = {
  seoTitleMaxChars: number;
  descriptionMinWords: number;
  descriptionMaxWords: number;
};

function marksFor(attempt: Attempt): { error: Mark[]; warning: Mark[] } {
  const error: Mark[] = [];
  const warning: Mark[] = [];
  for (const check of attempt.checks) {
    if (check.status !== 'fail' || UNMARKED.has(check.rule)) continue;
    for (const text of check.evidence ?? [])
      (check.severity === 'error' ? error : warning).push({ text, labels: [check.label] });
  }
  return { error, warning };
}

function Proofed({ text, marks }: { text: string; marks: { error: Mark[]; warning: Mark[] } }) {
  const all = [...marks.error, ...marks.warning];
  const errorLabels = new Set(marks.error.flatMap((m) => m.labels));
  return (
    <>
      {segment(text, all).map((part, i) =>
        part.mark ? (
          <mark
            key={i}
            className={`proof-mark ${part.mark.some((l) => errorLabels.has(l)) ? '' : 'proof-mark-warning'}`}
            title={part.mark.join('\n')}
          >
            {part.text}
            <span className="sr-only"> (flagged: {part.mark.join('; ')})</span>
          </mark>
        ) : (
          <span key={i}>{part.text}</span>
        ),
      )}
    </>
  );
}

/**
 * The draft as a shopper would read it: the document is the hero. Accepted copy is set in
 * ink; anything not accepted stays in pencil, with the flagged words marked in place.
 */
export function CopyProof({ attempt, policy }: { attempt: Attempt; policy: Policy }) {
  if (!attempt.copy) {
    return (
      <div className="card px-5 py-6 text-sm sm:px-7">
        <p className="font-semibold text-oxblood-600">No draft came back for this try.</p>
        <p className="mt-1 text-ink-600">
          {attempt.rejectionReasons[0] ?? 'The AI returned nothing.'}
        </p>
      </div>
    );
  }
  const { seoTitle, description } = attempt.copy;
  const marks = marksFor(attempt);
  const accepted = attempt.status === 'accepted';
  const tone = `ink-in ${accepted ? 'text-ink-900' : 'pencil'}`;

  return (
    <article className="card overflow-hidden" aria-label="Draft copy">
      <p
        className={`flex items-center gap-2 border-b border-rule px-5 py-3 text-sm font-semibold sm:px-7 ${
          accepted ? 'text-fern-600' : 'bg-paper-2/60 pencil'
        }`}
      >
        {accepted ? (
          <CheckCircleIcon aria-hidden weight="fill" className="size-4" />
        ) : (
          <PencilSimpleLineIcon aria-hidden weight="bold" className="size-4" />
        )}
        {accepted ? 'Accepted copy' : 'Not accepted. Do not publish this text.'}
      </p>
      <div className="divide-y divide-rule">
        <div className="px-5 py-6 sm:px-7">
          <Field
            label="SEO title"
            meter={
              <LimitMeter
                label="SEO title length"
                value={charCount(seoTitle)}
                max={policy.seoTitleMaxChars}
                unit="characters"
              />
            }
            action={accepted && <CopyButton text={seoTitle} label="Copy title" iconOnly />}
          >
            <p
              className={`font-serif text-[1.375rem] leading-snug font-semibold tracking-[-0.01em] text-balance ${tone}`}
            >
              <Proofed text={seoTitle} marks={marks} />
            </p>
          </Field>
        </div>
        <div className="px-5 py-6 sm:px-7">
          <Field
            label="Description"
            meter={
              <LimitMeter
                label="Description length"
                value={countWords(description)}
                min={policy.descriptionMinWords}
                max={policy.descriptionMaxWords}
                unit="words"
              />
            }
            action={accepted && <CopyButton text={description} label="Copy description" iconOnly />}
          >
            <p className={`font-serif text-[1.125rem] leading-[1.75] text-pretty ${tone}`}>
              <Proofed text={description} marks={marks} />
            </p>
          </Field>
        </div>
      </div>
    </article>
  );
}

/**
 * One field of the draft. Label and copy action sit together on the left, the length on the
 * right, and the copy itself uses the full width of the card.
 */
function Field({
  label,
  meter,
  action,
  children,
}: {
  label: string;
  meter: ReactNode;
  action: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <h4 className="text-sm font-semibold text-ink-600">{label}</h4>
          {action}
        </div>
        {meter}
      </div>
      {children}
    </div>
  );
}
