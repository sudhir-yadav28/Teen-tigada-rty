#!/usr/bin/env bash
# Usage: bash scripts/lint_scripts.sh
# Keeps every shell script runnable on macOS (bash 3.2) and Git Bash, and every python script compilable.
# Real bash 3.2 is not available on every machine, so this bans the constructs that break on it.
cd "$(dirname "$0")/.." || exit 1
fail=0
BANNED='mapfile|readarray|declare +-[a-zA-Z]*[Ain]|local +-[a-zA-Z]*[Ain]|\$\{[A-Za-z_]+(,,|\^\^|@[UuLlQ])|sed +-i|readlink +-f|date +-d|echo +-e|grep +-[a-zA-Z]*P|xargs +-r|&>>|\|&|coproc|;;&|\$EPOCHSECONDS|\$BASHPID|wait +-n|printf +-v'
for f in scripts/*.sh; do
  case "$f" in scripts/lint_scripts.sh) continue ;; esac
  bash -n "$f" 2>/dev/null || { echo "  FAIL  syntax error: $f"; fail=1; }
  hits=$(grep -nE "$BANNED" "$f" | grep -vE '^[0-9]+:[[:space:]]*#' || true)
  if [ -n "$hits" ]; then echo "  FAIL  not bash-3.2 safe in $f:"; echo "$hits" | sed 's/^/          /'; fail=1; fi
  if head -1 "$f" | grep -q $'\r'; then echo "  FAIL  CRLF line endings in $f"; fail=1; fi
done
PY=""; for c in python python3; do if command -v "$c" >/dev/null 2>&1 && "$c" -c "import sys" >/dev/null 2>&1; then PY="$c"; break; fi; done
if [ -n "$PY" ]; then
  for f in scripts/*.py; do
    "$PY" -m py_compile "$f" 2>/dev/null || { echo "  FAIL  python syntax error: $f"; fail=1; }
  done
fi
if [ "$fail" -eq 0 ]; then echo "  ok    scripts are portable (bash -n, banned constructs, CRLF, py_compile)"; else exit 1; fi
