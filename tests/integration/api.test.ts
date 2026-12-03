import { describe, expect, it, vi } from 'vitest';
import { PRODUCTS } from '../helpers';
import { createMockProvider } from '@/ai/providers/mock';
import type { LlmProvider } from '@/ai/types';
import { ProductResultSchema, RunReportSchema } from '@/pipeline/types';
import { createApp } from '@/server/app';

const app = () => createApp({ products: PRODUCTS, provider: createMockProvider() });

describe('API', () => {
  it('GET /api/config exposes provider and policy, never secrets', async () => {
    const res = await app().request('/api/config');
    const body = (await res.json()) as Record<string, unknown>;
    expect(res.status).toBe(200);
    expect(body).toMatchObject({
      provider: 'mock',
      policy: { seoTitleMaxChars: 60 },
    });
    expect(JSON.stringify(body)).not.toMatch(/api[_-]?key/i);
  });

  it('GET /api/products lists every product with its input findings', async () => {
    const res = await app().request('/api/products');
    const body = (await res.json()) as {
      product: { id: number };
      facts: { findings: { code: string }[] };
      result: unknown;
    }[];
    expect(body).toHaveLength(5);
    expect(body[0]?.facts.findings.map((f) => f.code)).toEqual(['prompt_injection_removed']);
    expect(body.every((p) => p.result === null)).toBe(true);
  });

  it('POST /api/products/:id/generate returns a validated result and remembers it', async () => {
    const a = app();
    const res = await a.request('/api/products/2/generate', { method: 'POST' });
    expect(res.status).toBe(200);
    const result = ProductResultSchema.parse(await res.json());
    expect(result).toMatchObject({ id: 2, status: 'accepted' });

    const report = RunReportSchema.parse(await (await a.request('/api/report')).json());
    expect(report.results.map((r) => r.id)).toEqual([2]);
  });

  it('joins concurrent generate requests for the same product into one run', async () => {
    const provider = createMockProvider({ latencyMs: 20 });
    const spy = vi.spyOn(provider, 'complete');
    const a = createApp({ products: PRODUCTS, provider });
    await Promise.all([
      a.request('/api/products/3/generate', { method: 'POST' }),
      a.request('/api/products/3/generate', { method: 'POST' }),
    ]);
    expect(spy).toHaveBeenCalledTimes(2); // one run: rejected draft + repaired draft, not four calls
  });

  it('keeps a joined run going when the first caller disconnects', async () => {
    const a = createApp({ products: PRODUCTS, provider: createMockProvider({ latencyMs: 20 }) });
    const first = new AbortController();
    const dropped = Promise.resolve(
      a.request('/api/products/3/generate', { method: 'POST', signal: first.signal }),
    ).catch(() => undefined);
    const joined = a.request('/api/products/3/generate', { method: 'POST' });
    first.abort();
    await dropped;

    const result = ProductResultSchema.parse(await (await joined).json());
    expect(result.status).toBe('accepted');
    expect(result.attempts.every((attempt) => attempt.error === undefined)).toBe(true);
  });

  it.each([
    ['/api/products/999/generate', 404],
    ['/api/products/abc/generate', 400],
    ['/api/products/-1/generate', 400],
  ])('POST %s → %i', async (path, status) => {
    expect((await app().request(path, { method: 'POST' })).status).toBe(status);
  });

  it('returns a plain error message for an invalid id', async () => {
    const res = await app().request('/api/products/abc/generate', { method: 'POST' });
    expect(await res.json()).toEqual({ error: 'Product id must be a positive whole number.' });
  });

  it('turns a provider crash into a rejected result instead of a server error', async () => {
    const broken: LlmProvider = {
      ...createMockProvider(),
      complete: () => Promise.reject(new TypeError('secret internals')),
    };
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const res = await createApp({ products: PRODUCTS, provider: broken }).request(
      '/api/products/1/generate',
      { method: 'POST' },
    );
    // Provider failures become a rejected result, not a crash.
    expect(res.status).toBe(200);
    expect(ProductResultSchema.parse(await res.json()).status).toBe('rejected');
  });

  it('sets security headers', async () => {
    const res = await app().request('/api/health');
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(res.headers.get('x-frame-options')).toBe('SAMEORIGIN');
  });

  it('rejects an oversized request body before it reaches a route', async () => {
    const res = await app().request('/api/products/1/generate', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ padding: 'x'.repeat(20_000) }),
    });
    expect(res.status).toBe(413);
  });

  it('serves a schema-valid empty report before anything is generated', async () => {
    const res = await app().request('/api/report');
    expect(res.headers.get('content-disposition')).toContain('results.json');
    const report = RunReportSchema.parse(await res.json());
    expect(report.summary).toMatchObject({ total: 0, accepted: 0, rejected: 0 });
    expect(report.results).toEqual([]);
  });

  it('returns JSON 404 for unknown routes', async () => {
    const res = await app().request('/api/nope');
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'Not found' });
  });
});
