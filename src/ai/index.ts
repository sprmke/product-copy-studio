import type { AppConfig } from '@/config';
import { withResponseCache } from './cache';
import { createAnthropicProvider } from './providers/anthropic';
import { createMockProvider } from './providers/mock';
import type { LlmProvider } from './types';

/** Builds the configured provider. The live provider is wrapped in the disk cache unless disabled. */
export function createProvider(config: AppConfig, options: { cache?: boolean } = {}): LlmProvider {
  if (config.LLM_PROVIDER === 'mock') return createMockProvider();
  const live = createAnthropicProvider({
    ...(config.ANTHROPIC_API_KEY ? { apiKey: config.ANTHROPIC_API_KEY } : {}),
    models: { generator: config.GENERATOR_MODEL, auditor: config.AUDITOR_MODEL },
  });
  return options.cache === false ? live : withResponseCache(live, config.LLM_CACHE_DIR);
}

export type { LlmProvider } from './types';
