#!/usr/bin/env bash
# Usage: bash scripts/check_ownership.sh [--staged]
#   (default)  checks the commits you are about to push:  origin/main...HEAD
#   --staged   checks what you are about to commit (pre-commit hook)
# Your role comes from `git config reshoot.role` (set by scripts/setup.sh). RESHOOT_ROLE=human overrides for one command.
# Fails if a change (1) touches a path you do not own, (2) adds junk (.env, .DS_Store, __pycache__, .venv),
# (3) adds a file over 50 MB, or (4) adds something that looks like a secret.
set -eu
. "$(dirname "$0")/lib.sh"

mode=push; [ "${1:-}" = "--staged" ] && mode=staged
role="$(cur_role)"
[ -n "$role" ] || { echo "No role set. Run: bash scripts/setup.sh <person>   (people: $(team_people))"; exit 1; }
case "$role" in engine|evidence|experience|human) ;; *) echo "Unknown role '$role'."; exit 1 ;; esac
ROLE_UP="$(upper "$role")"
load_owners

BASE="${BASE:-origin/main}"
if ! git rev-parse --verify -q "$BASE" >/dev/null 2>&1; then BASE="$EMPTY_TREE"; fi
if [ "$mode" = staged ]; then
  changed=$(git -c core.quotepath=false diff --cached --name-only --no-renames)
  ref=""
  diffcmd() { git diff --cached -U0; }
else
  ref="HEAD"
  if [ "$BASE" = "$EMPTY_TREE" ]; then RANGE="$BASE HEAD"; else RANGE="$BASE...HEAD"; fi
  # shellcheck disable=SC2086  # RANGE is two plain words on purpose
  changed=$(git -c core.quotepath=false diff --name-only --no-renames $RANGE)
  diffcmd() { git diff -U0 $RANGE; }
fi

bad=0
while IFS= read -r f; do
  [ -n "$f" ] || continue
  case "$f" in
    .env|*/.env|.DS_Store|*/.DS_Store|*/__pycache__/*|__pycache__/*|*.pyc|.venv/*|Thumbs.db|*/Thumbs.db)
      echo "JUNK: $f  (never commit this; it is in .gitignore)"; bad=1; continue ;;
  esac
  owner="$(owner_of "$f" || true)"
  if [ -z "$owner" ]; then
    echo "UNLISTED PATH ($role): $f  (ask the human to add it to OWNERS on main)"; bad=1
  elif [ "$owner" != "SHARED" ] && [ "$owner" != "$ROLE_UP" ] && [ "$role" != "human" ]; then
    echo "NOT YOURS ($role): $f  (owner: $owner)"; bad=1
  fi
  if git cat-file -e "$ref:$f" 2>/dev/null; then
    size=$(git cat-file -s "$ref:$f")
    if [ "$size" -gt 52428800 ]; then echo "TOO BIG: $f is over 50 MB (GitHub rejects 100 MB; keep media small)"; bad=1; fi
  fi
done <<EOF
$changed
EOF

# Secret guard: a tracked .env, a KEY=value line, or a well-known key shape in added lines.
if git ls-files --error-unmatch .env >/dev/null 2>&1; then echo "SECRET: .env is tracked. Run: git rm --cached .env"; bad=1; fi
if diffcmd | grep -E '^\+' | grep -Ev '^\+\+\+' \
   | grep -Eq '^\+[A-Z][A-Z0-9_]*(KEY|SECRET|TOKEN|PASSWORD)[A-Z0-9_]*=[^[:space:]]+|(^|[^A-Za-z0-9])sk-[A-Za-z0-9_-]{20,}|AKIA[0-9A-Z]{16}'; then
  echo "SECRET: an added line looks like a key or token. Remove it from the commit and from history before pushing."; bad=1
fi

if [ "$role" = human ]; then
  b="$(git rev-parse --abbrev-ref HEAD 2>/dev/null || true)"
  if [ "$b" != "$MAIN" ]; then
    echo "NOT ALLOWED: role=human on branch '$b'. HUMAN paths are edited on main only (by the repo owner), or two people will conflict."; bad=1
  fi
fi

if [ "$bad" -eq 0 ]; then
  echo "ownership OK ($role, $mode)"
else
  echo "Blocked. Put the change with its owner: append a request to docs/requests/from_${role}.md and tell your human."
  exit 1
fi
