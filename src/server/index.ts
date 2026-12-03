import { existsSync } from 'node:fs';
import { Hono } from 'hono';
import { serveStatic } from '@hono/bun';
import { createProvider } from '@/ai';
import { loadConfig } from '@/config';
import { loadProducts } from '@/input/load';
import { createApp } from './app';

const config = loadConfig();
const products = await loadProducts(config.PRODUCTS_PATH);
const provider = createProvider(config);

const server = new Hono().route('/', createApp({ products, provider }));

// In production the built UI is served from the same origin. In dev, Vite proxies /api here.
if (process.env.NODE_ENV === 'production' && existsSync('dist/index.html')) {
  server.use('/*', serveStatic({ root: './dist' }));
  server.get('*', serveStatic({ path: './dist/index.html' }));
}

console.log(
  `API on http://127.0.0.1:${config.PORT} (provider: ${provider.name}, ${products.length} products)`,
);

export default { port: config.PORT, hostname: '127.0.0.1', fetch: server.fetch, idleTimeout: 120 };
