#!/usr/bin/env bash
# PreToolUse (Read | Bash): never let an agent read .env files. .env.example is fine.
set -euo pipefail
input=$(cat)
target=$(printf '%s' "$input" | jq -r '.tool_input.file_path // .tool_input.command // empty')

if printf '%s' "$target" | grep -Eq '(^|[/[:space:]"'"'"'])\.env(\.[A-Za-z0-9_-]+)?([[:space:]"'"'"']|$)' \
  && ! printf '%s' "$target" | grep -Eq '\.env\.example'; then
  jq -n '{hookSpecificOutput: {hookEventName: "PreToolUse", permissionDecision: "deny",
    permissionDecisionReason: "Blocked: .env files hold secrets. Use .env.example to see which variables exist."}}'
  exit 0
fi
echo '{}'
