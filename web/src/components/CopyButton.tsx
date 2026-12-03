import { CheckIcon, CopyIcon } from '@phosphor-icons/react';
import { useEffect, useRef, useState } from 'react';
import { useToast } from './Toast';

/**
 * Copies accepted copy to the clipboard. Feedback is a page toast (not inline text beside
 * the button). The button itself swaps its icon briefly so sighted users see success at the
 * point of action; it is never disabled while feedback shows.
 */
export function CopyButton({
  text,
  label,
  iconOnly = false,
}: {
  text: string;
  label: string;
  /** A square icon button. The name stays on the button for screen readers and a tooltip. */
  iconOnly?: boolean;
}) {
  const { push } = useToast();
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(
    () => () => {
      clearTimeout(timer.current);
    },
    [],
  );

  async function copy() {
    clearTimeout(timer.current);
    let ok = true;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      ok = false; // denied permission or an insecure context
    }
    setState(ok ? 'copied' : 'failed');
    push(ok ? 'Copied' : 'Copy failed. Select the text to copy it.', ok ? 'ok' : 'error');
    timer.current = setTimeout(() => {
      setState('idle');
    }, 2000);
  }

  const Icon = state === 'copied' ? CheckIcon : CopyIcon;
  return (
    <button
      type="button"
      onClick={() => void copy()}
      className={`btn btn-quiet btn-sm ${iconOnly ? 'btn-icon-sm' : ''}`}
      aria-label={iconOnly ? label : undefined}
      title={iconOnly ? label : undefined}
    >
      <Icon aria-hidden weight="bold" className="size-4" />
      {!iconOnly && label}
    </button>
  );
}
