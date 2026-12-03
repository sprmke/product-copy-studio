import { describe, expect, it } from 'vitest';
import { nextStoredScheme } from './theme';

describe('nextStoredScheme', () => {
  it('pins the opposite of the system when the user flips away from it', () => {
    expect(nextStoredScheme('light', 'light')).toBe('dark');
    expect(nextStoredScheme('dark', 'dark')).toBe('light');
  });

  it('drops the override when flipping back to what the system wants', () => {
    expect(nextStoredScheme('dark', 'light')).toBeNull();
    expect(nextStoredScheme('light', 'dark')).toBeNull();
  });
});
