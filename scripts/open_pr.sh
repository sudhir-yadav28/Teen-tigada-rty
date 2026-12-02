#!/usr/bin/env bash
# Usage: bash scripts/open_pr.sh ["PR title"]      (branch roles only)
# Runs sync.sh (rebase, ownership, your tests, push), rehearses the merge, then opens a pull request into main.
# Needs the GitHub CLI (`brew install gh`, `gh auth login`). Without it, prints the link to click instead.
# The repo owner merges with "Create a merge commit" (never squash, never rebase-merge, never delete the branch).
set -eu
. "$(dirname "$0")/lib.sh"

role="$(cur_role)"; branch="$(cur_branch)"; person="$(cur_person)"
[ -n "$role" ] && [ -n "$branch" ] || { echo "Not set up. Run: bash scripts/setup.sh <person>"; exit 1; }
[ "$branch" != "$MAIN" ] || { echo "You work on main directly, so there is no pull request for you. Use: bash scripts/sync.sh"; exit 1; }

bash scripts/sync.sh
bash scripts/integration_check.sh --rehearse-only "$branch" || { echo "Merge rehearsal failed. Fix before opening the PR."; exit 1; }

title="${1:-$role: checkpoint $(date '+%H:%M')}"
n=$(git rev-list --count origin/main..HEAD | tr -d ' ')
body="$(mktemp "${TMPDIR:-/tmp}/reshoot_pr.XXXXXX")"
{
  echo "## $title"
  echo
  echo "- Person: $person  Role: $role  Branch: \`$branch\`  Commits ahead of main: $n"
  echo "- Ownership check: passed. Role tests: passed (or none yet). Merge rehearsal into current main: clean."
  echo
  echo "### Commits"
  git log --no-merges --format='- %h %s' origin/main..HEAD | head -40
  echo
  echo "### Merge instructions (repo owner)"
  echo "- Click **Create a merge commit**. Never squash, never rebase-merge, do not delete the branch."
  echo "- Then on main: \`bash scripts/sync.sh\` and \`bash scripts/integration_check.sh\`."
  echo
  if [ -f .github/pull_request_template.md ]; then cat .github/pull_request_template.md; fi
} > "$body"

made=0
if command -v gh >/dev/null 2>&1 && gh auth status >/dev/null 2>&1; then
  existing="$(gh pr list --head "$branch" --base main --state open --json url --jq '.[0].url' 2>/dev/null || true)"
  if [ -n "$existing" ]; then
    echo "A PR is already open and the push above updated it: $existing"; made=1
  elif gh pr create --base main --head "$branch" --title "$title" --body-file "$body"; then
    made=1
  else
    echo "gh could not create the PR (see the message above). Use the link below instead."
  fi
fi
if [ "$made" -eq 0 ]; then
  url="$(git remote get-url origin | sed -E 's#^git@github\.com:#https://github.com/#; s#\.git$##')"
  echo "Open this link and paste the text below the line into the PR description:"
  echo "  $url/compare/main...$branch?expand=1"
  echo "(No gh? Install: brew install gh ; gh auth login. Optional.)"
  echo "----------------------------------------"
  cat "$body"
fi
rm -f "$body" 2>/dev/null || true
