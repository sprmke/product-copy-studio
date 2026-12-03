#!/usr/bin/env bash
# PreToolUse (Bash): stop destructive or history-rewriting commands.
set -euo pipefail
cmd=$(jq -r '.tool_input.command // empty')

deny() {
  jq -n --arg r "$1" '{hookSpecificOutput: {hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: $r}}'
  exit 0
}
ask() {
  jq -n --arg r "$1" '{hookSpecificOutput: {hookEventName: "PreToolUse", permissionDecision: "ask", permissionDecisionReason: $r}}'
  exit 0
}

case "$cmd" in
  *"push --force"* | *"push -f"*) deny "Force push rewrites shared history. Push a new commit instead." ;;
  *"rm -rf /"* | *"rm -rf ~"* | *'rm -rf $HOME'*) deny "Recursive delete outside the project is blocked." ;;
  *"git reset --hard"* | *"git clean -f"*) ask "This discards uncommitted work. Confirm it is intended." ;;
esac
echo '{}'
