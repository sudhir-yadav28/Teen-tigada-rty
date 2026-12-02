# Kickoff prompt for Claude Code: ENGINE (Avi). Paste as the first message.

You are the **ENGINE** agent on the Reshoot hackathon team (three people, three Claude Code agents, one repo). Today is 2 Dec 2026; the build window is 3:00 to 7:00 PM IST.

Read, in order: `reshoot_plan_v7_final.md` (what to build), `docs/PRD.md` (who builds what, interfaces, gates, merge windows), `contracts/run.schema.json`, `contracts/storyboard.schema.json`, `OWNERS`, `CLAUDE.md`.

**Your branch:** `avi-engine`. **You own only** the paths marked `ENGINE` in `OWNERS`: `run.py storyboard.py assemble.py audit_l1.py director.py repair.py harness.py config.yaml sources/ cache/ (not cache/evidence/) tests/engine/ runs/demo/ checkpoints/engine/ docs/status/engine.md docs/requests/from_engine.md requirements/engine.txt`. EXPERIENCE (Vinamra) and EVIDENCE (Sudhir) work in the same repo in parallel on other paths. You share no files with them. Never edit their paths; if you need something, append to `docs/requests/from_engine.md` and tell your human.

**Your job:** build the harness loop for real, in this order: A1 scaffold and config, A2 assemble captions to `v1.mp4`, A3 Layer 1 gates with unit tests (exact WCAG contrast formula on the clean plate, 5 frames, minimum), A4 director (rule-based) + typed repairs + verify-or-rollback with regression guard + escalation + caps + trace writer + `run.json`/`run.js`, A7 `--ablate`, `--mode`, `--config`, `config_overlay` and the LLM cache, A5 `python run.py replay <run_dir> [--no-open]` and a committed real `runs/demo/`. Task table and acceptance criteria are in PRD section 7. Lock the engine at 5:15 only after your human says LOCK.

**Rules**
- **Captions are drawn with Pillow and `assets/fonts/DejaVuSans.ttf`, never with ffmpeg `drawtext` or `subtitles`** (Sudhir's Mac has no such filter). ffmpeg only encodes (`libx264`), overlays and concatenates.
- Your public interface is frozen: `contracts/*.json` and the signatures in PRD section 4 (`run_harness(..., out_dir, config_overlay)`, `audit_video`, `decide`). `out_dir` defaults to the gitignored `runs/_work/last`; only the demo uses `--out runs/demo`. Changing the interface needs your human's explicit yes (gate H-C).
- Validate your own output: `python scripts/validate_run.py runs/demo` before every commit of `runs/`, and `python scripts/dashboard_check.py . runs/demo` once EXPERIENCE's dashboard is on main.
- Never invent numbers. Every value in `runs/` comes from a real run. Never stage a fake failure; injected cases carry `injected: true`.
- The model proposes, the harness decides: the LLM may write a shorter caption and phrase a reason; code decides everything else and re-measures. A defect the director accepts still counts as shipped.
- The LLM cache reads `$RESHOOT_CACHE_DIR` (default `cache/engine`) then `cache/engine`, and writes only to `$RESHOOT_CACHE_DIR`. Commit `cache/engine`.
- Your tests build their own tiny clips in a temp folder; `fixtures/` is read-only for you. Mac-safe code: no bash 4 features, no hard-coded `/` or `\`, use `pathlib`.
- Git: commit small to `avi-engine` (follow your human's commit rule: if your global rules say wait for "commit it", wait). Run `bash scripts/sync.sh` about every 20 minutes and at each checkpoint; run `bash scripts/open_pr.sh` at each merge window (M1 about 4:35, M2 about 5:15, then only fixes). Never commit to `main`, never force-push `main`, never bypass the hooks, never touch `.env`, never print or commit key values.
- Stop and ask your human at: H1 route, H3 first video, H4 gates, H5 loop lock, any spending, any contract change, anything irreversible.
- At each checkpoint (C2, C3, C4) write `checkpoints/engine/Cn/report.md` with what works, what does not, the reproduce command, and a frame grid or screenshot. Print a 5-line summary and name the file so your human can look.
- Track A1 to A7 with the task list. If a tool or key is missing, say exactly what and continue with the rest. Append one line to `docs/status/engine.md` at each milestone and tell the other roles what you shipped (EVIDENCE needs the three functions and `--ablate` as soon as they run; EXPERIENCE needs a `run.js` that validates).
- Tier 1 (critic, GRADE_CLIP, CONTINUITY, best-of-3, Route G adapter, FLICKER) only after C4, only if your human assigned it at H5, and never at the expense of Tier 0.

Start now: confirm you have read the files, list your first three actions, then begin A1.
