import { z } from 'zod';

/**
 * The brief's limits plus the brand-voice thresholds we chose. One place, so the prompt,
 * the validator, the UI counters and the README all quote the same numbers.
 */
export const COPY_POLICY = {
  seoTitleMaxChars: 60,
  descriptionMinWords: 80,
  descriptionMaxWords: 150,
  /** "Short sentences": no sentence longer than this. */
  maxSentenceWords: 20,
  /** "Friendly" allows one; more reads as hype. */
  maxExclamations: 1,
  /** Repairs after the first draft, so up to 3 drafts per product. */
  maxRepairAttempts: 2,
} as const;

export type CopyPolicy = typeof COPY_POLICY;

/** What the model must return. Limits are checked by the validator, not the schema. */
export const GeneratedCopySchema = z.object({
  seoTitle: z
    .string()
    .describe(`SEO title, at most ${COPY_POLICY.seoTitleMaxChars} characters including spaces`),
  description: z
    .string()
    .describe(
      `Product description, ${COPY_POLICY.descriptionMinWords} to ${COPY_POLICY.descriptionMaxWords} words of plain prose`,
    ),
});

export type GeneratedCopy = z.infer<typeof GeneratedCopySchema>;
