/**
 * The approved folded-paper C. The same master is used for the header and exports.
 * Its fixed palette preserves the identity on both light and dark surfaces.
 * The mark links home, which is also the start of the review desk.
 */
export function Logo() {
  return (
    <a
      href="/"
      title="Copydesk home"
      className="flex items-center gap-2.5 rounded-lg transition-opacity duration-[var(--dur-steady)] hover:opacity-80"
    >
      <img src="/brand/logo.svg" alt="" width={32} height={32} className="size-8 shrink-0" />
      <span className="text-[1.0625rem] font-bold tracking-[-0.02em] text-ink-900">Copydesk</span>
    </a>
  );
}
