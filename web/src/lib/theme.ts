export type Scheme = 'light' | 'dark';

/** localStorage key; index.html reads the same key before first paint. */
export const SCHEME_KEY = 'color-scheme';

/**
 * Two-state toggle over three stored states. The user asks for the opposite of what they
 * see. When that matches the system, the override is dropped (null) so the page follows the
 * system again, instead of silently pinning a scheme.
 */
export function nextStoredScheme(rendered: Scheme, system: Scheme): Scheme | null {
  const target: Scheme = rendered === 'dark' ? 'light' : 'dark';
  return target === system ? null : target;
}
