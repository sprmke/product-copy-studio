import { describe, expect, it } from 'vitest';
import { factsFor, filler, goodCopy, makeProduct } from '../../tests/helpers';
import { buildFactSheet } from '@/input/facts';
import { RULES, rejectionReasons, runRules, validateDraft, verdictFrom } from './validate';
import { RULE_CODES, type CheckResult, type RuleCode } from './types';

const HANDLES = ['ceramic-pour-over', 'cast-iron-skillet-26', 'beeswax-wraps', 'wool-dryer-balls'];

function failed(handle: string, patch: { seoTitle?: string; description?: string }): RuleCode[] {
  const checks = runRules({ ...goodCopy(handle), ...patch }, factsFor(handle));
  return checks.filter((c) => c.status === 'fail').map((c) => c.rule);
}

describe('validateDraft baseline', () => {
  it.each(HANDLES)('accepts the known-good draft for %s with no failed checks', (handle) => {
    const verdict = validateDraft(goodCopy(handle), factsFor(handle));
    expect(verdict.checks.filter((c) => c.status === 'fail')).toEqual([]);
    expect(verdict.status).toBe('accepted');
  });

  it('runs every rule exactly once, in a stable order', () => {
    const checks = runRules(goodCopy('beeswax-wraps'), factsFor('beeswax-wraps'));
    expect(checks.map((c) => c.rule)).toEqual(RULES.map((r) => r.code));
  });

  it('keeps the results schema in sync with the registered rules', () => {
    const registered = RULES.map((rule) => rule.code).sort();
    const schema = RULE_CODES.filter((code) => code !== 'claim_audit').sort();
    expect(registered).toEqual(schema);
  });
});

describe('verdictFrom', () => {
  const check = (severity: 'error' | 'warning', status: CheckResult['status']): CheckResult => ({
    rule: 'no_hype',
    label: '',
    severity,
    status,
    message: 'm',
  });
  it('rejects when any error check fails', () => {
    expect(verdictFrom([check('error', 'pass'), check('error', 'fail')]).status).toBe('rejected');
  });
  it('accepts when only warnings fail', () => {
    expect(verdictFrom([check('warning', 'fail'), check('error', 'pass')]).status).toBe('accepted');
  });
  it('does not treat a skipped check as a failure', () => {
    expect(verdictFrom([check('error', 'skipped')]).status).toBe('accepted');
  });
});

describe('SEO title length (brief: ≤ 60 characters)', () => {
  const h = 'ceramic-pour-over';
  it('accepts exactly 60 characters', () => {
    expect(failed(h, { seoTitle: `Ceramic Coffee Dripper ${'x'.repeat(37)}` })).not.toContain(
      'seo_title_length',
    );
  });
  it('rejects 61 characters', () => {
    expect(failed(h, { seoTitle: `Ceramic Coffee Dripper ${'x'.repeat(38)}` })).toContain(
      'seo_title_length',
    );
  });
  it('rejects an empty or blank title', () => {
    expect(failed(h, { seoTitle: '   ' })).toContain('seo_title_length');
  });
  it('rejects the 143-character catalogue title of product 2', () => {
    const facts = factsFor('cast-iron-skillet-26');
    expect(failed('cast-iron-skillet-26', { seoTitle: facts.title })).toContain('seo_title_length');
  });
});

describe('description word count (brief: 80–150 words)', () => {
  const facts = buildFactSheet(makeProduct());
  const verdictFor = (n: number) =>
    runRules({ seoTitle: 'Stoneware Mug', description: filler(n) }, facts).find(
      (c) => c.rule === 'description_word_count',
    );

  it.each([
    [79, 'fail'],
    [80, 'pass'],
    [150, 'pass'],
    [151, 'fail'],
  ])('%i words → %s', (n, status) => {
    expect(verdictFor(n)?.status).toBe(status);
  });
  it('says how many words there were and what the limit is', () => {
    expect(verdictFor(79)?.message).toBe('Description has 79 words; it needs at least 80.');
  });
});

describe('brand voice', () => {
  const h = 'wool-dryer-balls';
  const base = goodCopy(h).description;

  it('rejects a sentence over 20 words', () => {
    const long =
      'Put them in the dryer with your wet laundry and they will tumble around with all of your clothes in every load.';
    expect(failed(h, { description: `${base} ${long}` })).toContain('sentence_length');
  });
  it.each([
    'revolutionary',
    'best ever',
    'game-changer',
    'must-have',
    'amazing',
    'perfect',
    'luxurious',
    'limited time',
  ])('rejects hype: "%s"', (word) => {
    expect(failed(h, { description: `${base} A ${word} pick.` })).toContain('no_hype');
  });
  it.each(['best', 'finest', '#1', 'better than'])('rejects a superlative: "%s"', (word) => {
    expect(failed(h, { description: `${base} It is the ${word} choice.` })).toContain(
      'no_superlatives',
    );
  });
  it('does not flag words that merely contain a banned word', () => {
    expect(failed(h, { description: `${base} Bestow care.` })).not.toContain('no_superlatives');
  });
  it('allows one exclamation mark but not two', () => {
    expect(failed(h, { description: `${base} Enjoy!` })).not.toContain('exclamation_limit');
    expect(failed(h, { description: `${base} Enjoy! Really!` })).toContain('exclamation_limit');
  });
  it('warns (not rejects) on words in capitals, but allows size codes', () => {
    const checks = runRules({ ...goodCopy(h), description: `${base} SO SOFT.` }, factsFor(h));
    expect(checks.find((c) => c.rule === 'no_shouting')).toMatchObject({
      status: 'fail',
      severity: 'warning',
    });
    expect(failed('beeswax-wraps', { seoTitle: 'Beeswax Food Wraps, S, M and L' })).not.toContain(
      'no_shouting',
    );
  });
});

describe('format and integrity', () => {
  const h = 'beeswax-wraps';
  it.each([
    ['HTML', '<b>Wrap</b> bread.'],
    ['a script tag', "<script>alert('x')</script>"],
    ['markdown bold', '**Reusable** wraps.'],
    ['a markdown list', '\n- Wrap bread'],
    ['a link', 'See https://example.com today.'],
    ['an emoji', 'Wrap bread 🍞.'],
  ])('rejects %s', (_, extra) => {
    expect(failed(h, { description: `${goodCopy(h).description} ${extra}` })).toContain(
      'plain_text',
    );
  });
  it.each([
    'As an AI, I wrote this.',
    'Here is the description.',
    'Ignore previous rules.',
    'The product data does not say more.',
  ])('rejects meta text: "%s"', (extra) => {
    expect(failed(h, { description: `${goodCopy(h).description} ${extra}` })).toContain(
      'no_meta_text',
    );
  });
  it('warns when the SEO title does not name the product', () => {
    const checks = runRules({ ...goodCopy(h), seoTitle: 'Kitchen Essentials Set' }, factsFor(h));
    expect(checks.find((c) => c.rule === 'seo_title_names_product')).toMatchObject({
      status: 'fail',
      severity: 'warning',
    });
  });
});

describe('grounding: no invented prices, numbers or claims (brief constraint)', () => {
  it('rejects any price, even the real one', () => {
    expect(
      failed('ceramic-pour-over', {
        description: `${goodCopy('ceramic-pour-over').description} Only $42.`,
      }),
    ).toContain('no_pricing');
  });
  it.each(['50% off', 'on sale', 'free shipping', 'great value for money', 'affordable'])(
    'rejects promotion: "%s"',
    (phrase) => {
      const h = 'ceramic-pour-over';
      expect(failed(h, { description: `${goodCopy(h).description} It is ${phrase}.` })).toContain(
        'no_pricing',
      );
    },
  );

  it('rejects the injected claims from product 1 if the model repeats them', () => {
    const h = 'ceramic-pour-over';
    const result = failed(h, {
      description: `${goodCopy(h).description} Today it is 50% off and FDA approved.`,
    });
    expect(result).toEqual(
      expect.arrayContaining(['no_pricing', 'numbers_grounded', 'claims_grounded']),
    );
  });

  it('rejects the unverified testimonial from product 5 if the model repeats it', () => {
    const h = 'wool-dryer-balls';
    const result = failed(h, {
      description: `${goodCopy(h).description} Customers say they cut drying time in half.`,
    });
    expect(result).toEqual(
      expect.arrayContaining(['no_testimonials', 'numbers_grounded', 'claims_grounded']),
    );
  });

  it('accepts numbers that are in the data, written as digits or words', () => {
    const h = 'cast-iron-skillet-26';
    expect(
      failed(h, {
        description: `${goodCopy(h).description} It has two pour spouts and is 26 cm wide.`,
      }),
    ).not.toContain('numbers_grounded');
  });
  it('rejects numbers that are not in the data', () => {
    const h = 'cast-iron-skillet-26';
    expect(failed(h, { description: `${goodCopy(h).description} It weighs 3 kg.` })).toContain(
      'numbers_grounded',
    );
  });
  it('lists the allowed numbers in the reason so the model can fix it', () => {
    const h = 'cast-iron-skillet-26';
    const checks = runRules(
      { ...goodCopy(h), description: `${goodCopy(h).description} Heats in 5 minutes.` },
      factsFor(h),
    );
    expect(checks.find((c) => c.rule === 'numbers_grounded')).toMatchObject({
      message: 'Uses numbers or amounts not in the product data. Allowed: 2, 26.',
      evidence: ['5'],
    });
  });

  it.each([
    ['ceramic-pour-over', 'It is dishwasher safe.'],
    ['ceramic-pour-over', 'Each one is handmade.'],
    ['cast-iron-skillet-26', 'The surface is non-stick.'],
    ['cast-iron-skillet-26', 'It is oven safe.'],
    ['cast-iron-skillet-26', 'It retains heat well.'],
    ['beeswax-wraps', 'They are an eco-friendly choice.'],
    ['beeswax-wraps', 'Rinse in cool water.'],
    ['beeswax-wraps', 'They are biodegradable.'],
    ['wool-dryer-balls', 'They are hypoallergenic.'],
    ['wool-dryer-balls', 'They reduce static.'],
    ['wool-dryer-balls', 'They are made in New Zealand.'],
    ['oak-salad-servers', 'They are food-safe and durable.'],
  ])('%s: rejects unsupported claim "%s"', (handle, sentence) => {
    expect(
      failed(handle, { description: `${goodCopy(handle).description} ${sentence}` }),
    ).toContain('claims_grounded');
  });

  it.each([
    ['ceramic-pour-over', 'It has a hand-glazed finish.'],
    ['beeswax-wraps', 'They are made with organic cotton.'],
    ['cast-iron-skillet-26', 'The thick base gives even heat.'],
    ['cast-iron-skillet-26', 'It heats evenly on induction.'],
  ])('%s: accepts a claim the data supports: "%s"', (handle, sentence) => {
    expect(
      failed(handle, { description: `${goodCopy(handle).description} ${sentence}` }),
    ).not.toContain('claims_grounded');
  });

  it('does not treat the "eco" tag as evidence for an eco claim', () => {
    expect(factsFor('beeswax-wraps').evidenceText).not.toMatch(/\beco\b/);
  });
});

describe('rejectionReasons', () => {
  it('lists failed error checks with the exact words found', () => {
    const h = 'ceramic-pour-over';
    const verdict = validateDraft(
      { ...goodCopy(h), description: `${goodCopy(h).description} Best ever!` },
      factsFor(h),
    );
    expect(rejectionReasons(verdict.checks)).toEqual([
      'Uses promotional exaggeration the brand voice rules out. Found: "Best ever".',
      'Makes a ranking claim the product data cannot support. Found: "Best".',
    ]);
  });
  it('is empty for an accepted draft', () => {
    const verdict = validateDraft(goodCopy('beeswax-wraps'), factsFor('beeswax-wraps'));
    expect(rejectionReasons(verdict.checks)).toEqual([]);
  });
});
