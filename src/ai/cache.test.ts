import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cacheKey, withResponseCache } from './cache';
import {
  GENERATE_COPY_PROMPT,
  GENERATE_COPY_SYSTEM,
  GenerateCopyOutput,
} from './prompts/generateCopy';
import type { LlmProvider, StructuredRequest } from './types';

const request: StructuredRequest<{ seoTitle: string; description: string }> = {
  prompt: GENERATE_COPY_PROMPT,
  role: 'generator',
  system: GENERATE_COPY_SYSTEM,
  messages: [{ role: 'user', content: 'facts for product 1' }],
  schema: GenerateCopyOutput,
  maxTokens: 2000,
  meta: { handle: 'h', attempt: 1 },
};

function fakeProvider(): LlmProvider & { complete: ReturnType<typeof vi.fn> } {
  return {
    name: 'anthropic',
    models: { generator: 'g', auditor: 'a' },
    supportsClaimAudit: true,
    complete: vi.fn().mockResolvedValue({
      data: { seoTitle: 'T', description: 'D' },
      model: 'g',
      usage: { inputTokens: 1, outputTokens: 1, cacheReadTokens: 0, cacheWriteTokens: 0 },
      cached: false,
      latencyMs: 5,
    }),
  };
}

let dir: string;
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'copy-cache-'));
});
afterEach(async () => {
  vi.restoreAllMocks();
  await rm(dir, { recursive: true, force: true });
});

describe('response cache', () => {
  it('calls the provider once for identical requests and marks the second as cached', async () => {
    const provider = fakeProvider();
    const cached = withResponseCache(provider, dir);
    const first = await cached.complete(request);
    const second = await cached.complete(request);
    expect(provider.complete).toHaveBeenCalledTimes(1);
    expect(first.cached).toBe(false);
    expect(second).toMatchObject({ cached: true, data: first.data, usage: null });
  });

  it('misses when the prompt version or the messages change', () => {
    const provider = fakeProvider();
    const base = cacheKey(provider, request);
    expect(
      cacheKey(provider, { ...request, prompt: { ...request.prompt, version: '2099-01-01.1' } }),
    ).not.toBe(base);
    expect(
      cacheKey(provider, { ...request, messages: [{ role: 'user', content: 'other' }] }),
    ).not.toBe(base);
    expect(cacheKey(provider, { ...request, meta: { handle: 'x', attempt: 9 } })).toBe(base);
  });

  it('ignores a corrupt or wrongly shaped entry and refetches', async () => {
    const provider = fakeProvider();
    const key = cacheKey(provider, request);
    await writeFile(
      join(dir, `${key}.json`),
      JSON.stringify({ key, model: 'g', data: { wrong: true }, createdAt: 'x' }),
    );
    const result = await withResponseCache(provider, dir).complete(request);
    expect(provider.complete).toHaveBeenCalledTimes(1);
    expect(result.cached).toBe(false);
  });

  it('leaves no temp files behind', async () => {
    await withResponseCache(fakeProvider(), dir).complete(request);
    expect((await readdir(dir)).every((f) => f.endsWith('.json'))).toBe(true);
  });

  it('returns a successful response even when the cache cannot be written', async () => {
    const blocked = join(dir, 'not-a-directory');
    await writeFile(blocked, 'in the way');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    const result = await withResponseCache(fakeProvider(), blocked).complete(request);

    expect(result.cached).toBe(false);
    expect(result.data).toEqual({ seoTitle: 'T', description: 'D' });
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('Response cache could not write'));
  });
});
