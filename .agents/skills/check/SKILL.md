---
name: check
description: Run every quality gate and report the result of each. Use before saying a change is done.
---

# Check

Run, in order, and stop at the first failure to diagnose it:

1. `bun run check` (type-check, lint, format, AI gateway guard, unit + integration + eval tests with coverage, build)
2. `bun run test:e2e` if anything under `web/` or `src/server/` changed
3. `bun run generate` and confirm `output/results.json` lists every product with a status

Report a table of gate | result (pass / fail / not run) with the exact failing output for any failure. Do not claim a gate you did not run.
