import { z } from 'zod';

/**
 * Environment, validated once. Bun loads `.env` automatically; nothing here is ever logged.
 * The default provider is the offline mock, so a fresh clone runs with no key.
 */
const EnvSchema = z
  .object({
    LLM_PROVIDER: z.enum(['mock', 'anthropic']).default('mock'),
    ANTHROPIC_API_KEY: z.string().optional(),
    GENERATOR_MODEL: z.string().min(1).default('claude-opus-5-5'),
    AUDITOR_MODEL: z.string().min(1).default('claude-haiku-5-5'),
    LLM_CACHE_DIR: z.string().min(1).default('.cache/llm'),
    /** Catalogue the API serves. The CLI takes `--input` instead. */
    PRODUCTS_PATH: z.string().min(1).default('data/products.json'),
    PORT: z.coerce.number().int().positive().max(65535).default(8787),
  })
  .superRefine((env, ctx) => {
    if (env.LLM_PROVIDER === 'anthropic' && !env.ANTHROPIC_API_KEY) {
      ctx.addIssue({
        code: 'custom',
        path: ['ANTHROPIC_API_KEY'],
        message:
          'LLM_PROVIDER=anthropic needs ANTHROPIC_API_KEY. Copy .env.example to .env and set it, or use LLM_PROVIDER=mock.',
      });
    }
  });

export type AppConfig = z.infer<typeof EnvSchema>;

export function loadConfig(env: Record<string, string | undefined> = process.env): AppConfig {
  const blankToUndefined = Object.fromEntries(
    Object.entries(env).map(([k, v]) => [k, v === '' ? undefined : v]),
  );
  const parsed = EnvSchema.safeParse(blankToUndefined);
  if (!parsed.success) {
    throw new Error(
      `Invalid configuration:\n${parsed.error.issues.map((i) => `- ${i.path.join('.')}: ${i.message}`).join('\n')}`,
    );
  }
  return parsed.data;
}
