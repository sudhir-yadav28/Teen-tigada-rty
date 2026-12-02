#!/usr/bin/env bash
# Called by the pre-push hook (git feeds it "<local ref> <local sha> <remote ref> <remote sha>" lines on stdin).
# Rules:
#   - nobody deletes a remote branch or tag through git push
#   - a branch role (Avi, Vinamra) pushes ONLY its own branch (reshoot.branch). Never main, never a teammate's branch, never tags.
#   - the main person (Sudhir) pushes main (fast-forward only: no force) and tags. Never a teammate's branch.
# Bypass is possible with --no-verify; that is on you (CLAUDE.md says never).
set -u
. "$(dirname "$0")/lib.sh"
mybranch="$(cur_branch)"
[ -n "$mybranch" ] || { echo "No branch set. Run: bash scripts/setup.sh <person>"; exit 1; }
zero="0000000000000000000000000000000000000000"
bad=0
while read -r lref lsha rref rsha; do
  [ -n "${rref:-}" ] || continue
  case "$lsha" in "$zero"*) echo "NOT ALLOWED: deleting $rref on the remote. Ask the repo owner."; bad=1; continue ;; esac
  case "$rref" in
    refs/heads/*)
      if [ "$rref" != "refs/heads/$mybranch" ]; then
        echo "NOT ALLOWED: pushing to $rref. You may push only your own branch: $mybranch."
        [ "$rref" = "refs/heads/$MAIN" ] && echo "  Main changes arrive through a pull request (bash scripts/open_pr.sh); the repo owner merges it."
        bad=1; continue
      fi
      if [ "$mybranch" = "$MAIN" ]; then
        # main must only move forward
        case "$rsha" in "$zero"*) ;; *)
          if git cat-file -e "$rsha^{commit}" 2>/dev/null && ! git merge-base --is-ancestor "$rsha" "$lsha" 2>/dev/null; then
            echo "NOT ALLOWED: this push would rewrite main (not a fast-forward). Run: bash scripts/sync.sh"; bad=1
          fi ;;
        esac
      fi ;;
    refs/tags/*)
      [ "$mybranch" = "$MAIN" ] || { echo "NOT ALLOWED: tags are pushed by the repo owner (on main) only."; bad=1; } ;;
    *) echo "NOT ALLOWED: pushing to $rref."; bad=1 ;;
  esac
done
[ "$bad" -eq 0 ] || exit 1
exit 0
