#!/usr/bin/env bash
# Integration checks. Nothing here changes your files.
#   bash scripts/integration_check.sh                 check this working tree (missing deliverables are warnings)
#   bash scripts/integration_check.sh --rehearse      merge origin/main + EVERY role branch in a throw-away copy and check the result
#   bash scripts/integration_check.sh --rehearse-only <branch>   same, but only that one branch (used by open_pr.sh)
#   bash scripts/integration_check.sh --final [--fresh-venv]      fresh clone of origin/main, strict: the submission test
# Exit code 0 only if nothing FAILED. Warnings never fail except under --final.
set -u
. "$(dirname "$0")/lib.sh"
FAILS=0; WARNS=0
ok()   { echo "  ok    $1"; }
warn() { echo "  WARN  $1"; WARNS=$((WARNS + 1)); }
bad()  { echo "  FAIL  $1"; FAILS=$((FAILS + 1)); }
GIT_ID="-c user.name=reshoot -c user.email=reshoot@localhost"

role_of_branch() {   # $1 = branch -> role from team.conf
  team_lines | while read -r p r b rest; do if [ "$b" = "$1" ]; then echo "$r"; fi; done
}

# ---------------- checks on the tree this script lives in ----------------
run_here() {   # flags: --strict --quick
  local strict=0 quick=0 a
  for a in "$@"; do case "$a" in --strict) strict=1 ;; --quick) quick=1 ;; esac; done
  local PY; PY="$(find_python)" || { bad "no python 3.10+ (bash scripts/bootstrap.sh)"; return; }
  load_owners

  echo "ownership coverage"
  local f owner unl=0
  while IFS= read -r f; do
    [ -n "$f" ] || continue
    owner="$(owner_of "$f" || true)"
    [ -n "$owner" ] || { bad "tracked file with no owner in OWNERS: $f"; unl=1; }
  done <<EOF
$(git -c core.quotepath=false ls-files)
EOF
  [ "$unl" -eq 0 ] && ok "every tracked file has an owner"

  echo "data contracts"
  local d n=0
  while IFS= read -r d; do
    [ -n "$d" ] || continue
    if "$PY" scripts/validate_run.py "$(dirname "$d")" >/dev/null 2>&1; then n=$((n + 1)); else bad "run invalid: $(dirname "$d")  (python scripts/validate_run.py $(dirname "$d"))"; fi
  done <<EOF
$(find runs fixtures -name run.json 2>/dev/null | sort)
EOF
  ok "$n run folder(s) valid"
  n=0
  while IFS= read -r d; do
    [ -n "$d" ] || continue
    if "$PY" scripts/validate_proof.py "$(dirname "$d")" >/dev/null 2>&1; then n=$((n + 1)); else bad "proof invalid: $(dirname "$d")  (python scripts/validate_proof.py $(dirname "$d"))"; fi
  done <<EOF
$(find runs fixtures -name proof.json 2>/dev/null | sort)
EOF
  ok "$n proof folder(s) valid"

  echo "leaks"
  local leak
  leak=$(grep -rIlE 'FIXTURE-[A-Za-z0-9]+' README.md DESCRIPTION.md transcript.txt video 2>/dev/null || true)
  [ -z "$leak" ] && ok "no fixture ids in README, DESCRIPTION, transcript, video" || bad "fixture data leaked into: $leak"
  if git grep -nE 'sk-[A-Za-z0-9_-]{20,}|AKIA[0-9A-Z]{16}|^[A-Z_]*(API_KEY|FAL_KEY|SECRET|TOKEN|PASSWORD)=[^[:space:]]+' \
       -- . ':(exclude)scripts' ':(exclude)docs' ':(exclude)agents' ':(exclude)CLAUDE.md' ':(exclude)reshoot_plan_v7_final.md' >/dev/null 2>&1; then
    bad "something that looks like a key is committed (git grep for sk-... / AKIA... / *_KEY=value)"
  else ok "no key-shaped strings in tracked files"; fi

  echo "scripts"
  bash scripts/lint_scripts.sh || FAILS=$((FAILS + 1))

  if [ "$quick" -eq 1 ]; then return; fi

  echo "deliverables"
  local path role missing=0
  while read -r path role rest; do
    case "$path" in ''|'#'*) continue ;; esac
    case "$path" in
      */) if [ -d "$path" ] && [ -n "$(ls -A "$path" 2>/dev/null | grep -v '^\.gitkeep$' || true)" ]; then :; else missing=1; [ "$strict" -eq 1 ] && bad "missing ($role): $path" || warn "not there yet ($role): $path"; fi ;;
      *)  if compgen -G "$path" >/dev/null; then :; else missing=1; [ "$strict" -eq 1 ] && bad "missing ($role): $path" || warn "not there yet ($role): $path"; fi ;;
    esac
  done < scripts/deliverables.txt
  [ "$missing" -eq 0 ] && ok "all deliverables present"
  local sz
  sz=$(wc -c < run.py 2>/dev/null | tr -d ' ' || echo 0)
  if [ "${sz:-0}" -lt 200 ]; then [ "$strict" -eq 1 ] && bad "run.py is still the placeholder" || warn "run.py is still the placeholder"; fi
  sz=$(wc -c < README.md 2>/dev/null | tr -d ' ' || echo 0)
  if [ "${sz:-0}" -lt 1500 ]; then [ "$strict" -eq 1 ] && bad "README.md is still the placeholder" || warn "README.md is still short or a placeholder"; fi
  if [ -f dashboard/x.html ]; then [ "$strict" -eq 1 ] && bad "dashboard/x.html placeholder still there" || warn "dashboard/x.html placeholder still there"; fi

  echo "hackathon brief rules (RTY-BRIEF.md)"
  if [ -f RTY-BRIEF.md ] && [ -f START.md ]; then ok "RTY-BRIEF.md and START.md exist"; else [ "$strict" -eq 1 ] && bad "RTY-BRIEF.md or START.md missing from the repo root" || warn "RTY-BRIEF.md or START.md missing"; fi
  if grep -q "roadtoycmu" README.md 2>/dev/null; then ok "README contains roadtoycmu"; else [ "$strict" -eq 1 ] && bad "README.md must contain the word roadtoycmu" || warn "README.md does not contain roadtoycmu yet"; fi
  if head -25 README.md 2>/dev/null | grep -q "https\?://"; then ok "README has a link near the top (live link / video)"; else [ "$strict" -eq 1 ] && bad "README top must hold the live link and the demo video link" || warn "README has no live link / video link at the top yet"; fi
  local first
  first="$(git rev-list --max-parents=0 HEAD 2>/dev/null | tail -1)"
  if [ -n "$first" ]; then
    if git log -1 --format=%s "$first" | grep -q "^rty: start"; then ok "first commit is the start commit"; else bad "first commit of the repo is not the 'rty: start' commit (brief: disqualified)"; fi
    if git show --name-only --format= "$first" | grep -q "^RTY-BRIEF.md$"; then ok "start commit contains RTY-BRIEF.md"; else bad "start commit does not contain RTY-BRIEF.md"; fi
  fi

  echo "tests (each role on its own, so a red folder names its owner)"
  local t rc
  for t in engine evidence experience; do
    [ -d "tests/$t" ] || continue
    "$PY" -m pytest -q "tests/$t" >/dev/null 2>&1; rc=$?
    if [ "$rc" -eq 0 ]; then ok "tests/$t pass"
    elif [ "$rc" -eq 5 ]; then [ "$strict" -eq 1 ] && bad "tests/$t has no tests" || warn "tests/$t has no tests yet"
    else bad "tests/$t FAILED  (python -m pytest -q tests/$t)"; fi
  done

  echo "replay (what a judge does)"
  sz=$(wc -c < run.py 2>/dev/null | tr -d ' ' || echo 0)
  if [ "${sz:-0}" -ge 200 ] && [ -f runs/demo/run.json ]; then
    "$PY" run.py replay runs/demo --no-open >/dev/null 2>&1 && ok "python run.py replay runs/demo --no-open" || bad "replay failed: python run.py replay runs/demo --no-open"
  else
    [ "$strict" -eq 1 ] && bad "cannot replay: run.py or runs/demo missing" || warn "replay skipped (engine or runs/demo not merged yet)"
  fi
  if [ -f dashboard/index.html ]; then
    local runs_to_check="fixtures/fixture_run" r
    [ -f runs/demo/run.json ] && runs_to_check="runs/demo fixtures/fixture_run"
    for r in $runs_to_check; do
      "$PY" scripts/dashboard_check.py . "$r"; rc=$?
      if [ "$rc" -eq 0 ]; then ok "dashboard renders $r offline"
      elif [ "$rc" -eq 3 ]; then [ "$strict" -eq 1 ] && bad "dashboard check could not run (Playwright/Chromium missing)" || warn "dashboard check skipped (Playwright/Chromium missing)"
      else [ "$strict" -eq 1 ] && bad "dashboard check failed on $r (python scripts/dashboard_check.py . $r)" || warn "dashboard not passing yet on $r (blocks only the final check): python scripts/dashboard_check.py . $r"; fi
    done
  else
    [ "$strict" -eq 1 ] && bad "dashboard/index.html missing" || warn "dashboard not merged yet"
  fi

  echo "nothing lost (every role branch is inside main)"
  local b ahead
  while IFS= read -r b; do
    [ -n "$b" ] && [ "$b" != "$MAIN" ] || continue
    if git rev-parse --verify -q "origin/$b" >/dev/null; then
      if git merge-base --is-ancestor "origin/$b" origin/main 2>/dev/null; then ok "origin/$b is fully in main"
      else
        ahead=$(git rev-list --count "origin/main..origin/$b" | tr -d ' ')
        [ "$strict" -eq 1 ] && bad "origin/$b has $ahead commit(s) NOT in main (open and merge its PR)" || warn "origin/$b has $ahead commit(s) not in main yet"
      fi
    else
      [ "$strict" -eq 1 ] && bad "origin/$b was never pushed" || warn "origin/$b not pushed yet"
    fi
  done <<EOF
$(team_branches)
EOF
}

# ---------------- throw-away merge of role branches into main ----------------
audit_branch() {   # $1 = branch: did it touch only its own role's paths?
  local b="$1" role up f owner bad_here=0
  role="$(role_of_branch "$b")"; up="$(upper "$role")"
  while IFS= read -r f; do
    [ -n "$f" ] || continue
    owner="$(owner_of "$f" || true)"
    if [ "$owner" != "$up" ] && [ "$owner" != "SHARED" ]; then bad "origin/$b touched $f (owner: ${owner:-UNLISTED}, branch role: $up)"; bad_here=1; fi
  done <<EOF
$(git -c core.quotepath=false diff --name-only --no-renames "origin/main...origin/$b")
EOF
  [ "$bad_here" -eq 0 ] && ok "origin/$b changed only $up paths"
}

rehearse() {   # args: branches, then optional "--" flags for run_here
  local tmp tree b conflicts
  git fetch -q origin 2>/dev/null || warn "git fetch failed (offline?): using what is already fetched"
  git rev-parse --verify -q origin/main >/dev/null || { bad "origin/main does not exist"; return; }
  load_owners
  tmp="$(mktemp -d "${TMPDIR:-/tmp}/reshoot_rehearse.XXXXXX")"; tree="$tmp/tree"
  git worktree add --detach -q "$tree" origin/main || { bad "could not create a temporary worktree"; return; }
  echo "merge rehearsal into origin/main ($(git rev-parse --short origin/main))"
  for b in "$@"; do
    case "$b" in --*) break ;; esac
    if ! git rev-parse --verify -q "origin/$b" >/dev/null; then warn "origin/$b is not pushed yet, skipped"; continue; fi
    if git merge-base --is-ancestor "origin/$b" origin/main 2>/dev/null; then ok "origin/$b is already in main"; continue; fi
    audit_branch "$b"
    if ( cd "$tree" && git $GIT_ID merge --no-ff --no-edit -q "origin/$b" >/dev/null 2>&1 ); then
      ok "origin/$b merges cleanly (merge commit)"
    else
      conflicts="$( cd "$tree" && git diff --name-only --diff-filter=U | tr '\n' ' ' )"
      bad "origin/$b CONFLICTS in: ${conflicts:-unknown}  (somebody edited a path they do not own)"
      ( cd "$tree" && git merge --abort >/dev/null 2>&1 ) || true
    fi
  done
  local flags=""; local seen=0
  for b in "$@"; do if [ "$b" = "--" ]; then seen=1; continue; fi; [ "$seen" -eq 1 ] && flags="$flags $b"; done
  echo "checks on the merged result"
  # shellcheck disable=SC2086  # flags is a short list of plain words
  RESHOOT_PY="$(find_python)" bash "$tree/scripts/integration_check.sh" --here $flags || FAILS=$((FAILS + 1))
  git worktree remove --force "$tree" >/dev/null 2>&1 || true
  git worktree prune >/dev/null 2>&1 || true
  rm -rf "$tmp" 2>/dev/null || true
}

summary() {
  echo
  if [ "$FAILS" -eq 0 ]; then echo "INTEGRATION OK ($WARNS warning(s))"; exit 0; fi
  echo "INTEGRATION FAILED: $FAILS problem(s). Fix the FAIL lines above."; exit 1
}

case "${1:-}" in
  --here)
    shift; run_here "$@"; summary ;;
  --rehearse)
    echo "rehearse: merging every role branch"
    # shellcheck disable=SC2046  # branch names never contain spaces
    rehearse $(team_branches | grep -v "^$MAIN\$" | tr '\n' ' ') -- ; summary ;;
  --rehearse-only)
    [ -n "${2:-}" ] || { echo "Usage: --rehearse-only <branch>"; exit 2; }
    rehearse "$2" -- --quick; summary ;;
  --final)
    shift
    git fetch -q origin || { echo "fetch failed: need network for --final"; exit 1; }
    url="$(git remote get-url origin)"
    tmp="$(mktemp -d "${TMPDIR:-/tmp}/reshoot_final.XXXXXX")"
    echo "fresh clone of origin ($(git rev-parse --short origin/main))"
    git clone -q "$url" "$tmp/fresh" || { echo "clone failed"; exit 1; }
    if [ "$(git -C "$tmp/fresh" rev-parse HEAD)" != "$(git rev-parse origin/main)" ]; then bad "local origin/main is not the remote main (fetch again)"; fi
    pyx="$(find_python)" || { bad "no python"; summary; }
    case "${1:-}" in
      --fresh-venv)
        "$pyx" -m venv "$tmp/venv"
        vpy="$tmp/venv/bin/python"; [ -x "$vpy" ] || vpy="$tmp/venv/Scripts/python.exe"
        if "$vpy" -m pip install -q -r "$tmp/fresh/requirements.txt"; then ok "fresh venv: requirements install"; pyx="$vpy"
        else bad "pip install -r requirements.txt failed in a fresh venv"; fi ;;
    esac
    RESHOOT_PY="$pyx" bash "$tmp/fresh/scripts/integration_check.sh" --here --strict || FAILS=$((FAILS + 1))
    rm -rf "$tmp" 2>/dev/null || true
    summary ;;
  '')
    run_here; summary ;;
  *) echo "Usage: integration_check.sh [--rehearse | --rehearse-only <branch> | --final [--fresh-venv]]"; exit 2 ;;
esac
