# RESHOOT PRD (three people, three Claude Code agents, one repo)

Source plan: `reshoot_plan_v7_final.md` (read it; it wins on any question about what to build). This PRD says **who builds what, in what order, with which human approvals, how the three branches merge, and how it looks**.

Event: Wed 2 Dec 2026, 3:00 to 7:00 PM IST. Judging, one third each: Working product, Problem insight, Depth of execution. Theme: harness engineering (Track 03, Harness for Video Generation).

---

## 1. Product

Reshoot is a harness around a video source: it assembles a short video, inspects it with measured checks, decides per defect (patch, accept, escalate, reroll), repairs only the broken scene, verifies every repair across all scenes, rolls back what fails, and proves with re-runnable numbers which harness part earned the improvement.

**Users:** founders, small teams and student creators with no reviewer. **Judges:** read the repo and watch a ~90 s video (assumption, unverified). The interface appears in that video, so it must be beautiful and must show the harness thinking.

**Success = rubric:** (1) a fresh clone replays a real run with no keys; (2) the problem is shown with a measured failure rate and real quotes; (3) held-out detector numbers, ablation (C1 vs C2), verified repairs, rollback and escalation are all visible and re-runnable.

## 2. The split: three roles, no shared files

| | **ENGINE** | **EXPERIENCE** | **EVIDENCE** |
|---|---|---|---|
| Person (default, see `scripts/team.conf`) | Avi | Vinamra | Sudhir (MacBook M4 Air) |
| Branch | `avi-engine` | `vinamra-experience` | **`main`** (pushes straight to main; also merges the two PRs) |
| Mission | Make the harness loop real | Make it visible, then film it | Prove it with numbers and ship the submission |
| Owns | `run.py storyboard.py assemble.py audit_l1.py director.py repair.py harness.py config.yaml sources/ cache/` (not `cache/evidence/`) `tests/engine/ runs/demo/` | `dashboard/ video/ tests/experience/ fixtures/experience/` | `inject_faults.py benchmark.py evidence/ tests/evidence/ fixtures/evidence/ runs/faults/ runs/benchmark/ runs/survey/ cache/evidence/ README.md DESCRIPTION.md transcript.txt LICENSE` |
| Per-role files | `docs/status/engine.md` `docs/requests/from_engine.md` `requirements/engine.txt` `checkpoints/engine/` | same pattern with `experience` | same pattern with `evidence` |
| Reads from others | nothing | `run.js` (ENGINE), `proof.js` (EVIDENCE) | the three Python functions (ENGINE), `footage/` |
| Never touches | anything the others own | anything the others own | anything the others own |

**HUMAN paths** (frozen kit, changed only on `main` by the repo owner, see `OWNERS`): `contracts/ fixtures/ (shared fixtures) assets/ scripts/ .github/ agents/ OWNERS CLAUDE.md pytest.ini requirements.txt requirements/base.txt docs/PRD.md docs/DESIGN.md docs/RUNBOOK.md .gitignore .gitattributes footage/ reshoot_plan_v7_final.md` plus the **Tier 1 pool** (`audit_l2.py`, `calibrate_critic.py`, `sources/generate.py`), which the human assigns to a role at H5.

**Why this avoids conflicts:** every path in the repo has exactly one owner in `OWNERS`. Two branches can only conflict if both edit the same file; here that is impossible, and two hooks plus the integration check enforce it. Their only coupling is the **interfaces in section 4**, which are frozen contracts built and tested against fixtures, so nobody waits for anybody.

## 3. Git protocol (how nothing gets lost and nothing conflicts)

**Roles and branches.** Sudhir works on `main` (he created the repo). Avi works on `avi-engine`, Vinamra on `vinamra-experience`. Each person works only on their own branch and only in their own paths. Nobody else's branch is ever checked out, merged or edited.

1. **Setup (once per machine, after the initial commit exists on main):** `git clone <repo>`, then `bash scripts/bootstrap.sh`, then `bash scripts/setup.sh <avi|vinamra|sudhir>`. This sets git config, creates and switches to your branch, and installs the `pre-commit` and `pre-push` ownership hooks. Then `bash scripts/smoke_test.sh`.
2. **Commit small and often to your own branch.** Your Claude Code obeys your own commit rule: if your global rules say "wait for 'commit it'", say it (or give the standing authorization block in `docs/RUNBOOK.md`). **Never force-push `main`, never rewrite shared history, never merge another person's branch.**
3. **`bash scripts/sync.sh` every ~20 minutes and before each checkpoint.** It refuses on a dirty tracked tree, rebases your branch on `origin/main`, runs the ownership check, runs only your own role's tests, then pushes your branch (`--force-with-lease`, your branch only). On `main`, Sudhir's `sync.sh` rebases and pushes main. It never touches anyone else's branch and never pushes main from a branch role.
4. **Pull requests.** At each merge window (below) Avi and Vinamra run `bash scripts/open_pr.sh`, which syncs, rehearses the merge into the latest main (must say "no conflicts"), and opens the PR (via `gh`, or prints the compare link). **Sudhir merges with "Create a merge commit" only: never squash, never rebase-and-merge, never delete the branch.** Merge commits keep every commit of every person in history: nothing is lost and nothing is rewritten. After each merge, Sudhir runs `bash scripts/integration_check.sh` on main and tags `integration-M<n>`.
5. **After a merge, Avi and Vinamra run `bash scripts/sync.sh`** (rebase onto the new main). Because files never overlap, this never conflicts.
6. **Need a change in someone else's area?** Append to **your own** `docs/requests/from_<you>.md` (`[HH:MM] to <role>: ...`), tell your human, keep working on something else. The receiver answers in **their own** status or request file. Never edit the other's file "just this once": the hook will reject it anyway.
7. **Per-role files are the only "shared" documents and each has one writer:** `docs/status/<role>.md` (append-only status), `docs/requests/from_<role>.md`, `requirements/<role>.txt`, `checkpoints/<role>/`. There is **no** shared writable file, so no `merge=union` is needed and none is used.
8. **`contracts/` changes need the human's OK** (Gate H-C) because they affect everyone.
9. **Secrets:** `.env` is gitignored and human-only. Agents never print, request or commit key values. `check_ownership.sh` also blocks added lines that look like keys or tokens, `.env` files and files over 50 MB.
10. **Shell:** scripts are bash. On Windows use **Git Bash**; on macOS use Terminal (bash 3.2 and zsh both work; scripts avoid bash 4 features and `scripts/lint_scripts.sh` checks that). Always run them as `bash scripts/<name>.sh`.
11. **Peek at a teammate's work-in-progress without touching it:** `git fetch origin && git worktree add ../reshoot-peek-engine origin/avi-engine` (read-only copy in a sibling folder, never inside your repo). Point to it with `RESHOOT_ENGINE_DIR=../reshoot-peek-engine` (EVIDENCE adapter) or copy a finished run folder into `runs/_work/` (gitignored) and open `dashboard/index.html?run=runs/_work/<name>`.
12. **HUMAN paths on main:** only the repo owner, with `RESHOOT_ROLE=human` set for that single command (see `docs/RUNBOOK.md`). Everything else is rejected by the hooks.

### Merge windows (plan around these)

| Window | Time | What lands on main | Proof it worked |
|---|---|---|---|
| **M1** | ~4:35 PM | ENGINE: config, storyboard, `assemble` (v1), `audit_l1` gates with tests. EXPERIENCE: dashboard on fixtures (C1 approved). EVIDENCE: fault injector + stub benchmark already on main | `integration_check.sh` green; `dashboard_check` passes on `fixtures/fixture_run` |
| **M2 (LOCK)** | ~5:15 PM | ENGINE: full loop, `runs/demo/`, `--ablate` flags, committed `cache/engine`. Then ENGINE is frozen (bug fixes only) | `dashboard_check` passes on real `runs/demo`; `validate_run.py runs/demo` OK |
| **M3** | ~6:00 PM | EXPERIENCE: Proof tab, record mode. EVIDENCE already pushing `runs/faults`, `runs/benchmark`; H6 thresholds frozen before test is scored | `validate_proof.py runs/benchmark` OK; Proof tab shows real numbers |
| **M4** | ~6:20 PM | EXPERIENCE: final video in `video/`. EVIDENCE: README with generated tables | `integration_check.sh --final` green |
| **Freeze** | 6:30 PM | Nothing but fixes the human approves | Fresh-clone test (`integration_check.sh --final --fresh-venv` on a second machine) |
| **H9 Submit** | 6:50 PM | Human pushes the public repo and submits | Links open from another device |

Merge earlier if a branch is ready; the windows are the latest times. **More merges are better than one big merge at the end**: every window is an integration test, and a conflict-free rehearsal is cheap.

## 4. The interfaces between roles (frozen at the start)

Three pairs, all contract-first. Everyone builds against fixtures, so nobody waits.

| From to To | Interface | Fixture to build against |
|---|---|---|
| ENGINE to EXPERIENCE | `runs/<id>/run.js` and `run.json`, schema `contracts/run.schema.json` | `fixtures/fixture_run/`, `fixtures/fixture_escalated/` |
| EVIDENCE to EXPERIENCE | `runs/benchmark/proof.js` and `proof.json`, schema `contracts/proof.schema.json` | `fixtures/fixture_proof/` |
| ENGINE to EVIDENCE | Python functions below, `--ablate`, `mode`, `config_overlay` | EVIDENCE's own stub engine (`evidence/stub_engine.py`) |

**Data files:** the dashboard loads `run.js` and `proof.js` through `<script>` tags because pages opened from `file://` cannot fetch JSON. Video and still paths inside are relative to the run folder. Check with `python scripts/validate_run.py <run_dir>` and `python scripts/validate_proof.py <proof_dir>`.

**Python functions (ENGINE implements, EVIDENCE calls):**
```python
# harness.py
def run_harness(brief: str, footage: list[str], route: str = "F",
                ablate: list[str] = (), mode: str = "full",
                out_dir: str = "runs/_work/last",
                config_overlay: dict | None = None) -> dict: ...   # writes run.json + run.js into out_dir, returns the run dict
# audit_l1.py
def audit_video(video_path: str, storyboard: dict) -> dict: ...    # {"defects":[...], "score": float, "all_pass": bool}
# director.py
def decide(defect: dict, policy: dict, budget: dict) -> dict: ...  # {"decision","rung","reason","by"}
```
`config_overlay` and the `out_dir` default are the only changes from the old two-agent draft: both exist so EVIDENCE never has to edit ENGINE files and nothing can overwrite `runs/demo/` by accident. Default `out_dir` is the gitignored `runs/_work/last`; the committed demo is made with `--out runs/demo`.

**Contract clarifications (these settle questions the signatures leave open):**
- **Storyboard:** `contracts/storyboard.schema.json` is the typed storyboard. Its scene `clip` is the **clean plate**, the footage before any caption is drawn. `audit_video(video_path, storyboard)` measures contrast on that plate at the caption box, so it needs nothing else (no `clean_clips` argument). EVIDENCE's fault injector builds a storyboard whose `clip` points at the clean clip when it injects a burned-in caption fault. The harness validates every LLM storyboard against this schema and rejects malformed output.
- **Arms need `mode`:** `--ablate` only expresses arms C1 and C2. Arm A (ship it) is `mode="ship_unchecked"` (assemble `v1`, run no repair) and arm B (always-on scrim) is `mode="always_scrim"` (fixed scrim on every caption, no checks). Default `"full"`. Written to `manifest.mode`.
- **CLI:** `python run.py "<brief>" --footage a.mp4 b.mp4 [--route F|G] [--ablate no_verify,no_guard,no_director] [--mode full|ship_unchecked|always_scrim] [--config overlay.yaml] [--out DIR]` and `python run.py replay <run_dir> [--no-open]`. `replay` validates the folder, then opens `dashboard/index.html?run=<run_dir>` in the default browser (`--no-open` skips the browser, for tests and CI). It needs no keys and no network. This is the judge's path. `?run=` is **relative to the repo root**.
- **Forced repairs for labelled interaction cases:** `config.yaml` (or a `config_overlay` / `--config` file) may hold `inject: [{scene: s3, first_rung: shift_caption}]`. The harness then tries that rung first and marks the trace `injected: true`. EVIDENCE passes the overlay, so the two labelled interaction cases are reproducible and tagged, not staged by hand, and EVIDENCE never edits `config.yaml`.
- **Repair state:** `decide(defect, policy, budget)` reads `budget["tried_rungs"]` (scene, defect to rungs already tried) so it never repeats a failed rung. `by` is `policy` unless a model proposal was verified (Tier 1).
- **`scene_states` (optional):** each round may list, per scene, the rendered `frame` still, `caption`, `caption_box` (fractions 0 to 1), `font_px`, `text_color`, `scrim` and measured `contrast`, passing scenes included. ENGINE writes, EXPERIENCE reads. `defects[].bbox`, `manifest.models`, `manifest.seed` are also optional. Old runs stay valid.
- **Dashboard URL parameters:** `dashboard/index.html?run=<run folder>&proof=<proof folder|none>&record=1`. Both paths are relative to the repo root. `proof` defaults to `runs/benchmark`; `proof=none` skips loading and hides the Proof tab. During development use `&proof=fixtures/fixture_proof`. The page must never request a file that is not there on purpose (a missing script file is a console error), which is why the tab is switched off with `proof=none` rather than by a failed load.
- **Captions are drawn by Pillow, never by ffmpeg text filters.** Homebrew's `ffmpeg` on macOS has no `drawtext` or `subtitles` (no freetype/libass), so ENGINE renders captions with Pillow using the bundled font `assets/fonts/DejaVuSans.ttf` (and `-Bold`), and uses ffmpeg only to encode (`libx264`) and to overlay or concatenate. The same code then produces identical output on Windows and macOS.
- **LLM cache:** ENGINE caches every LLM response keyed by a hash of (model, prompt, inputs). Read order: `$RESHOOT_CACHE_DIR` (default `cache/engine`), then `cache/engine`. Writes go only to `$RESHOOT_CACHE_DIR`. EVIDENCE's benchmark sets `RESHOOT_CACHE_DIR=cache/evidence` (EVIDENCE-owned), so the two roles never write into each other's folders. All arms share the cache so they differ only in the harness, not in sampling noise, and a rerun costs nothing. Cache folders are committed.
- **Stub rule:** EVIDENCE's stub engine may be used to build and test `benchmark.py`, but a proof with `source.engine = "stub"` can never be committed under `runs/` (`validate_proof.py` rejects it). Final numbers come from the real engine.
- **One machine for final numbers:** the final benchmark (`runs/faults`, `runs/benchmark`) is computed on **one machine** (EVIDENCE's Mac) with a recorded `source.machine`. Tests that compare contrast ratios of decoded video use a tolerance (decoders differ by a hair between ffmpeg builds).
- **Working output** goes to `runs/_work/` (gitignored). Only finished runs are committed, under `runs/demo/` (ENGINE), `runs/faults/ runs/benchmark/ runs/survey/` (EVIDENCE).
- **Test data:** ENGINE tests generate their own tiny clips in a temp folder (`fixtures/` is human-owned and read-only for tests).
- **README tables** come from `evidence/make_readme_tables.py` reading `runs/`. No number is typed by hand.

**Fixture rule:** `fixtures/` data is fake placeholder (`"fixture": true`). The dashboard shows a diagonal FIXTURE ribbon; fixture data must never appear in the README, video or `runs/` (`validate_run.py` and `validate_proof.py` reject it).

## 5. Human gates (agents stop and ask; nothing proceeds on silence)

| Gate | When | Human does | Agent waits for |
|---|---|---|---|
| **H0 Setup** | Before 3:00 | Sudhir creates the repo, sets GitHub options, commits the kit; everybody runs bootstrap, setup, smoke test; fill `.env`; send organizer questions; collect 8 to 12 clean clips into `footage/` and 5 quotes (with permission); see `docs/RUNBOOK.md` | "H0 done" |
| **H-C Contract change** | Any time | Approve any change to `contracts/` or the function signatures | Explicit yes from the repo owner |
| **H1 Route** | 3:00 to 3:10 | Choose Route F or G; say how many Route G clips are real | Route in `config.yaml` (ENGINE) |
| **H2 Look and feel** | ~3:55 | Approve the dashboard direction from the C1 screenshots | Yes or notes |
| **H3 First video** | ~4:05 | Watch `v1.mp4` | "v1 ok" |
| **H4 Gates** | ~4:35 | See the known-bad caption flagged with the right ratio | Yes |
| **H5 Loop lock** | 5:15 | Watch a failing scene heal, a repair roll back, a marginal one accepted. Assign each Tier 1 pool file to a role (or none) | "LOCK" (then ENGINE freezes the engine) |
| **H6 Thresholds** | before test scoring | EVIDENCE reports dev-split results in `docs/requests/from_evidence.md`; ENGINE edits thresholds in `config.yaml` (dev data only); you approve freezing | "FROZEN" (then nobody touches thresholds; test is scored once) |
| **H7 Numbers** | ~6:05 | Sign off every number that goes into README and video (each must trace to `runs/`) | "numbers ok" |
| **H8 Video cut** | ~6:20 | Approve the cut | Yes |
| **H9 Submit** | 6:50 | Repo owner pushes the public repo, pastes links, tests from another device | Human only |
| **Always human** | | Spending money, publishing, deleting, using anyone's quote, accepting terms | Explicit yes |

Gates belong to the person whose role raises them: ENGINE raises H1 (with the owner), H3, H4, H5; EXPERIENCE raises H2 and H8; EVIDENCE raises H6, H7 and H9 prep. Every human sees their own agent's gate; the other two are told through `docs/status/<role>.md`.

At each gate the agent writes a short **checkpoint report** (below) and stops at that item. It may continue other non-dependent work.

## 6. Checkpoints (show results in between)

Each checkpoint creates `checkpoints/<role>/Cn/` with: `report.md` (what changed, what works, what does not, next), screenshots (`*.png`) or a short screen capture, and the exact command to reproduce. The agent also prints a 5-line summary in the terminal and **opens or names the screenshot** so the human sees it. Screenshots come from `scripts/dashboard_check.py --screenshot`, Playwright (plugin or MCP), or Claude in Chrome.

| Checkpoint | Time | Role | Shows |
|---|---|---|---|
| **C1 Interface v0** | ~3:55 | EXPERIENCE | Dashboard on fixture data: report card, filmstrip, trace panel, proof tab (screenshots at 1920x1080) |
| C2 First render | ~4:05 | ENGINE | `v1.mp4` frame grid with captions |
| **C3 Detection** | ~4:35 | ENGINE | Known-bad caption flagged; unit-test output; defect overlay data |
| **C4 Loop** | ~5:15 | ENGINE | Real `runs/demo/` replayed in EXPERIENCE's dashboard: heal, rollback, accept |
| C5 Evidence | ~5:55 | EVIDENCE | Detector scoreboard, severity curve, arms bars (real numbers only) |
| C6 Submission | ~6:15 | EVIDENCE | README rendered, status table, fresh-clone replay test result |
| C7 Video | ~6:20 | EXPERIENCE | Final cut for approval |

## 7. Work breakdown

Task IDs are kept from the earlier plan so the plan, the runbook and the status files stay traceable. A* tasks are ENGINE, B1/B2/B5/B8 are EXPERIENCE, B3/B4/B6/B7 are EVIDENCE.

### ENGINE (Avi): acceptance criteria are tests

| # | Task | Done when | Time |
|---|---|---|---|
| A1 | Scaffold: `config.yaml` (thresholds, policy, caps), `storyboard.py` (LLM to typed JSON, schema-validated), `sources/footage.py` | `python run.py "brief" --footage x.mp4` reaches storyboard | 3:10 to 3:35 |
| A2 | `assemble.py`: captions rendered with **Pillow + `assets/fonts`**, ffmpeg encodes and overlays, write `v1.mp4`; render from `props` (caption box, scrim, colour, size) | `v1.mp4` plays with captions on all scenes, on Windows and macOS | to 4:05 |
| A3 | `audit_l1.py` gates in order: LOW_CONTRAST (exact WCAG formula, clean plate, 5 frames), MARGIN_CLIP, DEAD_FRAME, TEXT_TOO_LONG; `tests/engine/` | Black on white = 21:1, white on white = 1:1; known-bad caption flagged | to 4:35 |
| A4 | `director.py` (rule-based table), `repair.py` (typed rungs), `harness.py` (observe, decide, act, verify, commit or rollback, escalate, caps), trace writer, `run.json` + `run.js` writer | Tests: guard rolls back a margin-breaking repair; accept still counts as shipped; capped run escalates; a failing scene heals | to 5:15 |
| A5 | `python run.py replay <run_dir> [--no-open]`, then commit a real `runs/demo/` (natural failure on bright footage; includes one rollback and one accept, labelled `injected` if produced by injection; one escalation) | Replays in the dashboard; schema-valid; `dashboard_check` passes | 5:15 to 5:30 |
| A6 | **LOCK** engine at 5:15 after H5. After lock: only bug fixes. Then Tier 1 if the human assigned it: FLICKER, critic, Route G adapter | | after 5:15 |
| A7 | Flags: `--ablate no_verify,no_guard,no_director`, `--mode`, `--config`, `config_overlay` honoured by `harness.py`; LLM cache with `RESHOOT_CACHE_DIR` | EVIDENCE's benchmark can run all arms | by 5:15 |

### EXPERIENCE (Vinamra): the interface and the film

| # | Task | Done when | Time |
|---|---|---|---|
| B1 | Read `docs/DESIGN.md`; build the dashboard on `fixtures/fixture_run/run.js`: offline, no CDN, fonts bundled | C1 screenshots approved at H2 | 3:10 to 3:55 |
| B2 | Dashboard complete: filmstrip with v1/v2 split slider, defect overlays and ratio badges, typed-out trace with decision chips, report card, escalation and accepted states, keyboard stepping, record mode | Works on fixture and on ENGINE's real `run.js` with zero code change; `dashboard_check` passes | to 4:35 |
| B5 | Proof tab: detector scoreboard, severity curve, arms and ablation bars (dataviz rules), built on `fixtures/fixture_proof/proof.js` | Reads `proof.js`; hides itself if absent; real numbers after M3 | 4:35 to 5:30 |
| B8 | Video: record the dashboard in record mode, edit with burned-in captions (ffmpeg; Canva or Remotion optional if already working), `video/`. Numbers come only from `proof.json`/`run.json` | C7, H8 | 5:30 to 6:20 |

EXPERIENCE has slack from 5:30 onward: after B8 starts, offer help to the others by writing in `docs/requests/from_experience.md` (never by editing their files).

### EVIDENCE (Sudhir): numbers, README, submission

| # | Task | Done when | Time |
|---|---|---|---|
| B3 | `inject_faults.py --all`: clean clips to corrupted copies with labels (black frames, frozen segment, white caption on bright background, caption near edge, too many words), dev/test split by clip, 3 severity levels, **plus 2 labelled interaction cases** (a scrim that crushes the blacks; a caption move that clips the margin) built with an `inject` config overlay so the guard and rollback are exercised on purpose and tagged "injected"; `tests/evidence/` | Labels file + corrupted clips generated by one command | 3:10 to 5:00 |
| B4 | `benchmark.py`: detector precision/recall per split, false alarms, arms A, B, C1, C2 (more if time), writes `proof.json` **and** `proof.js` valid against `contracts/proof.schema.json`; `evidence/stub_engine.py` fallback behind one adapter (`RESHOOT_ENGINE_DIR` to use a peeked engine) | Runs on stub today, on the real engine after M2 | to 5:15 |
| B6 | After M2: fault injection on the real engine, then arms and ablation; survey (`runs/survey/`); freeze thresholds after H6 | Real numbers in `runs/faults/`, `runs/benchmark/`; `validate_proof.py` OK | 5:15 to 6:00 |
| B7 | `README.md` (rubric links at top, status table, results from `runs/` only), `DESCRIPTION.md`, `transcript.txt`, `LICENSE`; **README skeleton early (about 4:45)** with empty slots; **every results table generated from `runs/`** by `evidence/make_readme_tables.py`; fresh-clone test | C6 | 6:00 to 6:20 |
| Merge duty | Merge Avi's and Vinamra's PRs ("Create a merge commit"), run `integration_check.sh`, tag `integration-M<n>`, tell the others in `docs/status/evidence.md` | Main is always green | each window |

## 8. Interface requirements (the demo video shows this)

See `docs/DESIGN.md` for the full design brief. Functional must-haves:
1. **Report card header:** brief, route, score v1 to v2, defects shipped (including accepted), cost, runtime.
2. **Filmstrip:** one frame per scene, v1/v2 toggle and a drag-to-compare split; caption box drawn with its measured contrast ratio; defect marks.
3. **Harness trace:** records appear one at a time (observe, decide, act, verify), each with a decision chip (patch, accept, escalate, reroll) and outcome (committed, rolled back, accepted, escalated). Injected cases carry an "injected" tag.
4. **Proof tab:** detector scoreboard with n (dev and test separately), severity curve, arms and ablation bars (C1 vs C2 emphasised), cost per fix.
5. **Record mode** (`?record=1`): fixed 1920x1080 stage, no scrollbars or cursor, space and arrow keys step through the replay deterministically so takes are repeatable.
6. Offline, no network calls, no CDN, no key needed. Works from `file://`. Respects reduced motion, **except in record mode** (`?record=1` always plays the scan-and-mark and the wipe). Keyboard focus visible.
7. Every number on screen comes from `run.js` or `proof.js`. Fixture data shows a FIXTURE ribbon.

`python scripts/dashboard_check.py . <run_dir>` checks points 6 and 7 mechanically (no network request, no console error, no horizontal scroll at 1920 and 1280, FIXTURE ribbon iff fixture).

## 9. Tooling the agents should use (check what is installed first)

- **Skills:** `frontend-design` (distinct visual identity, avoid templated looks), `dataviz` (chart form, colour validation with the skill's own `validate_palette.js` (it ships with the skill, not with this repo; if it is not found, compute the WCAG ratios yourself and show them), hover/tooltips, accessibility). EXPERIENCE loads both before touching `dashboard/`.
- **Browser and screenshots:** `scripts/dashboard_check.py --screenshot`, Playwright plugin or MCP, or Claude in Chrome, for 1920x1080 screenshots at each checkpoint.
- **Video:** ffmpeg for the cut and captions burned in with Pillow-rendered frames (not drawtext). Canva MCP is optional for title/end cards. Remotion only if it already works and its licence is cleared.
- **Tests:** pytest (`pytest.ini`: importlib mode, so equal test file names in two folders cannot clash). Each role runs only `tests/<role>/`; `sync.sh` runs only the caller's folder, so one role's red tests never block another. `integration_check.sh` runs everything on main. Pytest exit 5 (no tests yet) is treated as fine.
- **Mac notes:** use Homebrew Python 3.10 or newer (system Python 3.9 is too old); `brew install ffmpeg` is enough (it has libx264; do not depend on `drawtext`); Apple Silicon wheels exist for every dependency; Playwright needs `python -m playwright install chromium`. `bash scripts/bootstrap.sh` does all of it and prints exact fixes.
- In Claude Code, check with `/plugin` and `/mcp` which of these exist on each machine. If one is missing, say so and use the fallback; do not stop.

## 10. Quality bars

Unit tests for every gate, every director decision, the guard rollback and the accept-counts-as-shipped rule. Everything cached. No secrets in git. No number without a source in `runs/`. Injected cases always labelled. README status table honest about what is thin or not built. A fresh clone replays `runs/demo/` with zero keys. **Main always passes `integration_check.sh`** (tagged at every window), and `integration_check.sh --final` must pass before the freeze.

## 11. Cut order

Tier 1 (critic, grade clip, continuity, best-of-3, Route G) first; then fuller evidence versions (5 to 3 severity levels, ablation down to C1 vs C2); then dashboard polish; then FLICKER. Never cut: Layer 1 audit, director, verify-or-rollback with guard, held-out numbers, C1 vs C2, README, committed demo run, demo video.

## 12. Risks specific to three people

| Risk | Mitigation |
|---|---|
| Two people edit one file | `OWNERS` (one owner per path) + pre-commit and pre-push hooks + separate branches + `integration_check.sh` ownership audit |
| A role writes into another's folder by accident (cache, output) | Cache split (`cache/evidence/`), default `out_dir` in gitignored `runs/_work/`, `config_overlay` instead of editing `config.yaml` |
| A branch is never merged or a commit gets lost | Merge-commit only, branches never deleted, `integration_check.sh` checks every team branch is an ancestor of main, `--final` blocks the freeze otherwise |
| Late "big bang" merge fails | Four merge windows with a conflict-free rehearsal (`open_pr.sh`); more merges are always allowed |
| Interface drift | Frozen schemas and signatures; changes need H-C; `validate_run.py` and `validate_proof.py` on every committed run or proof |
| Roles blocked waiting on each other | Everyone builds on fixtures and a stub; peeking at a teammate's branch is read-only (worktree) |
| Fixture or stub numbers leak into submission | FIXTURE ribbon; validators reject fixtures and stub proofs under `runs/`; H7 sign-off |
| `file://` fetch fails | Dashboard loads `run.js` and `proof.js` by script tag |
| macOS differs from Windows (ffmpeg text filters, python 3.9, bash 3.2) | Pillow captions with bundled font; bootstrap checks python and ffmpeg; scripts linted for bash 3.2 |
| One agent runs out of context or limit | Each writes `docs/status/<role>.md` every checkpoint so another agent or a human can resume |
| Hackathon clock | Merge windows and gates have times; tasks keep their IDs; cut order in section 11 |
