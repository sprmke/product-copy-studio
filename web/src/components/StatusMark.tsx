import {
  CheckCircleIcon,
  CircleDashedIcon,
  CircleNotchIcon,
  MinusCircleIcon,
  XCircleIcon,
  type Icon,
} from '@phosphor-icons/react';

export type Status = 'accepted' | 'rejected' | 'error' | 'pending' | 'none' | 'skipped';

const STYLES: Record<Status, { label: string; className: string; Icon: Icon }> = {
  accepted: { label: 'Accepted', className: 'text-fern-600', Icon: CheckCircleIcon },
  rejected: { label: 'Rejected', className: 'text-oxblood-600', Icon: XCircleIcon },
  error: { label: 'Failed', className: 'text-oxblood-600', Icon: XCircleIcon },
  skipped: { label: 'Skipped', className: 'text-ink-600', Icon: MinusCircleIcon },
  pending: { label: 'Writing', className: 'text-brand-700', Icon: CircleNotchIcon },
  none: { label: 'Not written', className: 'text-ink-600', Icon: CircleDashedIcon },
};

/** Status as glyph plus word (or an accessible name), never colour alone. */
export function StatusMark({
  status,
  compact = false,
  small = false,
  label,
}: {
  status: Status;
  /** Icon only; the word is kept for screen readers. */
  compact?: boolean;
  /** Smaller type, for dense lists. */
  small?: boolean;
  /** Overrides the word, e.g. "Rejected draft". */
  label?: string;
}) {
  const style = STYLES[status];
  const text = label ?? style.label;
  return (
    <span className={`inline-flex items-center gap-1.5 ${style.className}`}>
      <style.Icon
        aria-hidden
        weight={status === 'accepted' || status === 'rejected' ? 'fill' : 'bold'}
        className={`${small ? 'size-4' : 'size-[1.125rem]'} shrink-0 ${status === 'pending' ? 'spin' : ''}`}
      />
      <span
        className={compact ? 'sr-only' : `${small ? 'text-[0.8125rem]' : 'text-sm'} font-semibold`}
      >
        {text}
      </span>
    </span>
  );
}
