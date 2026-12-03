import { hc, type InferResponseType } from 'hono/client';
import type { AppType } from '@/server/app';

/** Typed client: request and response types come straight from the server routes. */
export const api = hc<AppType>('/');

export type AppConfig = InferResponseType<typeof api.api.config.$get>;
export type ProductRow = InferResponseType<typeof api.api.products.$get>[number];
export type ProductResult = InferResponseType<
  (typeof api.api.products)[':id']['generate']['$post'],
  200
>;
export type Attempt = ProductResult['attempts'][number];
export type Check = Attempt['checks'][number];

async function json<T>(response: {
  ok: boolean;
  status: number;
  json: () => Promise<unknown>;
}): Promise<T> {
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error ?? `Request failed (${response.status})`);
  }
  return (await response.json()) as T;
}

export const fetchConfig = async (): Promise<AppConfig> => json(await api.api.config.$get());
export const fetchProducts = async (): Promise<ProductRow[]> => json(await api.api.products.$get());
export const generateProduct = async (id: number): Promise<ProductResult> =>
  json(await api.api.products[':id'].generate.$post({ param: { id: String(id) } }));
