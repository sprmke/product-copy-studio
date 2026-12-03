#!/usr/bin/env bash
# PostToolUse (Edit | Write): format the edited file with the repo's Prettier. Never blocks.
file=$(jq -r '.tool_input.file_path // empty')
case "$file" in
  *.ts | *.tsx | *.js | *.json | *.md | *.mdc | *.css | *.html)
    [ -f "$file" ] && bunx prettier --write "$file" >/dev/null 2>&1 || true ;;
esac
echo '{}'
