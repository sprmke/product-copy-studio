import { describe, expect, it } from 'vitest';
import { loadConfig } from './config';

describe('loadConfig', () => {
  it('defaults to the offline mock so a fresh clone runs without a key', () => {
    expect(loadConfig({})).toMatchObject({
      LLM_PROVIDER: 'mock',
      GENERATOR_MODEL: 'claude-opus-5-5',
      AUDITOR_MODEL: 'claude-haiku-5-5',
      PORT: 8787,
    });
  });

  it('requires a key for the live provider, with a fix in the message', () => {
    expect(() => loadConfig({ LLM_PROVIDER: 'anthropic' })).toThrow(/needs ANTHROPIC_API_KEY/);
    expect(() => loadConfig({ LLM_PROVIDER: 'anthropic', ANTHROPIC_API_KEY: '' })).toThrow(
      /needs ANTHROPIC_API_KEY/,
    );
  });

  it('accepts the live provider with a key, without echoing the key in errors', () => {
    expect(
      loadConfig({ LLM_PROVIDER: 'anthropic', ANTHROPIC_API_KEY: 'test-key' }).LLM_PROVIDER,
    ).toBe('anthropic');
    expect(() => loadConfig({ LLM_PROVIDER: 'nope', ANTHROPIC_API_KEY: 'secret-value' })).toThrow(
      /^(?!.*secret-value)/s,
    );
  });

  it('rejects a port outside the valid range', () => {
    expect(() => loadConfig({ PORT: '99999' })).toThrow(/PORT/);
    expect(() => loadConfig({ PORT: '0' })).toThrow(/PORT/);
  });
});
