#!/usr/bin/env bash
# PostToolUse (Edit | Write): after a prompt edit, remind the agent of the prompt contract.
file=$(jq -r '.tool_input.file_path // empty')
case "$file" in
  */src/ai/prompts/*.ts)
    case "$file" in *.test.ts) echo '{}'; exit 0 ;; esac
    jq -n '{hookSpecificOutput: {hookEventName: "PostToolUse", additionalContext:
      "You edited a prompt. Bump its definePrompt version (YYYY-MM-DD.n), run bun run test (offline evals) and, if a key is available, bun run eval:live. Add a red-team case for any failure you fixed."}}'
    exit 0 ;;
esac
echo '{}'
