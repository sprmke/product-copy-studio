# CLAUDE.md

@AGENTS.md

## Claude Code specifics

- **Hooks** (`.claude/settings.json`, scripts in `.claude/hooks/`):
  - `guard-secrets.sh` blocks reading `.env*` files, by Read or by shell.
  - `guard-shell.sh` blocks force pushes and recursive deletes outside the project.
  - `format-edited-file.sh` runs Prettier on each edited file.
  - `remind-prompt-version.sh` reminds you to bump the prompt version and run the evals after editing `src/ai/prompts/`.
- **Subagents** (`.claude/agents/`): `verifier` (re-runs the gates and checks claims against evidence), `copy-safety-reviewer` (reviews prompt, lexicon and rule changes for grounding and injection gaps).
- **Commands** (`.claude/commands/`): `/check` runs the full gate, `/prompt-change` walks through a safe prompt edit, `/add-rule` adds a validation rule red first.
- **Skill** (`.claude/skills/validation-rules/`): how the rules, lexicon, eval and docs fit together.
- **MCP** (`.mcp.json`): `context7` for current library docs; `playwright` for exploring the UI. Playwright MCP is for exploration only; the regression suite is `bun run test:e2e`.

## Working style

- Think before coding; prefer the smallest change that fully solves the task.
- When you report, lead with the outcome, then the gates you ran and their results, then what you did not do.
- Questions for the client go in `docs/decisions.md` with the assumption you took, not as a blocker.
