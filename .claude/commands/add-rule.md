---
description: Add a validation rule, red first
argument-hint: <what the rule should catch>
---

New rule: $ARGUMENTS

Follow the `validation-rules` skill. In short:

1. Add red-team cases to `tests/evals/redteam.jsonl`: at least one draft the rule must reject and one honest draft it must accept. Run `bunx vitest run tests/evals` and see the reject case fail.
2. Add the pattern to `src/domain/lexicon.ts` (data) or a rule to `src/validation/rules/` (logic), and register a new rule in `RULES` in `src/validation/validate.ts`.
3. Add unit tests in `src/validation/validate.test.ts`.
4. Run `/check`. Update the rule table in `README.md`.
