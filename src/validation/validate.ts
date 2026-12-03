import type { GeneratedCopy } from '@/domain/policy';
import type { FactSheet } from '@/input/facts';
import {
  descriptionWordCount,
  noMetaText,
  plainText,
  seoTitleLength,
  seoTitleNamesProduct,
} from './rules/format';
import { claimsGrounded, noPricing, noTestimonials, numbersGrounded } from './rules/grounding';
import {
  exclamationLimit,
  noHype,
  noShouting,
  noSuperlatives,
  sentenceLength,
} from './rules/voice';
import type { CheckResult, Rule, Verdict } from './types';

/** Order is the order shown to reviewers: hard limits, then voice, then grounding. */
export const RULES: readonly Rule[] = [
  seoTitleLength,
  descriptionWordCount,
  plainText,
  noMetaText,
  sentenceLength,
  noHype,
  noSuperlatives,
  exclamationLimit,
  noPricing,
  noTestimonials,
  numbersGrounded,
  claimsGrounded,
  seoTitleNamesProduct,
  noShouting,
];

export function runRules(
  copy: GeneratedCopy,
  facts: FactSheet,
  rules: readonly Rule[] = RULES,
): CheckResult[] {
  return rules.map((rule) => {
    const outcome = rule.check(copy, facts);
    return {
      rule: rule.code,
      label: rule.label,
      severity: rule.severity,
      status: outcome.passed ? 'pass' : 'fail',
      message: outcome.message,
      ...(!outcome.passed && outcome.evidence?.length ? { evidence: outcome.evidence } : {}),
    };
  });
}

/** A draft is accepted only when no error-level check failed. */
export function verdictFrom(checks: CheckResult[]): Verdict {
  const rejected = checks.some((c) => c.severity === 'error' && c.status === 'fail');
  return { status: rejected ? 'rejected' : 'accepted', checks };
}

export function validateDraft(copy: GeneratedCopy, facts: FactSheet): Verdict {
  return verdictFrom(runRules(copy, facts));
}

/** Failed error checks as one line each: what the report lists and what the model must fix. */
export function rejectionReasons(checks: CheckResult[]): string[] {
  return checks
    .filter((c) => c.severity === 'error' && c.status === 'fail')
    .map((c) =>
      c.evidence?.length
        ? `${c.message} Found: ${c.evidence.map((e) => `"${e}"`).join(', ')}.`
        : c.message,
    );
}
