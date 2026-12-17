#!/usr/bin/env bash
# Executa um workflow do Squad IA com um único comando.
# Uso: ./rodar.sh <workflow> ["briefing opcional"]
set -euo pipefail
cd "$(dirname "$0")"

if [ $# -lt 1 ]; then
  echo "Uso: ./rodar.sh <workflow> [\"briefing\"]"
  echo "Workflows disponíveis:"
  for f in workflows/*.md; do echo "  - $(basename "$f" .md)"; done
  exit 1
fi

if [ ! -f "workflows/$1.md" ]; then
  echo "Workflow \"$1\" não encontrado em workflows/."
  exit 1
fi

claude -p "/rodar-workflow $*" \
  --permission-mode acceptEdits \
  --allowedTools "Read" "Write" "Edit" "Glob" "Grep" "Task" "Agent" "Bash(mkdir:*)" "Bash(date:*)" "Bash(ls:*)"
