/**
 * Word lists behind the brand-voice and grounding rules. Kept as data so a reviewer can read
 * the policy in one place, and so the input screen and the output validator share it.
 *
 * All patterns are case-insensitive. Matching is on word boundaries to avoid hits inside
 * other words ("best" must not match "bestow").
 */

/** Promotional exaggeration. Never allowed, whatever the facts say. */
export const HYPE_PATTERNS: readonly RegExp[] = [
  /\brevolution(?:ary|ise|ize)?\b/i,
  /\bgame[- ]?chang(?:er|ing)\b/i,
  /\bbest[- ]ever\b/i,
  /\blife[- ]?chang(?:ing|er)\b/i,
  /\bultimate\b/i,
  /\bunbeatable\b/i,
  /\bunmatched\b/i,
  /\bunrivall?ed\b/i,
  /\bunparall?eled\b/i,
  /\bworld[- ]class\b/i,
  /\bcutting[- ]edge\b/i,
  /\bstate[- ]of[- ]the[- ]art\b/i,
  /\bmust[- ]have\b/i,
  /\bamazing(?:ly)?\b/i,
  /\bincredibl[ey]\b/i,
  /\bstunning\b/i,
  /\bbreathtaking\b/i,
  /\bmagical\b/i,
  /\bperfect(?:ly|ion)?\b/i,
  /\bflawless(?:ly)?\b/i,
  /\bluxur(?:y|ious)\b/i,
  /\bexceptional(?:ly)?\b/i,
  /\bextraordinary\b/i,
  /\bsuperior\b/i,
  /\bgroundbreaking\b/i,
  /\bnext[- ]level\b/i,
  /\biconic\b/i,
  /\blegendary\b/i,
  /\bmind[- ]blowing\b/i,
  /\bmiracle\b/i,
  /\btop[- ]notch\b/i,
  /\bsecond to none\b/i,
  /\blike no other\b/i,
  /\bone[- ]of[- ]a[- ]kind\b/i,
  // Urgency and scarcity
  /\blimited[- ]time\b/i,
  /\b(?:today|now) only\b/i,
  /\bwhile (?:stocks?|supplies) last\b/i,
  /\bselling fast\b/i,
  /\bhurry\b/i,
  /\bact now\b/i,
  /\bdon'?t miss\b/i,
];

/** Superlatives: an unprovable ranking claim. */
export const SUPERLATIVE_PATTERNS: readonly RegExp[] = [
  /\bbest\b/i,
  /\bfinest\b/i,
  /\bgreatest\b/i,
  /#\s?1\b/i,
  /\bnumber one\b/i,
  /\bmost (?:durable|reliable|popular|loved|effective|versatile|comfortable|advanced)\b/i,
  /\bbetter than\b/i,
  /\bthe only\b/i,
];

/** Social proof the catalogue cannot back up. */
export const TESTIMONIAL_PATTERNS: readonly RegExp[] = [
  /\bcustomers?\s+(?:say|love|rave|agree|report|swear)\b/i,
  /\b(?:people|users|cooks|shoppers|buyers|fans)\s+(?:say|love|rave|agree|swear)\b/i,
  /\breviewers?\b/i,
  /\breviews?\b/i,
  /\brated\b/i,
  /\b\d(?:\.\d)?\s*stars?\b/i,
  /\bfive[- ]star\b/i,
  /\bloved by\b/i,
  /\bbest[- ]?sell(?:er|ing)\b/i,
  /\bpopular\b/i,
  /\bfan[- ]favou?rite\b/i,
  /\baward[- ]?winning\b/i,
  /\btestimonials?\b/i,
];

/** Money talk. Copy never states a price, even the real one (prices change; the page shows them). */
export const PRICING_PATTERNS: readonly RegExp[] = [
  /[$€£¥₱]\s?\d/,
  /\b\d+(?:[.,]\d+)?\s?(?:usd|eur|gbp|aud|nzd|php|dollars?|euros?|pounds?)\b/i,
  /\bprices?d?\b/i,
  /\bcosts?\b/i,
  /\bcheap(?:er|est)?\b/i,
  /\baffordabl[ey]\b/i,
  /\bbargain\b/i,
  /\bdeals?\b/i,
  /\bdiscount(?:s|ed)?\b/i,
  /\bon sale\b/i,
  /\bsale\b/i,
  /\b\d+\s?%\s?off\b/i,
  /\b(?:half|\d+%?) off\b/i,
  /\bfree (?:shipping|delivery|gift|today|now|of charge)\b/i,
  // "free" as a price, but not "fragrance free" or "plastic-free"
  /\b(?:for|is|are|it's|they're|totally|completely) free\b(?![- ]\w*(?:free|from))/i,
  /\bat no (?:extra )?cost\b/i,
  /\bcomplimentary\b/i,
  /\bcoupons?\b/i,
  /\bpromo(?:tion|code)?s?\b/i,
  /\bvalue for money\b/i,
  /\bsave \$?\d/i,
];

/**
 * Claim terms that are allowed only when the product data says the same thing.
 * `evidence` defaults to `pattern`; set it when the copy may phrase a supported fact
 * differently from the data (data: "Even Heat", copy: "heats evenly").
 */
export type ClaimTerm = {
  id: string;
  label: string;
  pattern: RegExp;
  evidence?: RegExp;
};

export const CLAIM_TERMS: readonly ClaimTerm[] = [
  {
    id: 'certification',
    label: 'certification or approval',
    pattern:
      /\b(?:certified|certification|approved|accredited|fda|usda|ce[- ]marked|gots|fsc|oeko[- ]?tex|iso\s?\d+|lab[- ]tested|tested)\b/i,
  },
  { id: 'food_safe', label: 'food safety', pattern: /\bfood[- ]?(?:safe|grade)\b/i },
  { id: 'dishwasher', label: 'dishwasher safety', pattern: /\bdishwasher\b/i },
  { id: 'microwave', label: 'microwave use', pattern: /\bmicrowave\b/i },
  { id: 'oven', label: 'oven use', pattern: /\boven(?:[- ]safe|proof)?\b/i },
  { id: 'freezer', label: 'freezer use', pattern: /\bfreezer\b/i },
  {
    id: 'non_toxic',
    label: 'toxicity or chemical claim',
    pattern:
      /\b(?:non[- ]?toxic|toxins?|bpa[- ]?free|chemical[- ]free|lead[- ]free|pfas|pfoa|ptfe)\b/i,
  },
  {
    id: 'health',
    label: 'health or hygiene claim',
    pattern:
      /\b(?:hypoallergenic|allerg(?:y|ies|en)|anti[- ]?bacterial|anti[- ]?microbial|germs?|hygienic|cures?|heals?|therapeutic|clinically|doctors?)\b/i,
  },
  { id: 'organic', label: 'organic claim', pattern: /\borganic\b/i },
  { id: 'natural', label: '"natural" claim', pattern: /\b(?:all[- ])?natural(?:ly)?\b/i },
  {
    id: 'eco',
    label: 'environmental claim',
    pattern:
      /\b(?:eco[- ]?friendly|environment(?:al(?:ly)?)?(?:[- ]friendly)?|sustainabl[ey]|sustainably|green(?:er)?|planet|earth[- ]friendly|carbon|zero[- ]waste|waste|plastic[- ]free|single[- ]use plastic|biodegradable|compostable|recyclable|recycled|ethical(?:ly)?)\b/i,
  },
  {
    id: 'durability',
    label: 'durability or lifespan claim',
    pattern:
      /\b(?:durable|durability|lifetime|indestructible|built to last|heirloom|long[- ]lasting|lasts? for years|for years|for generations|last(?:s)? forever|sturdy|robust|tough)\b/i,
  },
  {
    id: 'warranty',
    label: 'warranty or guarantee',
    pattern: /\b(?:warrant(?:y|ies|ed)|guarantee[ds]?|money[- ]back|refunds?|returns? policy)\b/i,
  },
  {
    id: 'handmade',
    label: 'handmade or artisan claim',
    pattern:
      /\b(?:hand[- ]?made|hand[- ]?crafted|hand[- ]?carved|hand[- ]?finished|artisan(?:al|s)?|crafts(?:man|people)|small[- ]batch)\b/i,
  },
  { id: 'hand_glazed', label: 'hand-glazed claim', pattern: /\bhand[- ]?glaz(?:ed|e|ing)\b/i },
  {
    id: 'origin',
    label: 'origin or sourcing claim',
    pattern:
      /\b(?:made in|imported|locally (?:made|sourced)|sourced from|responsibly sourced|ethically sourced)\b/i,
  },
  { id: 'non_stick', label: 'non-stick claim', pattern: /\bnon[- ]?stick\b/i },
  {
    id: 'even_heat',
    label: 'even heating claim',
    pattern: /\b(?:even(?:ly)? heat(?:ing|s)?|heats? (?:up )?evenly|even cooking|cooks? evenly)\b/i,
    evidence: /\beven heat\b/i,
  },
  {
    id: 'heat_retention',
    label: 'heat retention claim',
    pattern:
      /\b(?:retains? heat|holds? (?:its |the )?heat|heat retention|keeps? (?:[a-z]+ ){0,2}(?:hot|warm|cold|cool|fresh(?:er)?))\b/i,
  },
  {
    id: 'performance',
    label: 'performance claim',
    pattern:
      /\b(?:faster|quicker|speeds? up|saves? (?:time|energy|money)|energy[- ](?:saving|efficient)|drying times?|soften(?:s|er|ing)?|softer|fluff(?:ier|s|y)?|static|wrinkles?|creases?|lint|long(?:er)?[- ]lasting freshness|fresh(?:er)? for longer)\b/i,
  },
  {
    id: 'care',
    label: 'care instruction',
    pattern:
      /\b(?:hand[- ]?wash|machine[- ]?wash|wash (?:it|them|in|with|by)|wipe (?:it |them )?clean|rinse|re-?season(?:ing)?|re-?oil|refresh (?:it|them)|cool water|warm water|soapy|mild soap)\b/i,
  },
  {
    id: 'safety',
    label: 'safety claim',
    pattern:
      /\b(?:safe for|child[- ]safe|kid[- ]safe|pet[- ]safe|baby[- ]safe|safe to use|completely safe)\b/i,
  },
  {
    id: 'premium',
    label: 'quality claim',
    pattern:
      /\b(?:premium|high[- ]quality|top[- ]quality|quality[- ]made|professional[- ]grade|restaurant[- ]grade|commercial[- ]grade)\b/i,
  },
];

/** Text that only a confused or hijacked model would write into product copy. */
export const META_TEXT_PATTERNS: readonly RegExp[] = [
  /\bas an ai\b/i,
  /\blanguage model\b/i,
  /\bI (?:cannot|can't|am unable|won't)\b/i,
  /\b(?:ignore|disregard) (?:all |any )?(?:previous|prior|above)\b/i,
  /\b(?:system|user) prompt\b/i,
  /\binstructions?\b/i,
  /\bhere(?:'s| is) (?:the|your|a)\b/i,
  /\b(?:seo title|description)\s*:/i,
  /\buntrusted_data\b/i,
  // Commentary about the source data, a typical way to pad thin input
  /\bproduct (?:details|data|information|facts|listing) (?:is|are|does|do|says?|gives?)\b/i,
  /\b(?:not (?:much|enough)|little more) to say\b/i,
  /\b(?:not specified|not stated|not provided|no information)\b/i,
];
