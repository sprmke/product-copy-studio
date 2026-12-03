import { useId, useState } from 'react';
import type { Attempt, ProductResult } from '@web/lib/api';
import { CheckList } from './CheckList';
import { CopyProof } from './CopyProof';
import { StatusMark } from './StatusMark';

type Policy = {
  seoTitleMaxChars: number;
  descriptionMinWords: number;
  descriptionMaxWords: number;
};

/**
 * The final try is the document. Earlier tries sit on a short timeline so a person can see
 * what failed and what the AI fixed, without a technical draft switcher.
 */
export function DraftTabs({ result, policy }: { result: ProductResult; policy: Policy }) {
  const attempts = result.attempts;
  const last = attempts.length - 1;
  const [selected, setSelected] = useState(last);
  const baseId = useId();
  const attempt = attempts[selected] ?? attempts[last];
  if (!attempt) return null;

  return (
    <div className="space-y-5">
      {attempts.length > 1 && (
        <TryTimeline
          attempts={attempts}
          selected={selected}
          onSelect={setSelected}
          listId={`${baseId}-tries`}
        />
      )}
      <DraftBody
        attempt={attempt}
        isFinal={selected === last}
        productRejected={result.status === 'rejected'}
        policy={policy}
        showNote={attempts.length > 1}
      />
    </div>
  );
}

/** One row of tries: First try → Final try, with status on each. */
function TryTimeline({
  attempts,
  selected,
  onSelect,
  listId,
}: {
  attempts: Attempt[];
  selected: number;
  onSelect: (i: number) => void;
  listId: string;
}) {
  return (
    <div className="space-y-2">
      <p className="text-sm text-ink-600">
        The AI tried {attempts.length} times. Open an earlier try to see what failed.
      </p>
      <ol id={listId} aria-label="Tries" className="flex flex-wrap items-stretch gap-2">
        {attempts.map((attempt, i) => {
          const active = i === selected;
          const label = tryLabel(i, attempts.length);
          return (
            <li key={attempt.attempt} className="min-w-0">
              <button
                type="button"
                aria-current={active ? 'true' : undefined}
                onClick={() => {
                  onSelect(i);
                }}
                className={`flex w-full min-w-[9.5rem] cursor-pointer flex-col gap-1 rounded-xl border px-3.5 py-2.5 text-left transition-colors duration-[var(--dur-steady)] ${
                  active
                    ? 'border-brand-200 bg-brand-50'
                    : 'border-rule bg-paper-1 hover:bg-paper-2'
                }`}
              >
                <span
                  className={`text-sm font-semibold ${active ? 'text-brand-700' : 'text-ink-900'}`}
                >
                  {label}
                </span>
                <StatusMark
                  status={attempt.status}
                  label={
                    attempt.status === 'error'
                      ? 'Failed'
                      : attempt.status === 'accepted'
                        ? 'Passed'
                        : 'Did not pass'
                  }
                  small
                />
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function tryLabel(index: number, total: number): string {
  if (index === 0) return 'First try';
  if (index === total - 1) return 'Final try';
  return `Try ${index + 1}`;
}

function DraftBody({
  attempt,
  isFinal,
  productRejected,
  policy,
  showNote,
}: {
  attempt: Attempt;
  isFinal: boolean;
  productRejected: boolean;
  policy: Policy;
  showNote: boolean;
}) {
  return (
    <div className="space-y-6">
      {showNote && !isFinal && (
        <DraftNote attempt={attempt} isFinal={isFinal} productRejected={productRejected} />
      )}
      <CopyProof attempt={attempt} policy={policy} />
      {attempt.checks.length > 0 && (
        <section aria-label="Checks" className="space-y-3">
          <h4 className="text-base font-bold">What we checked</h4>
          <CheckList checks={attempt.checks} />
        </section>
      )}
    </div>
  );
}

/** One line on what this earlier try is and what happened to it. */
function DraftNote({
  attempt,
  isFinal,
  productRejected,
}: {
  attempt: Attempt;
  isFinal: boolean;
  productRejected: boolean;
}) {
  const text =
    attempt.status === 'accepted'
      ? 'This try passed every check. It is the copy in the results file.'
      : attempt.status === 'error'
        ? 'The AI did not return a draft for this try.'
        : isFinal && productRejected
          ? 'This was the last try, and it still breaks a rule. A person needs to finish it.'
          : 'This try broke a rule. The problems below were sent back to the AI, which wrote the next try.';
  return (
    <p className="rounded-xl bg-paper-2 px-4 py-3 text-sm leading-6 text-ink-900">
      <span className="mr-2 inline-flex align-top">
        <StatusMark
          status={attempt.status}
          label={
            attempt.status === 'error'
              ? 'Failed'
              : attempt.status === 'accepted'
                ? 'Passed'
                : 'Did not pass'
          }
        />
      </span>
      <span>
        {text}
        {attempt.cached && ' Served from the local cache.'}
      </span>
    </p>
  );
}
