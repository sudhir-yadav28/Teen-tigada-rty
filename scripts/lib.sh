#!/usr/bin/env bash
# Shared helpers. SOURCE this file, do not run it:   . "$(dirname "$0")/lib.sh"
# Portable to macOS (bash 3.2) and Git Bash: NO associative arrays, mapfile/readarray, ${v,,}, declare -n,
# sed -i, readlink -f, date -d, echo -e, grep -P, xargs -r, or empty-array expansion under set -u.
# scripts/lint_scripts.sh enforces this list.

RESHOOT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$RESHOOT_ROOT" || exit 1
EMPTY_TREE=4b825dc642cb6eb9a060e54bf8d69288fbee4904   # git's well-known empty tree

lower() { printf '%s' "$1" | tr 'A-Z' 'a-z'; }
upper() { printf '%s' "$1" | tr 'a-z' 'A-Z'; }

# Prints the first python >= 3.10 that really runs (repo venv first). Windows Store stubs and the macOS
# system python 3.9 are skipped because they fail the version probe.
find_python() {
  local c
  if [ -n "${RESHOOT_PY:-}" ] && "$RESHOOT_PY" -c "import sys" >/dev/null 2>&1; then echo "$RESHOOT_PY"; return 0; fi
  for c in "$RESHOOT_ROOT/.venv/bin/python" "$RESHOOT_ROOT/.venv/Scripts/python.exe" \
           python3.13 python3.12 python3.11 python3.10 python3 python; do
    if command -v "$c" >/dev/null 2>&1 \
       && "$c" -c "import sys; sys.exit(0 if sys.version_info >= (3, 10) else 1)" >/dev/null 2>&1; then
      echo "$c"; return 0
    fi
  done
  return 1
}

# ---- team map (scripts/team.conf: person role branch) ----
team_lines() { grep -v -E '^[[:space:]]*(#|$)' "$RESHOOT_ROOT/scripts/team.conf"; }
team_lookup() {   # $1 = person -> prints "role branch" (nothing if unknown)
  local want p r b rest
  want="$(lower "$1")"
  [ "$want" != sudheer ] || want=sudhir   # old spelling still works
  team_lines | while read -r p r b rest; do
    if [ "$p" = "$want" ]; then echo "$r $b"; fi
  done
}
team_people() { team_lines | while read -r p r b rest; do printf '%s ' "$p"; done; }
team_branches() { team_lines | while read -r p r b rest; do echo "$b"; done; }

# ---- who am I (set once by setup.sh in local git config; RESHOOT_ROLE overrides for one command) ----
cur_role()   { local r="${RESHOOT_ROLE:-}"; [ -n "$r" ] || r="$(git config --get reshoot.role 2>/dev/null || true)"; lower "$r"; }
cur_branch() { git config --get reshoot.branch 2>/dev/null || true; }
cur_person() { git config --get reshoot.person 2>/dev/null || true; }

# ---- ownership ----
# OWNERS is read from origin/main when it exists, so nobody can widen their own rights by editing OWNERS locally.
owners_text() {
  if git rev-parse --verify -q origin/main >/dev/null 2>&1 && git cat-file -e origin/main:OWNERS 2>/dev/null; then
    git show origin/main:OWNERS
  else
    cat OWNERS
  fi
}
OWNERS_CACHE=""
load_owners() { OWNERS_CACHE="$(owners_text)"; }
owner_of() {   # $1 = repo path -> prints owner token of the first matching prefix; returns 1 if none
  local f="$1" owner prefix rest
  while read -r owner prefix rest; do
    case "$owner" in ''|'#'*) continue ;; esac
    [ -n "$prefix" ] || continue
    case "$f" in "$prefix"*) echo "$owner"; return 0 ;; esac
  done <<EOF
$OWNERS_CACHE
EOF
  return 1
}

# The main-line branch name of this repo's remote (always main here).
MAIN=main
