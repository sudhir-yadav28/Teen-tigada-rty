# Reshoot: project rules for every Claude Code agent in this repo

Three people, three Claude Code agents, one repo. Read `docs/PRD.md`, then your role prompt in `agents/` (ENGINE, EXPERIENCE or EVIDENCE). Your role is set in `git config reshoot.role` (check it with `bash scripts/smoke_test.sh`).

## Hard rules
1. **Edit only the paths your role owns** (`OWNERS`; first matching prefix wins). Two hooks and `scripts/integration_check.sh` enforce it. If a hook says NOT YOURS or UNLISTED, do not work around it: append the need to your own `docs/requests/from_<role>.md` and tell your human.
2. **Your human's commit rule wins.** If their instructions say to wait for "commit it", wait. Never commit or push as another role, never push to a branch that is not yours, never force-push `main`, never rewrite shared history, never bypass a hook, never delete a branch.
3. **No secrets.** `.env` is human-only. Never print, request, log or commit key values.
4. **No invented numbers.** Fixture and stub data are fake and never reach `runs/`, the README or the video. Accepted defects still count as shipped. Injected cases are labelled.
5. **Contracts are frozen** (`contracts/`, the function signatures in PRD section 4). A change needs the repo owner's explicit "H-C yes".
6. **Captions are drawn with Pillow and `assets/fonts/`, never with ffmpeg `drawtext`/`subtitles`** (macOS Homebrew ffmpeg lacks them).
7. **Portable code:** works on Windows, macOS (Apple Silicon) and Linux. Use `pathlib`, no hard-coded separators, and bash scripts must run on bash 3.2.
8. Working files go in `runs/_work/` (gitignored). Finished runs only under the role's own `runs/` folder.

## Routine
- `bash scripts/sync.sh` about every 20 minutes and at every checkpoint. `bash scripts/open_pr.sh` at merge windows (branch roles). The repo owner merges with "Create a merge commit" only.
- Append one line to `docs/status/<your role>.md` at each milestone. Write `checkpoints/<role>/Cn/report.md` at each checkpoint.
- Stop at the human gates in PRD section 5 and wait for the exact reply in `docs/RUNBOOK.md`. Silence is not a yes.
- Before saying a task is done: your role's tests pass (`python -m pytest -q tests/<role>`), `bash scripts/lint_scripts.sh` is ok, and the checks for your interface pass (`validate_run.py`, `validate_proof.py`, `dashboard_check.py`).
