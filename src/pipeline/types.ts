import { z } from 'zod';
import { GeneratedCopySchema } from '@/domain/policy';
import { INPUT_FINDING_CODES, INPUT_FINDING_FIELDS } from '@/input/facts';
import { RULE_CODES } from '@/validation/types';

/**
 * The results file contract. The CLI writes it, the API serves it, the UI reads it and the
 * tests parse it, all through this one schema.
 */

const CountSchema = z.number().int().nonnegative();

const CheckResultSchema = z.object({
  rule: z.enum(RULE_CODES),
  label: z.string(),
  severity: z.enum(['error', 'warning']),
  status: z.enum(['pass', 'fail', 'skipped']),
  message: z.string(),
  evidence: z.array(z.string()).optional(),
});

const UsageSchema = z.object({
  inputTokens: CountSchema,
  outputTokens: CountSchema,
  cacheReadTokens: CountSchema,
  cacheWriteTokens: CountSchema,
});

export const AttemptSchema = z.object({
  attempt: z.number().int().positive(),
  status: z.enum(['accepted', 'rejected', 'error']),
  copy: GeneratedCopySchema.nullable(),
  checks: z.array(CheckResultSchema),
  rejectionReasons: z.array(z.string()),
  error: z.object({ code: z.string(), message: z.string() }).optional(),
  model: z.string().nullable(),
  cached: z.boolean(),
  latencyMs: CountSchema,
  usage: UsageSchema.nullable(),
});

export const InputFindingSchema = z.object({
  code: z.enum(INPUT_FINDING_CODES),
  severity: z.enum(['info', 'warning']),
  field: z.enum(INPUT_FINDING_FIELDS),
  message: z.string(),
  excerpt: z.string().optional(),
});

export const ProductResultSchema = z.object({
  id: z.number().int().positive(),
  handle: z.string().min(1),
  sourceTitle: z.string().min(1),
  /** Every product ends accepted or rejected, as the brief requires. */
  status: z.enum(['accepted', 'rejected']),
  /** The final draft: the accepted one, or the last rejected one for a human to fix. */
  copy: GeneratedCopySchema.nullable(),
  rejectionReasons: z.array(z.string()),
  warnings: z.array(z.string()),
  inputFindings: z.array(InputFindingSchema),
  metrics: z.object({ seoTitleChars: CountSchema, descriptionWords: CountSchema }).nullable(),
  attempts: z.array(AttemptSchema).min(1),
});

export const RunReportSchema = z
  .object({
    schemaVersion: z.literal(1),
    generatedAt: z.string(),
    provider: z.enum(['anthropic', 'mock']),
    models: z.object({ generator: z.string(), auditor: z.string() }),
    prompts: z.array(z.string()),
    policy: z.record(z.string(), z.number()),
    summary: z.object({
      total: CountSchema,
      accepted: CountSchema,
      rejected: CountSchema,
      attempts: CountSchema,
      cacheHits: CountSchema,
      inputTokens: CountSchema,
      outputTokens: CountSchema,
      durationMs: CountSchema,
    }),
    results: z.array(ProductResultSchema),
  })
  .refine((report) => report.summary.total === report.results.length, {
    error: 'summary.total must match results.length',
    path: ['summary', 'total'],
  })
  .refine((report) => report.summary.accepted + report.summary.rejected === report.summary.total, {
    error: 'accepted plus rejected must match total',
    path: ['summary'],
  })
  .refine(
    (report) => new Set(report.results.map((result) => result.id)).size === report.results.length,
    {
      error: 'result ids must be unique',
      path: ['results'],
    },
  );

export type Attempt = z.infer<typeof AttemptSchema>;
export type ProductResult = z.infer<typeof ProductResultSchema>;
export type RunReport = z.infer<typeof RunReportSchema>;
