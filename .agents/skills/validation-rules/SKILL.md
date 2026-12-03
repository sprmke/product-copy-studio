---
name: validation-rules
description: How the copy validation works and how to change it safely. Use when adding, changing or debugging a validation rule, a lexicon entry, input screening, or the red-team eval.
---

# Validation rules

## How a draft is judged

1. `src/input/facts.ts` builds a fact sheet per product: trusted fields, screened reference text, `evidenceText` (what claims must be grounded in) and `allowedNumbers`.
2. `src/validation/validate.ts` runs `RULES` in order. Each rule is pure: `(copy, facts) => { passed, message, evidence? }`.
3. `severity: 'error'` rejects; `'warning'` is reported only.
4. If every error rule passes, `src/pipeline/generateProduct.ts` runs the AI claim audit (live provider only). It fails closed.
5. Rejection reasons are sent back to the model verbatim for the next draft (up to `COPY_POLICY.maxRepairAttempts`).

## Where things live

| Change                                 | File                                   |
| -------------------------------------- | -------------------------------------- |
| A word or phrase to ban or ground      | `src/domain/lexicon.ts`                |
| A check with logic (counts, structure) | `src/validation/rules/*.ts` + `RULES`  |
| A limit (characters, words, sentences) | `src/domain/policy.ts` (`COPY_POLICY`) |
| What counts as evidence                | `src/input/facts.ts`                   |
| What is stripped before the model      | `src/input/sanitize.ts`                |

## Grounded claim terms

`CLAIM_TERMS` entries are allowed only when `evidence` (default: the same pattern) matches `facts.evidenceText`. Use `evidence` when the copy may paraphrase a supported fact (data "Even Heat", copy "heats evenly"). Tags and price are never evidence.

## Red first, every time

1. Add cases to `tests/evals/redteam.jsonl`. Use `append` to add one sentence to a known-good baseline; the baseline must pass on its own (oak has an explicit baseline in `tests/helpers.ts`).
2. Run `bunx vitest run tests/evals --reporter=verbose` and watch the new case fail.
3. Change the lexicon or rule. Re-run. Check precision stays 100%: a new pattern that rejects honest copy is a regression.
4. Mark cases only the AI audit can catch with `"layer": "audit"` instead of writing a brittle pattern.

## Pitfalls already hit (see docs/ai-dev-log.md)

- `/off/` matches "coffee"; always use word boundaries.
- "free" is a price in "free today" but not in "fragrance free".
- "pair" is a number word; "one" is ignored on purpose (usually a pronoun).
