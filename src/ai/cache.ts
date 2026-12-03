import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { z } from 'zod';
import type { LlmProvider, StructuredRequest, StructuredResponse } from './types';

/**
 * Content-addressed response cache on disk. The key covers everything that can change the
 * answer: provider, model, prompt id and version, system prompt and every message. Editing
 * a prompt (and bumping its version) or the product data misses the cache; re-running the
 * same input costs nothing and returns the same draft, which makes runs reproducible.
 *
 * Cached data is re-validated against the schema on read, so a stale or hand-edited entry
 * can never reach the validator in the wrong shape.
 */

const CacheEntry = z.object({
  key: z.string(),
  model: z.string(),
  data: z.unknown(),
  createdAt: z.string(),
});

export function cacheKey(provider: LlmProvider, request: StructuredRequest<unknown>): string {
  const material = JSON.stringify({
    provider: provider.name,
    model: provider.models[request.role],
    prompt: request.prompt,
    system: request.system,
    messages: request.messages,
    maxTokens: request.maxTokens,
  });
  return createHash('sha256').update(material).digest('hex');
}

export function withResponseCache(provider: LlmProvider, directory: string): LlmProvider {
  return {
    ...provider,
    async complete<T>(
      request: StructuredRequest<T>,
      signal?: AbortSignal,
    ): Promise<StructuredResponse<T>> {
      const key = cacheKey(provider, request);
      const path = join(directory, `${key}.json`);

      const hit = await readEntry(path);
      if (hit && hit.key === key) {
        const parsed = request.schema.safeParse(hit.data);
        if (parsed.success)
          return { data: parsed.data, model: hit.model, usage: null, cached: true, latencyMs: 0 };
      }

      const response = await provider.complete(request, signal);
      // The cache is an optimisation: a full disk or a read-only checkout must not fail a
      // paid call that already succeeded.
      const temp = `${path}.${randomUUID()}.tmp`;
      try {
        await mkdir(directory, { recursive: true });
        // Write then rename, so a crash mid-write never leaves a half-written entry.
        await writeFile(
          temp,
          JSON.stringify({
            key,
            model: response.model,
            data: response.data,
            createdAt: new Date().toISOString(),
          }),
        );
        await rename(temp, path);
      } catch (error) {
        await rm(temp, { force: true }).catch(() => undefined);
        console.warn(
          `Response cache could not write ${path}: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
      return response;
    },
  };
}

async function readEntry(path: string): Promise<z.infer<typeof CacheEntry> | null> {
  try {
    const parsed = CacheEntry.safeParse(JSON.parse(await readFile(path, 'utf8')));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
