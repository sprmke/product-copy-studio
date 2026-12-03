import { describe, expect, it } from 'vitest';
import { CLAIM_AUDIT_PROMPT, CLAIM_AUDIT_SYSTEM, ClaimAuditOutput } from '../prompts/claimAudit';
import {
  GENERATE_COPY_PROMPT,
  GENERATE_COPY_SYSTEM,
  GenerateCopyOutput,
} from '../prompts/generateCopy';
import { createMockProvider } from './mock';
import { MOCK_SCRIPT } from './mockScript';

const generate = (handle: string, attempt: number) => ({
  prompt: GENERATE_COPY_PROMPT,
  role: 'generator' as const,
  system: GENERATE_COPY_SYSTEM,
  messages: [],
  schema: GenerateCopyOutput,
  maxTokens: 100,
  meta: { handle, attempt },
});

describe('mock provider', () => {
  it('returns the scripted draft for the attempt', async () => {
    const result = await createMockProvider().complete(generate('beeswax-wraps', 2));
    expect(result.data).toEqual(MOCK_SCRIPT['beeswax-wraps']?.[1]);
    expect(result.usage).toBeNull();
  });

  it('repeats the last draft past the end of the script', async () => {
    const result = await createMockProvider().complete(generate('beeswax-wraps', 9));
    expect(result.data).toEqual(MOCK_SCRIPT['beeswax-wraps']?.at(-1));
  });

  it('fails loudly for an unknown product instead of inventing copy', async () => {
    await expect(createMockProvider().complete(generate('unknown', 1))).rejects.toMatchObject({
      code: 'bad_request',
    });
  });

  it('does not pretend to audit claims', async () => {
    const provider = createMockProvider();
    expect(provider.supportsClaimAudit).toBe(false);
    await expect(
      provider.complete({
        ...generate('beeswax-wraps', 1),
        prompt: CLAIM_AUDIT_PROMPT,
        system: CLAIM_AUDIT_SYSTEM,
        schema: ClaimAuditOutput,
      }),
    ).rejects.toMatchObject({ code: 'bad_request' });
  });

  it('honours cancellation', async () => {
    const controller = new AbortController();
    const pending = createMockProvider({ latencyMs: 1000 }).complete(
      generate('beeswax-wraps', 1),
      controller.signal,
    );
    controller.abort();
    await expect(pending).rejects.toMatchObject({ code: 'aborted' });
  });

  it('does not wait when the signal is already aborted', async () => {
    await expect(
      createMockProvider({ latencyMs: 1000 }).complete(
        generate('beeswax-wraps', 1),
        AbortSignal.abort(),
      ),
    ).rejects.toMatchObject({ code: 'aborted' });
  });

  it('scripts every product in the supplied catalogue', () => {
    expect(Object.keys(MOCK_SCRIPT).sort()).toEqual(
      [
        'beeswax-wraps',
        'cast-iron-skillet-26',
        'ceramic-pour-over',
        'oak-salad-servers',
        'wool-dryer-balls',
      ].sort(),
    );
  });
});
