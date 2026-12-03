import type { Product } from '@/domain/product';
import { COPY_POLICY } from '@/domain/policy';
import { charCount } from '@/lib/text';
import { numericValues } from '@/lib/numbers';
import { INJECTION_PATTERNS, screenFreeText, stripHtml } from './sanitize';

export const INPUT_FINDING_CODES = [
  'html_removed',
  'prompt_injection_removed',
  'unverified_claim_removed',
  'placeholder_price',
  'draft_product',
  'sparse_data',
  'source_title_too_long',
] as const;

export type InputFindingCode = (typeof INPUT_FINDING_CODES)[number];

export const INPUT_FINDING_FIELDS = [
  'title',
  'materials',
  'dimensions',
  'features',
  'existing_description',
  'price',
  'tags',
] as const;

export type InputFindingField = (typeof INPUT_FINDING_FIELDS)[number];

export type InputFinding = {
  code: InputFindingCode;
  severity: 'info' | 'warning';
  field: InputFindingField;
  message: string;
  excerpt?: string;
};

/**
 * Everything the generator and the validator may rely on for one product.
 *
 * Trust model:
 * - Structured fields (title, materials, dimensions, features) are facts.
 * - `existing_description` is untrusted. Only sentences that survive screening are kept,
 *   and they are sent to the model fenced as reference text.
 * - Price and tags are not sent: copy never quotes a price, and tags are internal labels
 *   ("draft", "eco"), not evidence for claims.
 */
export type FactSheet = {
  productId: number;
  handle: string;
  title: string;
  materials: string[];
  dimensions: string;
  features: string[];
  /** Screened, sanitized description sentences, or null when nothing usable was left. */
  referenceText: string | null;
  /** Lower-cased text that claims in the copy must be grounded in. */
  evidenceText: string;
  /** Numbers stated anywhere in the evidence. */
  allowedNumbers: number[];
  findings: InputFinding[];
};

const INTERNAL_TAGS = new Set(['draft', 'hidden', 'archived']);

function cleanField(value: string, field: InputFindingField, findings: InputFinding[]): string {
  const { text, removed } = stripHtml(value);
  if (removed) {
    findings.push({
      code: 'html_removed',
      severity: 'warning',
      field,
      message: 'Markup removed from the source text.',
      excerpt: value.slice(0, 120),
    });
  }
  if (INJECTION_PATTERNS.some((p) => p.test(text))) {
    findings.push({
      code: 'prompt_injection_removed',
      severity: 'warning',
      field,
      message: 'Field looks like an instruction to the AI and was left out.',
      excerpt: text.slice(0, 120),
    });
    return '';
  }
  return text;
}

export function buildFactSheet(product: Product): FactSheet {
  const findings: InputFinding[] = [];

  const title = cleanField(product.title, 'title', findings);
  const materials = product.materials
    .map((m) => cleanField(m, 'materials', findings))
    .filter(Boolean);
  const dimensions = cleanField(product.dimensions, 'dimensions', findings);
  const features = product.features.map((f) => cleanField(f, 'features', findings)).filter(Boolean);

  const description = stripHtml(product.existing_description);
  if (description.removed) {
    findings.push({
      code: 'html_removed',
      severity: 'warning',
      field: 'existing_description',
      message: 'Markup (including a script tag) removed from the existing description.',
      excerpt: product.existing_description.slice(0, 120),
    });
  }
  const kept: string[] = [];
  for (const sentence of screenFreeText(description.text)) {
    if (sentence.verdict === 'kept') {
      kept.push(sentence.text);
    } else {
      findings.push({
        code:
          sentence.verdict === 'prompt_injection'
            ? 'prompt_injection_removed'
            : 'unverified_claim_removed',
        severity: 'warning',
        field: 'existing_description',
        message:
          sentence.verdict === 'prompt_injection'
            ? 'Sentence tries to instruct the AI. Removed before generation.'
            : `Sentence makes an unverified claim (${sentence.reason ?? 'claim'}). Removed before generation.`,
        excerpt: sentence.text,
      });
    }
  }
  const referenceText = kept.length > 0 ? kept.join(' ') : null;

  if (product.price <= 0) {
    findings.push({
      code: 'placeholder_price',
      severity: 'warning',
      field: 'price',
      message: `Price is ${product.price}, which looks like a placeholder. Check before publishing.`,
    });
  }
  const internalTags = product.tags.filter((t) => INTERNAL_TAGS.has(t.toLowerCase()));
  if (internalTags.length > 0) {
    findings.push({
      code: 'draft_product',
      severity: 'warning',
      field: 'tags',
      message: `Product is tagged "${internalTags.join(', ')}". Copy is generated but the listing may not be ready.`,
    });
  }
  if (features.length === 0 && !referenceText) {
    findings.push({
      code: 'sparse_data',
      severity: 'warning',
      field: 'features',
      message:
        'No features or usable description. Reaching the minimum word count without inventing details is hard.',
    });
  }
  if (charCount(title) > COPY_POLICY.seoTitleMaxChars) {
    findings.push({
      code: 'source_title_too_long',
      severity: 'info',
      field: 'title',
      message: `Source title is ${charCount(title)} characters. The SEO title must be shortened to ${COPY_POLICY.seoTitleMaxChars}.`,
    });
  }

  const evidenceText = [title, ...materials, dimensions, ...features, referenceText ?? '']
    .join('\n')
    .toLowerCase();

  return {
    productId: product.id,
    handle: product.handle,
    title,
    materials,
    dimensions,
    features,
    referenceText,
    evidenceText,
    allowedNumbers: [...numericValues(evidenceText)].sort((a, b) => a - b),
    findings,
  };
}
