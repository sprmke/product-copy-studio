import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from 'react';

type ToastTone = 'ok' | 'error';
type ToastItem = { id: number; message: string; tone: ToastTone };

type ToastApi = {
  push: (message: string, tone?: ToastTone) => void;
};

const ToastContext = createContext<ToastApi | null>(null);

/**
 * Page-level notifications. Copy feedback is frequent and low-stakes, so toasts auto-dismiss
 * after a short pause; the region stays mounted so assistive tech can find it.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());
  /** VoiceOver skips a message identical to the last one, so a repeat gets an inaudible space. */
  const lastMessage = useRef('');
  const nextId = useRef(1);

  useEffect(
    () => () => {
      for (const timer of timers.current.values()) clearTimeout(timer);
    },
    [],
  );

  const dismiss = useCallback((id: number) => {
    clearTimeout(timers.current.get(id));
    timers.current.delete(id);
    setToasts((list) => list.filter((t) => t.id !== id));
  }, []);

  const push = useCallback(
    (message: string, tone: ToastTone = 'ok') => {
      let text = message;
      if (text === lastMessage.current) text += '\u00A0';
      lastMessage.current = text;
      const id = nextId.current++;
      setToasts((list) => [...list.slice(-2), { id, message: text, tone }]);
      clearTimeout(timers.current.get(id));
      timers.current.set(
        id,
        setTimeout(() => {
          dismiss(id);
        }, 2200),
      );
    },
    [dismiss],
  );

  const regionId = useId();

  return (
    <ToastContext.Provider value={{ push }}>
      {children}
      <div
        id={regionId}
        role="region"
        aria-label="Notifications"
        className="toast-stack pointer-events-none fixed inset-x-0 bottom-0 z-50 flex flex-col items-center gap-2 p-4 sm:items-end sm:p-6"
      >
        {toasts.map((toast) => (
          <p
            key={toast.id}
            role="status"
            className={`toast pointer-events-auto max-w-sm rounded-xl px-4 py-3 text-sm font-semibold shadow-float ${
              toast.tone === 'error'
                ? 'bg-oxblood-50 text-oxblood-600'
                : 'bg-paper-1 text-ink-900 ring-1 ring-rule'
            }`}
          >
            {toast.message}
          </p>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast needs a ToastProvider');
  return ctx;
}
