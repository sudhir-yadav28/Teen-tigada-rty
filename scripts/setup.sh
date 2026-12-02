#!/usr/bin/env bash
# Run ONCE per machine, from the repo root, after cloning:   bash scripts/setup.sh <person>
# <person> is a name from scripts/team.conf (avi | vinamra | sudhir). On Windows use Git Bash.
# It puts you on your branch, stores your role in local git config, and installs the commit/push guards.
set -eu
. "$(dirname "$0")/lib.sh"

person="$(lower "${1:-}")"
if [ -z "$person" ]; then echo "Usage: bash scripts/setup.sh <person>   (people: $(team_people))"; exit 1; fi
entry="$(team_lookup "$person")"
if [ -z "$entry" ]; then echo "Unknown person '$person'. Known: $(team_people). Edit scripts/team.conf on main first."; exit 1; fi
role="${entry%% *}"; branch="${entry##* }"

git remote get-url origin >/dev/null 2>&1 || { echo "No 'origin' remote. Clone the GitHub repo first (git clone <url>)."; exit 1; }
git fetch origin
git rev-parse --verify -q origin/main >/dev/null || { echo "origin/main does not exist yet. The repo owner must push the kit to main first."; exit 1; }
[ -z "$(git status --porcelain --untracked-files=no)" ] || { echo "Uncommitted changes to tracked files. Commit or stash them, then re-run."; exit 1; }

# Land on the right branch without ever throwing away local work.
if [ "$branch" = "$MAIN" ]; then
  git checkout "$MAIN"
  git rebase origin/main
else
  if git rev-parse --verify -q "origin/$branch" >/dev/null; then base="origin/$branch"; else base="origin/main"; fi
  if git rev-parse --verify -q "refs/heads/$branch" >/dev/null; then
    ahead=$(git rev-list --count "$base..$branch" | tr -d ' ')
    if [ "$ahead" -gt 0 ]; then
      echo "Local branch $branch has $ahead commit(s) not on $base. Keeping it as is."
      git checkout "$branch"
    else
      git checkout --no-track -B "$branch" "$base"
    fi
  else
    git checkout --no-track -b "$branch" "$base"
  fi
fi

git config reshoot.person "$person"
git config reshoot.role "$role"
git config reshoot.branch "$branch"
git config pull.rebase true
git config rebase.autoStash false
git config push.default simple
git config core.autocrlf >/dev/null 2>&1 || true   # left alone: .gitattributes forces LF where it matters
[ -n "$(git config user.name || true)" ] && [ -n "$(git config user.email || true)" ] \
  || echo "WARN: git user.name / user.email not set. Run: git config --global user.name \"Your Name\"  and  user.email."

hooks="$(git rev-parse --git-path hooks)"
mkdir -p "$hooks"
cat > "$hooks/pre-commit" <<'EOF'
#!/usr/bin/env bash
# reshoot guard: you may only commit paths your role owns.
bash "$(git rev-parse --show-toplevel)/scripts/check_ownership.sh" --staged
EOF
cat > "$hooks/pre-push" <<'EOF'
#!/usr/bin/env bash
# reshoot guard: you may only push your own branch, and only paths your role owns.
root="$(git rev-parse --show-toplevel)"
bash "$root/scripts/check_push_refs.sh" || exit 1
bash "$root/scripts/check_ownership.sh"
EOF
chmod +x "$hooks/pre-commit" "$hooks/pre-push" scripts/*.sh 2>/dev/null || true

echo "Ready: person=$person role=$role branch=$branch"
echo "Next:  bash scripts/bootstrap.sh     (python venv + packages)   then   bash scripts/smoke_test.sh"
if [ "$branch" = "$MAIN" ]; then
  echo "You commit straight to main. Sync with: bash scripts/sync.sh. You also merge the others' pull requests (docs/RUNBOOK.md)."
else
  echo "You work on $branch. Sync with: bash scripts/sync.sh. At each merge window: bash scripts/open_pr.sh"
fi
