/**
 * AI gateway guard. Every model call goes through
 * src/ai/providers/, which owns structured output, retries, caching and error mapping.
 * This fails when the Anthropic SDK or a provider host appears anywhere else, or when an
 * API key looks hard-coded.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOTS = ['src', 'web/src', 'scripts'];
const GATEWAY = join('src', 'ai', 'providers');
const SDK = /from ['"]@anthropic-ai\/sdk/;
const HOSTS = /api\.anthropic\.com|api\.openai\.com|generativelanguage\.googleapis\.com/;
const KEY = /sk-ant-[a-z0-9-]{10,}/i;

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, out);
    else if (/\.(ts|tsx)$/.test(name) && path !== join('scripts', 'check-ai-gateway.ts'))
      out.push(path);
  }
  return out;
}

const failures: string[] = [];
for (const file of ROOTS.flatMap((root) => walk(root))) {
  const inGateway = file.startsWith(GATEWAY);
  readFileSync(file, 'utf8')
    .split('\n')
    .forEach((line, i) => {
      const where = `${relative('.', file)}:${i + 1}`;
      if (!inGateway && SDK.test(line))
        failures.push(`${where}  Anthropic SDK imported outside src/ai/providers/`);
      if (!inGateway && HOSTS.test(line))
        failures.push(`${where}  provider host outside src/ai/providers/`);
      if (KEY.test(line)) failures.push(`${where}  looks like a hard-coded API key`);
    });
}

if (failures.length > 0) {
  console.error(`AI gateway check failed:\n${failures.join('\n')}`);
  process.exit(1);
}
console.log('AI gateway check passed: provider access is confined to src/ai/providers/.');
