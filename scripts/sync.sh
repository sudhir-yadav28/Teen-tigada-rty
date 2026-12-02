#!/usr/bin/env bash
# Usage: bash scripts/sync.sh      -- run about every 20 minutes and at every checkpoint.
# Commit your work first (a dirty tracked tree blocks the rebase). Then it:
#   1. fetches and rebases your branch onto origin/main (you receive everyone's merged work)
#   2. checks ownership, 3. runs YOUR role's tests only (pytest exit 5 = no tests yet = fine)
#   4. pushes: branch roles push their own branch (never main); the main person pushes main.
set -eu
. "$(dirname "$0")/lib.sh"

role="$(cur_role)"; branch="$(cur_branch)"
[ -n "$role" ] && [ -n "$branch" ] || { echo "Not set up. Run: bash scripts/setup.sh <person>"; exit 1; }
[ "$role" != human ] || { echo "sync.sh is for the three build roles. Unset RESHOOT_ROLE."; exit 1; }
PY="$(find_python)" || { echo "No python 3.10+ found. Run: bash scripts/bootstrap.sh"; exit 1; }
[ -z "$(git status --porcelain --untracked-files=no)" ] || { echo "Uncommitted changes to tracked files. Commit them, then sync."; exit 1; }

git fetch origin
cur="$(git rev-parse --abbrev-ref HEAD)"
[ "$cur" = "$branch" ] || { echo "You are on '$cur' but your branch is '$branch'. Run: git checkout $branch"; exit 1; }

if [ "$branch" = "$MAIN" ] && git rev-parse --verify -q origin/main >/dev/null    && [ "$(git rev-list --merges --count origin/main..HEAD | tr -d ' ')" -gt 0 ]; then
  echo "Your local main has a merge commit that is not pushed. A rebase would flatten it and copy"
  echo "your teammates' commits under new ids. Push it as it is (merge fallback in docs/RUNBOOK.md):"
  echo "    RESHOOT_ROLE=human git push origin main"
  echo "or throw it away:  git reset --hard origin/main"
  exit 1
fi

if git rev-parse --verify -q origin/main >/dev/null; then
  if ! git rebase origin/main; then
    git rebase --abort || true
    echo "Rebase hit a conflict. This should never happen when everyone edits only owned paths."
    echo "Do NOT force anything. Tell your human; likely cause: someone edited a path they do not own, or squash-merged a PR."
    exit 1
  fi
fi

bash scripts/check_ownership.sh

testdir="tests/$role"
if [ -d "$testdir" ]; then
  set +e; "$PY" -m pytest -q "$testdir"; rc=$?; set -e
  if [ "$rc" -eq 5 ]; then echo "No tests collected in $testdir yet. Fine at the start; add tests soon."
  elif [ "$rc" -ne 0 ]; then echo "Tests failing in $testdir (pytest exit $rc): fix before syncing."; exit 1; fi
fi

if [ "$branch" = "$MAIN" ]; then
  if ! git push origin "$MAIN"; then
    # A pull request was merged on GitHub between our fetch and push. Take it in and try once more.
    git fetch origin
    git rebase origin/main || { git rebase --abort || true; echo "Rebase conflict on main. Tell your human."; exit 1; }
    bash scripts/check_ownership.sh
    git push origin "$MAIN"
  fi
  echo "synced: main pushed."
else
  git push origin "$branch" --force-with-lease
  echo "synced: $branch pushed (main is untouched)."
  echo "At a merge window run: bash scripts/open_pr.sh"
fi
