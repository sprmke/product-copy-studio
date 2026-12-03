import { describe, expect, it, vi } from 'vitest';
import { goodCopy, productByHandle, PRODUCTS } from '../../tests/helpers';
import { createMockProvider } from '@/ai/providers/mock';
import { LlmError, type LlmProvider, type StructuredRequest } from '@/ai/types';
import { ProductResultSchema } from './types';
import { generateForProduct } from './generateProduct';
import { mapWithConcurrency, runPipeline } from './run';

type Reply = unknown;

/** A live-like provider whose generator and auditor replies are queued per test. */
function scriptedProvider(
  generator: Reply[],
  auditor: Reply[] = [],
): LlmProvider & { calls: StructuredRequest<unknown>[] } {
  const calls: StructuredRequest<unknown>[] = [];
  return {
    name: 'anthropic',
    models: { generator: 'gen', auditor: 'aud' },
    supportsClaimAudit: true,
    calls,
    complete: vi.fn((req: StructuredRequest<unknown>) => {
      calls.push(req);
      const reply = (req.role === 'generator' ? generator : auditor).shift();
      if (reply instanceof Error) return Promise.reject(reply);
      return Promise.resolve({
        data: reply as never,
        model: req.role === 'generator' ? 'gen' : 'aud',
        usage: null,
        cached: false,
        latencyMs: 1,
      });
    }),
  };
}

const wraps = productByHandle('beeswax-wraps');
const good = goodCopy('beeswax-wraps');
const allSupported = {
  claims: [{ claim: 'made of beeswax', supported: true, evidence: 'beeswax' }],
};

describe('generateForProduct', () => {
  it('accepts a good first draft after the claim audit passes', async () => {
    const provider = scriptedProvider([good], [allSupported]);
    const result = await generateForProduct(wraps, { provider });
    expect(result.status).toBe('accepted');
    expect(result.attempts).toHaveLength(1);
    expect(result.attempts[0]?.checks.at(-1)).toMatchObject({
      rule: 'claim_audit',
      status: 'pass',
    });
    expect(ProductResultSchema.safeParse(result).success).toBe(true);
  });

  it('feeds rejection reasons back and accepts the repaired draft', async () => {
    const bad = { ...good, description: `${good.description} They are eco-friendly.` };
    const provider = scriptedProvider([bad, good], [allSupported]);
    const result = await generateForProduct(wraps, { provider });

    expect(result.status).toBe('accepted');
    expect(result.attempts.map((a) => a.status)).toEqual(['rejected', 'accepted']);
    const repairTurn = provider.calls[1]?.messages.at(-1)?.content ?? '';
    expect(repairTurn).toContain('rejected by the automated checks');
    expect(repairTurn).toContain('"eco-friendly"');
    expect(provider.calls[1]?.messages.at(-2)).toEqual({
      role: 'assistant',
      content: JSON.stringify(bad),
    });
  });

  it('does not call the auditor for a draft that already failed the rules', async () => {
    const bad = { ...good, seoTitle: 'x'.repeat(70) };
    const provider = scriptedProvider([bad, bad, bad]);
    await generateForProduct(wraps, { provider });
    expect(provider.calls.every((c) => c.role === 'generator')).toBe(true);
  });

  it('stops after the repair budget and returns the last draft as rejected, with reasons', async () => {
    const bad = { ...good, description: 'Too short.' };
    const provider = scriptedProvider([bad, bad, bad, bad]);
    const result = await generateForProduct(wraps, { provider, maxRepairAttempts: 2 });
    expect(result.attempts).toHaveLength(3);
    expect(result.status).toBe('rejected');
    expect(result.copy).toEqual(bad);
    expect(result.rejectionReasons[0]).toMatch(/Description has 2 words/);
  });

  it('rejects when the claim audit finds an unsupported claim', async () => {
    const provider = scriptedProvider(
      [good, good, good],
      [{ claims: [{ claim: 'keeps food fresh', supported: false, evidence: '' }] }, allSupported],
    );
    const result = await generateForProduct(wraps, { provider });
    expect(result.attempts[0]).toMatchObject({
      status: 'rejected',
      rejectionReasons: [expect.stringContaining('"keeps food fresh"')],
    });
    expect(result.status).toBe('accepted');
  });

  it('fails closed when the claim audit errors', async () => {
    const provider = scriptedProvider(
      [good],
      [new LlmError('down', 'provider_unavailable', false)],
    );
    const result = await generateForProduct(wraps, { provider, maxRepairAttempts: 0 });
    expect(result.status).toBe('rejected');
    expect(result.rejectionReasons[0]).toMatch(/Claim audit could not run/);
  });

  it('fails closed when the claim audit returns no claims', async () => {
    const provider = scriptedProvider([good], [{ claims: [] }]);
    const result = await generateForProduct(wraps, { provider, maxRepairAttempts: 0 });
    expect(result.status).toBe('rejected');
    expect(result.rejectionReasons[0]).toMatch(/returned no claims/);
  });

  it('marks the audit as skipped, not passed, when it is off or unsupported', async () => {
    const off = await generateForProduct(wraps, {
      provider: scriptedProvider([good]),
      claimAudit: false,
    });
    expect(off.attempts[0]?.checks.at(-1)).toMatchObject({ status: 'skipped' });
    const mock = await generateForProduct(wraps, { provider: createMockProvider() });
    expect(mock.attempts.at(-1)?.checks.at(-1)).toMatchObject({ status: 'skipped' });
    expect(mock.attempts.at(-1)?.checks.at(-1)?.message).toContain('mock provider');
  });

  it('retries an invalid response, but stops at once on a non-retryable error', async () => {
    const retried = await generateForProduct(wraps, {
      provider: scriptedProvider(
        [new LlmError('bad json', 'invalid_output', true), good],
        [allSupported],
      ),
    });
    expect(retried.attempts.map((a) => a.status)).toEqual(['error', 'accepted']);

    const auth = await generateForProduct(wraps, {
      provider: scriptedProvider([new LlmError('no key', 'auth', false), good]),
    });
    expect(auth.attempts).toHaveLength(1);
    expect(auth).toMatchObject({
      status: 'rejected',
      copy: null,
      metrics: null,
      rejectionReasons: ['Generation failed: no key'],
    });
  });

  it('counts the claim audit tokens in the attempt usage, so run costs are not understated', async () => {
    const usage = (input: number, output: number) => ({
      inputTokens: input,
      outputTokens: output,
      cacheReadTokens: 0,
      cacheWriteTokens: 0,
    });
    const provider: LlmProvider = {
      name: 'anthropic',
      models: { generator: 'gen', auditor: 'aud' },
      supportsClaimAudit: true,
      complete: (req) =>
        Promise.resolve({
          data: (req.role === 'generator' ? good : allSupported) as never,
          model: req.role === 'generator' ? 'gen' : 'aud',
          usage: req.role === 'generator' ? usage(1000, 200) : usage(400, 50),
          cached: false,
          latencyMs: 1,
        }),
    };
    const result = await generateForProduct(wraps, { provider });
    expect(result.attempts[0]?.usage).toEqual(usage(1400, 250));
  });

  it('carries input findings into the result as warnings', async () => {
    const result = await generateForProduct(productByHandle('oak-salad-servers'), {
      provider: createMockProvider(),
    });
    expect(result.inputFindings.map((f) => f.code)).toEqual([
      'placeholder_price',
      'draft_product',
      'sparse_data',
    ]);
    expect(result.warnings).toEqual(
      expect.arrayContaining([expect.stringContaining('placeholder')]),
    );
  });
});

describe('runPipeline', () => {
  it('processes the catalogue with the mock: 4 accepted, oak rejected for thin data', async () => {
    const report = await runPipeline(PRODUCTS, { provider: createMockProvider() });
    expect(report.results.map((r) => [r.handle, r.status])).toEqual([
      ['ceramic-pour-over', 'accepted'],
      ['cast-iron-skillet-26', 'accepted'],
      ['beeswax-wraps', 'accepted'],
      ['oak-salad-servers', 'rejected'],
      ['wool-dryer-balls', 'accepted'],
    ]);
    expect(report.summary).toMatchObject({ total: 5, accepted: 4, rejected: 1, attempts: 11 });
    expect(report.prompts).toEqual(['generate_copy@2026-12-02.1', 'claim_audit@2026-12-02.1']);
  });
});

describe('mapWithConcurrency', () => {
  it('never runs more than the limit at once and keeps input order', async () => {
    let active = 0;
    let peak = 0;
    const out = await mapWithConcurrency([30, 10, 20, 5, 15], 2, async (ms) => {
      active += 1;
      peak = Math.max(peak, active);
      await new Promise((r) => setTimeout(r, ms));
      active -= 1;
      return ms * 2;
    });
    expect(peak).toBe(2);
    expect(out).toEqual([60, 20, 40, 10, 30]);
  });
});
