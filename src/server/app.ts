import { zValidator } from '@hono/zod-validator';
import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { HTTPException } from 'hono/http-exception';
import { secureHeaders } from 'hono/secure-headers';
import { z } from 'zod';
import { LlmError, type LlmProvider } from '@/ai/types';
import { COPY_POLICY } from '@/domain/policy';
import type { Product } from '@/domain/product';
import { buildFactSheet } from '@/input/facts';
import { generateForProduct } from '@/pipeline/generateProduct';
import { buildReport } from '@/pipeline/run';
import type { ProductResult } from '@/pipeline/types';

export type AppDeps = { products: Product[]; provider: LlmProvider };

/**
 * JSON API behind the review UI. Routes are chained so `AppType` carries every route's
 * input and output types to the typed client in `web/`.
 */
export function createApp({ products, provider }: AppDeps) {
  const results = new Map<number, ProductResult>();
  /** One generation per product at a time; a second request joins the first run. */
  const inFlight = new Map<number, Promise<ProductResult>>();
  const findProduct = (id: number) => products.find((p) => p.id === id);

  const app = new Hono()
    .use('*', secureHeaders())
    .use('/api/*', bodyLimit({ maxSize: 16 * 1024 }))
    .get('/api/health', (c) => c.json({ ok: true }))
    .get('/api/config', (c) =>
      c.json({
        provider: provider.name,
        policy: COPY_POLICY,
      }),
    )
    .get('/api/products', (c) =>
      c.json(
        products.map((product) => {
          const facts = buildFactSheet(product);
          return {
            product,
            facts: {
              title: facts.title,
              materials: facts.materials,
              dimensions: facts.dimensions,
              features: facts.features,
              referenceText: facts.referenceText,
              allowedNumbers: facts.allowedNumbers,
              findings: facts.findings,
            },
            result: results.get(product.id) ?? null,
          };
        }),
      ),
    )
    .post(
      '/api/products/:id/generate',
      zValidator('param', z.object({ id: z.coerce.number().int().positive() }), (result, c) => {
        if (!result.success) {
          return c.json({ error: 'Product id must be a positive whole number.' }, 400);
        }
      }),
      async (c) => {
        const { id } = c.req.valid('param');
        const product = findProduct(id);
        if (!product) throw new HTTPException(404, { message: `No product with id ${id}` });

        // The run is shared by every caller, so no single caller's disconnect cancels it, and
        // it stores its own result: a reload after closing the tab still shows the copy.
        let pending = inFlight.get(id);
        if (!pending) {
          pending = generateForProduct(product, { provider })
            .then((result) => {
              results.set(id, result);
              return result;
            })
            .finally(() => inFlight.delete(id));
          inFlight.set(id, pending);
        }
        return c.json(await pending);
      },
    )
    .get('/api/report', (c) => {
      const report = buildReport([...results.values()], provider, 0);
      c.header('Content-Disposition', 'attachment; filename="results.json"');
      return c.json(report);
    });

  app.onError((error, c) => {
    if (error instanceof HTTPException) return c.json({ error: error.message }, error.status);
    if (error instanceof LlmError) return c.json({ error: error.message, code: error.code }, 502);
    console.error(error);
    return c.json({ error: 'Something went wrong. Check the server log.' }, 500);
  });
  app.notFound((c) => c.json({ error: 'Not found' }, 404));

  return app;
}

export type AppType = ReturnType<typeof createApp>;
