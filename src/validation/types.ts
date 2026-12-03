import type { GeneratedCopy } from '@/domain/policy';
import type { FactSheet } from '@/input/facts';

export const RULE_CODES = [
  'seo_title_length',
  'seo_title_names_product',
  'description_word_count',
  'sentence_length',
  'plain_text',
  'no_meta_text',
  'no_hype',
  'no_superlatives',
  'exclamation_limit',
  'no_shouting',
  'no_pricing',
  'no_testimonials',
  'numbers_grounded',
  'claims_grounded',
  'claim_audit',
] as const;

export type RuleCode = (typeof RULE_CODES)[number];

/** Errors reject a draft. Warnings are reported but do not. */
export type Severity = 'error' | 'warning';

export type CheckResult = {
  rule: RuleCode;
  label: string;
  severity: Severity;
  status: 'pass' | 'fail' | 'skipped';
  /** Plain-English reason. On a failure it is what the model is told to fix. */
  message: string;
  /** The exact words that triggered a failure, for the UI and the repair prompt. */
  evidence?: string[];
};

export type RuleOutcome =
  { passed: true; message: string } | { passed: false; message: string; evidence?: string[] };

export type Rule = {
  code: RuleCode;
  label: string;
  severity: Severity;
  check: (copy: GeneratedCopy, facts: FactSheet) => RuleOutcome;
};

export type Verdict = {
  status: 'accepted' | 'rejected';
  checks: CheckResult[];
};
