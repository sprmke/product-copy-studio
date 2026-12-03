import { z } from 'zod';

/** Shape of one entry in `data/products.json`. Unknown keys are rejected so drift is loud. */
export const ProductSchema = z
  .object({
    id: z.number().int().positive(),
    handle: z.string().min(1),
    title: z.string().min(1),
    price: z.number().nonnegative(),
    materials: z.array(z.string()),
    dimensions: z.string(),
    features: z.array(z.string()),
    tags: z.array(z.string()),
    existing_description: z.string(),
  })
  .strict();

export const ProductListSchema = z
  .array(ProductSchema)
  .min(1)
  .refine((list) => new Set(list.map((p) => p.id)).size === list.length, {
    error: 'Product ids must be unique',
  })
  .refine((list) => new Set(list.map((p) => p.handle)).size === list.length, {
    error: 'Product handles must be unique',
  });

export type Product = z.infer<typeof ProductSchema>;
