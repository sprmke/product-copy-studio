import {
  ArrowClockwiseIcon,
  ArrowUpIcon,
  CaretDownIcon,
  CheckCircleIcon,
  InfoIcon,
  ListChecksIcon,
  PencilSimpleLineIcon,
  ShieldCheckIcon,
  UserFocusIcon,
  WarningCircleIcon,
  XCircleIcon,
} from '@phosphor-icons/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { BatchPanel } from './components/BatchPanel';
import { DraftTabs } from './components/DraftTabs';
import { Logo } from './components/Logo';
import { SourcePanel } from './components/SourcePanel';
import { ThemeToggle } from './components/ThemeToggle';
import { ToastProvider } from './components/Toast';
import { fetchConfig, fetchProducts, generateProduct, type ProductRow } from './lib/api';
import { productsToWrite } from './lib/batch';
import { nextStep, verdictSummary } from './lib/verdict';

const CONCURRENCY = 3;
const ONE_COLUMN = '(max-width: 1023px)';
/** Batch panel + product. Shared with the loading skeleton so nothing jumps. */
const GRID = 'grid items-start gap-6 lg:grid-cols-[18rem_minmax(0,1fr)] lg:gap-8';

export function App() {
  const queryClient = useQueryClient();
  const config = useQuery({ queryKey: ['config'], queryFn: fetchConfig });
  const products = useQuery({ queryKey: ['products'], queryFn: fetchProducts });
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [pending, setPending] = useState<ReadonlySet<number>>(new Set());
  const [errors, setErrors] = useState<ReadonlyMap<number, string>>(new Map());
  const [run, setRun] = useState<{ total: number; finished: number } | null>(null);
  /** Bumped for a product after each run, so the draft view always opens on the new final try. */
  const [revisions, setRevisions] = useState<ReadonlyMap<number, number>>(new Map());

  const generate = useMutation({
    mutationFn: generateProduct,
    onMutate: (id) => {
      setPending((s) => new Set(s).add(id));
      setErrors((m) => {
        const next = new Map(m);
        next.delete(id);
        return next;
      });
    },
    onSuccess: (result) => {
      queryClient.setQueryData<ProductRow[]>(['products'], (rows) =>
        rows?.map((row) => (row.product.id === result.id ? { ...row, result } : row)),
      );
      setRevisions((map) => new Map(map).set(result.id, (map.get(result.id) ?? 0) + 1));
    },
    onError: (error, id) => {
      setErrors((m) => new Map(m).set(id, error.message));
    },
    onSettled: (_data, _error, id) => {
      setPending((s) => {
        const next = new Set(s);
        next.delete(id);
        return next;
      });
    },
  });

  if (products.isPending || config.isPending) return <LoadingScreen />;
  if (products.isError || config.isError) {
    return (
      <Shell>
        <div
          id="main"
          tabIndex={-1}
          className="card mx-auto mt-10 max-w-lg space-y-3 p-6 outline-none"
          role="alert"
        >
          <p className="flex items-center gap-2 font-bold text-oxblood-600">
            <WarningCircleIcon aria-hidden weight="fill" className="size-5" />
            Copydesk cannot reach its server.
          </p>
          <p className="text-sm text-ink-600">
            Start it with <code className="font-semibold text-ink-900">bun run dev</code>, then try
            again.
          </p>
          <button
            type="button"
            className="btn btn-quiet"
            onClick={() => {
              void products.refetch();
              void config.refetch();
            }}
          >
            <ArrowClockwiseIcon aria-hidden weight="bold" className="size-4" />
            Try again
          </button>
        </div>
      </Shell>
    );
  }

  const rows = products.data;
  const { policy } = config.data;
  const selected = rows.find((r) => r.product.id === selectedId) ?? rows[0];
  const selectedPending = selected ? pending.has(selected.product.id) : false;

  async function writeAll() {
    const queue = productsToWrite(rows);
    setRun({ total: queue.length, finished: 0 });
    const lanes = Array.from({ length: CONCURRENCY }, async () => {
      for (let id = queue.shift(); id !== undefined; id = queue.shift()) {
        await generate.mutateAsync(id).catch(() => undefined); // errors are shown per product
        setRun((r) => r && { ...r, finished: r.finished + 1 });
      }
    });
    await Promise.all(lanes);
    setRun(null);
  }

  /** On one-column layouts the product sits below the list, so bring it into view. */
  function selectProduct(id: number) {
    setSelectedId(id);
    if (window.matchMedia(ONE_COLUMN).matches) {
      requestAnimationFrame(() => {
        document.getElementById('product-heading')?.scrollIntoView({ block: 'start' });
      });
    }
  }

  return (
    <Shell demo={config.data.provider === 'mock'}>
      <div className={GRID}>
        <BatchPanel
          rows={rows}
          selectedId={selected?.product.id ?? -1}
          pending={pending}
          run={run}
          onSelect={selectProduct}
          onWriteAll={() => void writeAll()}
        />

        {selected && (
          <main
            id="main"
            tabIndex={-1}
            className="min-w-0 space-y-6 outline-none"
            aria-labelledby="product-heading"
          >
            <a href="#product-list" className="btn btn-quiet btn-sm self-start gap-1.5 lg:hidden">
              <ArrowUpIcon aria-hidden weight="bold" className="size-4" />
              All products
            </a>

            <div className="flex flex-col items-start gap-3 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between">
              <h2
                id="product-heading"
                className="min-w-0 scroll-mt-6 text-2xl leading-tight font-bold tracking-[-0.025em] sm:flex-1"
              >
                {selected.product.title}
              </h2>
              {selected.result && (
                <button
                  type="button"
                  className="btn btn-quiet btn-sm"
                  onClick={() => {
                    generate.mutate(selected.product.id);
                  }}
                  disabled={selectedPending}
                >
                  <ArrowClockwiseIcon
                    aria-hidden
                    weight="bold"
                    className={`size-4 ${selectedPending ? 'spin' : ''}`}
                  />
                  {selectedPending ? 'Writing…' : 'Rewrite this product'}
                </button>
              )}
            </div>

            {errors.has(selected.product.id) && (
              <p
                role="alert"
                className="flex items-start gap-3 rounded-2xl bg-oxblood-50 p-4 text-sm"
              >
                <WarningCircleIcon
                  aria-hidden
                  weight="fill"
                  className="mt-0.5 size-4 shrink-0 text-oxblood-600"
                />
                <span>
                  <span className="font-bold">That did not work. </span>
                  {errors.get(selected.product.id)} Try again in a moment.
                </span>
              </p>
            )}

            <section aria-label="Generated copy" className="space-y-5">
              {selected.result && !selectedPending && <Verdict row={selected} />}

              {selectedPending ? (
                <DraftSkeleton />
              ) : selected.result ? (
                <DraftTabs
                  key={`${String(selected.product.id)}-${String(
                    revisions.get(selected.product.id) ?? 0,
                  )}`}
                  result={selected.result}
                  policy={policy}
                />
              ) : (
                <EmptyCopy
                  onWrite={() => {
                    generate.mutate(selected.product.id);
                  }}
                />
              )}
            </section>

            <details className="group card overflow-hidden">
              <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-5 py-3 text-base font-bold hover:bg-paper-2 [&::-webkit-details-marker]:hidden">
                <span className="mr-auto">Product facts</span>
                <span className="text-xs font-semibold text-ink-600 group-open:hidden">Show</span>
                <span className="hidden text-xs font-semibold text-ink-600 group-open:inline">
                  Hide
                </span>
                <CaretDownIcon
                  aria-hidden
                  className="size-4 text-ink-600 transition-transform duration-[var(--dur-steady)] group-open:rotate-180"
                />
              </summary>
              <div className="border-t border-rule px-5 py-5">
                <h3 id="facts-heading" className="sr-only">
                  Product facts
                </h3>
                <aside aria-labelledby="facts-heading">
                  <SourcePanel row={selected} />
                </aside>
              </div>
            </details>
          </main>
        )}
      </div>
    </Shell>
  );
}

/** Page frame: skip link, header, toast host, and the content column. */
function Shell({ children, demo = false }: { children: ReactNode; demo?: boolean }) {
  return (
    <ToastProvider>
      <div className="min-h-dvh">
        <a href="#main" className="skip-link">
          Skip to the copy
        </a>
        <header className="border-b border-rule bg-paper-1">
          <div className="mx-auto flex h-16 max-w-[80rem] items-center gap-3 px-4 sm:px-6">
            <h1 className="mr-auto">
              <Logo />
            </h1>
            {demo && (
              <p
                className="inline-flex items-center gap-1.5 rounded-full bg-paper-2 px-3 py-1.5 text-xs font-semibold text-ink-900"
                title="Sample drafts from the built-in mock writer. No API key needed."
              >
                <InfoIcon aria-hidden weight="bold" className="size-3.5 text-ink-600" />
                Demo mode
                <span className="sr-only">: sample drafts, no API key needed</span>
              </p>
            )}
            <ThemeToggle />
          </div>
        </header>
        <div className="mx-auto max-w-[80rem] px-4 py-6 sm:px-6 lg:py-8">{children}</div>
      </div>
    </ToastProvider>
  );
}

/** Answer first inside the copy section: accepted or rejected, and what to do next. */
function Verdict({ row }: { row: ProductRow }) {
  const result = row.result;
  if (!result) return null;
  const ok = result.status === 'accepted';
  const todo = nextStep(row);
  const Icon = ok ? CheckCircleIcon : XCircleIcon;
  return (
    <div
      className={`flex items-start gap-3.5 rounded-2xl p-5 ${ok ? 'bg-fern-50' : 'bg-oxblood-50'}`}
      data-verdict={result.status}
    >
      <Icon
        aria-hidden
        weight="fill"
        className={`size-6 shrink-0 ${ok ? 'text-fern-600' : 'text-oxblood-600'}`}
      />
      <div className="min-w-0 space-y-1.5">
        <p className="text-[1.0625rem] leading-6 font-bold">
          {ok ? 'Accepted. Ready to publish.' : 'Rejected. Needs a person.'}
        </p>
        <p className="text-[0.9375rem] text-ink-600">{verdictSummary(result)}</p>
        {todo && (
          <p className="text-[0.9375rem]">
            <span className="font-bold">What to do: </span>
            {todo}
          </p>
        )}
      </div>
    </div>
  );
}

const HOW_IT_WORKS = [
  {
    Icon: ShieldCheckIcon,
    text: "Writes from this product's facts only. Price, tags and anything suspicious are left out.",
  },
  {
    Icon: ListChecksIcon,
    text: 'Checks every draft against the brand rules, and sends failures back with the reasons.',
  },
  {
    Icon: UserFocusIcon,
    text: 'Anything that still fails comes to you, with the problem words marked.',
  },
] as const;

/** A product with no copy yet: what will happen, and a way to start with just this one. */
function EmptyCopy({ onWrite }: { onWrite: () => void }) {
  return (
    <div className="card space-y-5 p-6 sm:p-7">
      <div className="space-y-1">
        <p className="text-lg font-bold">No copy yet</p>
        <p className="text-[0.9375rem] text-ink-600">
          The AI writes an SEO title and a description, then every word is checked before it is
          accepted.
        </p>
      </div>
      <ul className="space-y-3">
        {HOW_IT_WORKS.map(({ Icon, text }) => (
          <li key={text} className="flex items-start gap-3 text-[0.9375rem]">
            <span
              aria-hidden
              className="grid size-8 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-700"
            >
              <Icon weight="bold" className="size-4" />
            </span>
            <span className="pt-1">{text}</span>
          </li>
        ))}
      </ul>
      <button type="button" className="btn btn-quiet" onClick={onWrite}>
        <PencilSimpleLineIcon aria-hidden weight="bold" className="size-4" />
        Write copy for this product
      </button>
    </div>
  );
}

/** Loading mirrors the draft it is waiting for. Announced once, bars hidden. */
function DraftSkeleton() {
  return (
    <div role="status" aria-busy="true" className="card space-y-4 p-6 sm:p-7">
      <span className="sr-only">Writing and checking drafts…</span>
      <div aria-hidden className="space-y-4">
        <div className="skeleton h-3 w-20" />
        <div className="skeleton h-6 w-3/4" />
        <div className="skeleton h-3 w-24" />
        {[100, 100, 100, 92, 60].map((w, i) => (
          <div key={i} className="skeleton h-4" style={{ width: `${String(w)}%` }} />
        ))}
      </div>
    </div>
  );
}

function LoadingScreen() {
  return (
    <Shell>
      <div id="main" tabIndex={-1} role="status" aria-busy="true" className="outline-none">
        <span className="sr-only">Loading products…</span>
        <div aria-hidden className={GRID}>
          <div className="card space-y-4 p-5">
            <div className="skeleton h-4 w-24" />
            <div className="skeleton h-6 w-4/5" />
            <div className="skeleton h-12" />
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="skeleton h-10" />
            ))}
          </div>
          <div className="space-y-5">
            <div className="skeleton h-8 w-2/3" />
            <div className="card h-72" />
            <div className="card h-14" />
          </div>
        </div>
      </div>
    </Shell>
  );
}
