import { MoonIcon, SunIcon } from '@phosphor-icons/react';
import { nextStoredScheme, SCHEME_KEY, type Scheme } from '@web/lib/theme';
import { useEffect, useState } from 'react';

const DARK_QUERY = '(prefers-color-scheme: dark)';

function readStored(): Scheme | null {
  try {
    const value = localStorage.getItem(SCHEME_KEY);
    return value === 'light' || value === 'dark' ? value : null;
  } catch {
    return null; // site data blocked: follow the system
  }
}

function systemScheme(): Scheme {
  return window.matchMedia(DARK_QUERY).matches ? 'dark' : 'light';
}

/**
 * Light / dark switch in the header. Follows the system until the user flips it; the choice
 * is written to <meta name="color-scheme">, which the CSS maps to `color-scheme`.
 */
export function ThemeToggle() {
  const [stored, setStored] = useState(readStored);
  const [system, setSystem] = useState(systemScheme);

  useEffect(() => {
    const media = window.matchMedia(DARK_QUERY);
    const onSystem = () => {
      setSystem(media.matches ? 'dark' : 'light');
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === SCHEME_KEY || event.key === null) setStored(readStored());
    };
    media.addEventListener('change', onSystem);
    window.addEventListener('storage', onStorage);
    return () => {
      media.removeEventListener('change', onSystem);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  useEffect(() => {
    document
      .querySelector('meta[name="color-scheme"]')
      ?.setAttribute('content', stored ?? 'light dark');
  }, [stored]);

  const rendered = stored ?? system;
  const target = rendered === 'dark' ? 'light' : 'dark';

  function toggle() {
    const next = nextStoredScheme(rendered, system);
    try {
      if (next) localStorage.setItem(SCHEME_KEY, next);
      else localStorage.removeItem(SCHEME_KEY);
    } catch {
      // Not persisted, but still applied for this visit.
    }
    setStored(next);
  }

  const Icon = rendered === 'dark' ? SunIcon : MoonIcon;
  return (
    <button
      type="button"
      className="btn btn-ghost btn-icon"
      onClick={toggle}
      aria-label={`Switch to ${target} theme`}
      title={`Switch to ${target} theme`}
    >
      <Icon aria-hidden weight="bold" className="size-5" />
    </button>
  );
}
