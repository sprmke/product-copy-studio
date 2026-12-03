---
description: Change a generation or audit prompt safely
argument-hint: <what should change and why>
---

Prompt change requested: $ARGUMENTS

1. Write the failing case first: add a line to `tests/evals/redteam.jsonl` (or a unit test in `src/ai/prompts/prompts.test.ts`) that shows the problem.
2. Edit the prompt in `src/ai/prompts/`. Keep the system prompt free of product data so it stays a cacheable prefix.
3. Bump the prompt's `definePrompt` version to today's date (`YYYY-MM-DD.n`).
4. Run `bun run test`. If an API key is set, run `bun run eval:live -- --runs 3` (ask first: it costs money) and compare acceptance per product with the last report in `.cache/evals/`.
5. Note the change and its eval result in `docs/decisions.md`.
6. Ask the `copy-safety-reviewer` subagent to review the diff.
