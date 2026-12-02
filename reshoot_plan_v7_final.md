# RESHOOT: Plan v7 FINAL (Track 03, Harness for Video Generation)

> **Generate. Inspect. Reshoot.**
> AI makes the shot. Nothing checks the shot. Reshoot is the crew that does. It decides per defect, repairs only the broken scene, verifies every repair, rolls back what fails, and proves with re-runnable numbers that the harness, not the model, made the difference.

Road to YC Community Buildathon, Wed 2 Dec 2026, 3:00 to 7:00 PM IST. Single source of truth for the team and any agent. The team lead overrides it.

**v7 = the observe/decide/act/verify/commit-or-rollback spine, repair ladders, escalation, decision traces and `--ablate` flags (from the pasted v6), plus the realistic 4-hour clock, shrink-first evidence, model-vs-harness table, credit hunt and "verified vs unverified" discipline (from the earlier v6).** Everything is Tier 0 unless marked.

---

## 0. Rules

1. **Never invent numbers.** Every statistic in the README, video or description comes from a logged real run in `runs/`. No number in `runs/` means no number on screen. Write **n** beside every number.
2. **Never stage a fake failure.** Natural failures plus labelled injected faults only. **Any rollback, escalation or marginal case produced by injection is labelled "injected" in the README and on screen.**
3. **Never claim what the code does not do.** The README status table is part of the submission.
4. **No gaming the metrics.** A defect the director accepts still counts as shipped.
5. **[UNVERIFIED]** means check before relying on it. Nothing marked verified unless checked today.
6. Finish Tier 0 before Tier 1. Cut Tier 1 before touching Tier 0.
7. If a key, tool or permission is missing, say exactly what, and continue with the rest.
8. Write for a human skimming and a model reading. No hidden text or tricks aimed at any reviewer.

---

## 1. The claim

> **Same footage, same briefs, different harness: fewer defects shipped, less good footage wrongly changed, at lower cost than redoing everything. And we show which part of the harness earned it.**

Reshoot is a harness around a video source. It assembles a short video, **inspects its own footage with measured checks**, **decides per defect what to do** (patch, accept, escalate, reroll), **repairs only the broken scene**, and **verifies every repair before keeping it**. Use this sentence in the README, the video and the submission form.

---

## 2. Event, rubric, the judge's 60 seconds

| Field | Value |
|---|---|
| Event | Road to YC Community Buildathon, "Think, Build, Ship." |
| When / where | Wed 2 Dec 2026, 3:00 to 7:00 PM IST (four hours); CEO's Speakeasy (CDS Town Hall Arena), Masters' Union |
| Eligibility | Masters' Union students only |
| Site | https://buildathon.cohesivity.app/ |
| Contact | Dhananjay Jain, roadtoyc@mastersunion.org |
| Track | 03: a harness that takes a brief through video generation, review and refinement; demo the workflow and the finished video |

**Judging, one third each:** (1) Working product (2) Problem insight (3) Depth of execution. Theme: harness engineering.

**What the live page does and does not say.** It confirms date, time, venue, eligibility, the three tracks and the three criteria. It does **not** state submission format, deadline, video requirement, GitHub requirement, team size, prizes, judges or credits; it only says "demo". **Working assumption: public GitHub repo + demo video. [UNVERIFIED]** Re-read the page and ask the organizers (section 14).

### Rubric map (the README opens with these three links)

| Criterion | What we ship | Proof | Judge's 60-second check |
|---|---|---|---|
| **Working product** | One command takes a brief (plus optional footage) to a repaired video. A committed real run replays with no keys. | `runs/demo/`, `dashboard/index.html`, demo video | Fresh clone, open replay, watch v1 become v2, read the trace |
| **Problem insight** | Who is hurt, root cause, why existing tools miss it, a measured failure rate, real quotes, cost of whole-video redo | README "Problem insight", `runs/survey/` | Read 5 lines; each number links to data |
| **Depth of execution** | Typed defects, math-first sensors, repair ladders, rule-based director, verify-or-rollback, escalation, held-out detector accuracy with severity sweep, fair arms and ablation | README "Depth", `runs/faults/`, `runs/benchmark/`, `tests/` | Run `pytest`; re-run `benchmark.py` |

**Judge's 60-second path:** README top (claim, GIF, video link, three rubric links) → the "Depth" results table → `pytest` passes → the committed run replays with no keys.

---

## 3. Why this is a harness project (the theme, made concrete)

A harness is the software around a model: contracts, sensors, a critic, a decision policy, typed actions, a bounded loop, verification and durable state. **The model proposes. The harness decides what is accepted, and checks the result.**

| Harness component | In Reshoot | Evidence | Tier |
|---|---|---|---|
| Typed contracts | `storyboard.json` schema; thresholds and policy in `config.yaml` | Schemas, validation errors | 0 |
| Deterministic sensors (no LLM) | Layer 1: contrast, margins, dead frames, pacing, flicker | Held-out precision/recall, severity curve, unit tests | 0 |
| **Decision policy (director)** | Rule-based: severity picks `patch`, `accept`, `escalate` (and `reroll` on Route G) with a logged reason. An LLM may only phrase the reason. | Decision traces | 0 |
| Typed actuators | Fixed repair ladder per defect. The model edits data, never code. | Repair table | 0 |
| **Verification** | After each repair rung: re-run the targeted sensor plus the full audit on every scene. Commit only if better; else roll back and try the next rung. | `verify` field in traces; rollback counts | 0 |
| Bounded loop and guardrails | Max 3 rounds, cost cap, regression guard | `config.yaml`, unit test | 0 |
| **Escalation** | No rung passes or a cap is hit: stop and mark "needs human review" | One escalation in `runs/demo/` (labelled if injected) | 0 |
| State and observability | Append-only decision traces, offline replay page | `runs/`, replay page | 0 |
| **Harness ablation** | Same cached footage with each component switched off by flag | `runs/benchmark/ablation.json` | 0 (minimum is small, section 8) |
| Swappable source slot | Footage, animation or video model behind one interface | Same harness across routes | 0 |
| Independent critic | Layer 2 vision critic, calibrated; **never blocks export alone** | Calibration table | 1 |

### Where the model works, and where the harness decides

This answers "where is the AI?" in one table. The demo shows row 2.

| Step | The model proposes | The harness decides |
|---|---|---|
| Storyboard | Scenes, script lines, caption text and placement | Schema validation; rejects malformed output |
| Text too long | A shorter caption of at most N words | Code re-measures words per second and accepts or rejects it |
| Repair choice | Phrases the one-line reason (optional) | The policy table picks the decision; the model cannot change it |
| Critic (Tier 1) | Scores a frame against the script line | Code thresholds; critic never blocks export alone |

Principle: models praise their own output, so evaluation is a separate stage with an explicit rubric. Cheap exact checks run before expensive fuzzy ones. **No action is trusted until it is verified.**

### The harness loop

```
OBSERVE   run sensors on the assembled video                  -> defects with severities
DECIDE    director policy: patch | accept | escalate | reroll  (rule-based, reason logged)
ACT       apply ONE typed repair rung to the data (never raw code)
VERIFY    re-run the targeted sensor AND the full audit on every scene
COMMIT    target improved, no new defect, cost under cap -> keep, log trace
ROLLBACK  otherwise -> revert, log why, try the next rung
STOP      all pass | accepted-marginal only | round cap | cost cap -> export, or ESCALATE
```

---

## 4. Problem insight

**Who:** founders, small teams and student creators who make launch videos, demo clips and reels with AI tools or their own footage and have no one to review the result.

**What goes wrong:** captions overlaid in code vanish on bright backgrounds, run off the edge or flash by too fast; clips drift from the script; footage has black frames, freezes or flicker; one bad scene means redoing the whole video. With generated footage the same hero can change face or jacket between scenes.

**Why it happens:** the tool that makes the shot, the tool that adds text and the person who reviews are three blind steps. Nothing measures rendered frames against a standard, so the human eye is the only gate. "It rendered" is not "it is good."

**Why existing tools miss it (state only what we checked):** generators optimise for the clip, editors place text where you tell them, and neither re-checks the final composite. Some products advertise AI self-review; ours differs in published, re-runnable detector accuracy, a visible decision log and verified repairs. **[UNVERIFIED: skim one or two competitors; claim nothing you did not check.]**

**Evidence (all measured by us, in `runs/survey/`)**
1. **Failure rate:** run N briefs unchecked and report the share failing each check, including bright-background ones. A modest real number beats a dramatic invented one.
2. **Voices (collect before 3:00):** ask 5 people how many times they redo a reel or video before posting and what goes wrong. Include at least 2 founders or builders if possible. Quote only with permission; never paraphrase into something they did not say.
3. **Cost of the problem:** time or dollars of whole-video redo versus repairing one scene, from our run logs.

---

## 5. The product

One Python CLI plus one static HTML replay page. No backend.

```
reshoot "brief" [--footage clip.mp4 ...] [--route F|G] [--ablate no_verify,no_guard,no_director]
python run.py replay runs/demo          # keyless replay
```

```
brief (+ optional footage)
 -> STORYBOARD    LLM -> storyboard.json (3 scenes, typed)
 -> SOURCE        Route G: video-model clips (if key or credits exist)
                  Route F: your footage (animated scenes optional, never required)
 -> ASSEMBLE      captions + overlays -> v1.mp4
 -> HARNESS LOOP  observe -> decide -> act -> verify -> commit/rollback   (section 3)
 -> export + report card + decision traces
```

**Two routes, one harness.** Route F = your own footage, the default, no paid model. Route G plugs into the same source slot. **Gate 1 at 3:00 PM:** write the chosen route in the README. **Never claim video generation we cannot show; if only a few clips were generated, say exactly how many.**

**Out of scope on purpose:** creator wizard, story research screens, colour-grade gallery, sound and posting plans, scraping any site, face-embedding checks, music. (They go in the README "What's next", clearly marked not built.)

---

## 6. Defects, sensors, ladders, director

Thresholds are starting values in `config.yaml`. **Tune only on the dev set.** Build in table order. Each defect has a **ladder**: rungs tried in order, each verified.

| # | Defect | Layer | Sensor | Threshold | Repair ladder (verify each rung) | Tier |
|---|---|---|---|---|---|---|
| 1 | `LOW_CONTRAST` | 1 | WCAG ratio, caption colour vs clean-plate pixels under the caption box; minimum over 5 frames | under 4.5:1 (3:1 large) | scrim, flip text colour, move caption (**guard checks margin**), escalate | 0 |
| 2 | `MARGIN_CLIP` | 1 | Caption box vs safe area | any edge within 5% | shrink, reflow, shift, escalate | 0 |
| 3 | `DEAD_FRAME` | 1 | Mean luminance and frame-to-frame difference | near-black or no change | trim segment, replace or reroll clip, **escalate if no replacement exists** | 0 |
| 4 | `TEXT_TOO_LONG` | 1 | Words per second of scene length | over about 3 | model trims to N words (constrained), code re-checks, escalate | 0 |
| 5 | `FLICKER` | 1 | Frame-difference spikes and luminance jumps; cuts detected first and excluded | spike above k times clip median | trim segment, escalate | 0 if time, else 1 |
| 6 | `GRADE_CLIP` | 1 | Luminance histogram after any scrim or grade | crushed or blown share above limit | soften contrast, lift shadows | 1 (guard also uses it) |
| 7 | `DRIFT` | 2 | Critic: keyframe vs script line | under 7/10 | sharpen props or prompt, best of 3 | 1 |
| 8 | `ARTIFACT` | 2 | Critic: garbled text, distortion | flagged | re-render clip | 1 |
| 9 | `CONTINUITY` | 2 | Critic: character and setting across scenes (Route G only) | under 7/10 | re-render from previous scene's last frame | 1 |

If the critic is cut, say so in the status table. Layer 1 alone has five to six real defects, which is enough depth.

**Contrast, exactly.** Linearise each sRGB channel `c` in [0,1]: `c/12.92` if `c <= 0.03928`, else `((c+0.055)/1.055) ** 2.4`. `L = 0.2126 R + 0.7152 G + 0.0722 B`. Ratio = `(L_light + 0.05) / (L_dark + 0.05)`. Measure on the **clean plate** (before overlays) inside the caption box, using about the 95th percentile of luminance as the worst case for white text. Sample 5 frames per scene (0, 25, 50, 75, 100%), keep the minimum, re-measure on the final render. **Unit tests:** black on white = 21:1, white on white = 1:1, a known failing caption.

**Flicker and dead frames.** Mean absolute luminance difference between consecutive frames. Detect cuts first (large single-frame jumps) so intended cuts are not flagged. Frozen = near-zero difference for N or more frames; dead = mean luminance below a small value for N or more frames.

### 6.1 Director policy (Tier 0, rule-based, enforced in code)

Severity = how far a measured value is past its threshold, as a fraction of the threshold. The table lives in `config.yaml`.

| Condition | Decision | Logged reason (template) |
|---|---|---|
| Severity above the marginal band, rungs left | `patch` (next rung) | "LOW_CONTRAST 1.8:1 vs 4.5:1; applying scrim" |
| Severity inside the marginal band (tuned on dev set only) | `accept` | "Marginal (4.3:1 vs 4.5:1); fix risks damaging the shot" |
| Route G, defect needs new footage, cost within cap | `reroll` | "Dead frames; rerolling scene 2; est. cost" |
| No rung passes, or round or cost cap reached | `escalate` | "Needs human review; cap reached" |

Rules: cheap deterministic repair before any paid reroll; never exceed `MAX_ITERS` or the budget; every decision logged with reason, before and after values and cost. **An accepted defect stays in the report card as "accepted (marginal)" and counts as shipped in the results.** An LLM may phrase the reason text but cannot change the decision.

### 6.2 Verification rule and regression guard (the spine)

A repair is committed only if: (1) the targeted sensor passes or strictly improves, (2) **no other scene or check regresses** (re-audit every scene, not just the repaired one), (3) cost stays under the cap. Otherwise **rollback**, log the reason, try the next rung.

**Required unit tests:** (a) a repair that moves a caption out of the safe margin is caught by the guard and rolled back; (b) an `accept` decision stays in the shipped-defect count; (c) a capped run escalates instead of exporting a false pass.

### 6.3 Decision trace (one record per repair attempt)

```json
{ "round": 1, "scene": "s2", "defect": "LOW_CONTRAST",
  "observe": {"contrast_min": 0.0, "severity": 0.0},
  "decide":  {"decision": "patch", "rung": "set_scrim", "reason": "one line", "by": "policy|director"},
  "act":     {"before": {"scrim": 0.0}, "after": {"scrim": 0.0}},
  "verify":  {"target_improved": true, "new_defects": [], "score_before": 0, "score_after": 0},
  "outcome": "committed | rolled_back | accepted | escalated | rerolled",
  "injected": false, "cost": 0.0 }
```
(Zeros are format placeholders. Real values come from `runs/`.)

**Critic contract (Tier 1).** Strict JSON: `match_score`, `continuity_score` (0 to 10), `issues`, `artifact`, `suggested_prompt`. Pin model and prompt in config. Calibrate on about 5 known-good and 5 known-bad pairs and report it. Code decides pass or fail; the critic informs but never blocks export alone.

---

## 7. The proof: fair, reproducible, shrink-first

Natural failures are random, so detectors cannot be proven on them alone. Every experiment has a **minimum** that must exist and a **fuller** version if time allows, so a late schedule shrinks the evidence instead of blocking it.

### 7.1 Fairness rules
1. **Dev/test split by clip.** Tune on dev; freeze thresholds; then score test.
2. **Same cached base footage for every arm.** Report n and variation where steps are random.
3. **Strong baseline.** Arm B is a real attempt, not a strawman.
4. **State n beside every number.** Small samples are anecdotal; no significance claims.
5. **Disclose selection.** If the hero before/after was picked from several runs, write "picked from N runs".
6. **Report false alarms** on clean footage and good footage wrongly changed.
7. **No metric gaming:** accepted defects count as shipped.
8. **Label injected cases** wherever they appear.
9. **Vary subjects** if a vision or character check is used; report results.
10. **Publish everything:** scripts, configs, injected clips, labels, results.

### 7.2 Experiments and their minimums

| Experiment | Minimum (must exist) | Fuller (if time allows) |
|---|---|---|
| **A. Fault injection** (no model spend), one command `inject_faults.py --all` | 8 clean clips, 4 dev / 4 test. Faults: black frames, frozen segment, white caption on bright background, caption near the edge, too many words. **3 severity levels.** Per detector, dev and test separately: caught X of Y, Z false alarms on clean clips. Plus 2 labelled interaction cases (a scrim that crushes blacks; a caption move that clips the margin) so guard and rollback are exercised on purpose and marked "injected". | 12 clips; flicker and off-topic splice; 5 severity levels; detection-vs-severity curve |
| **B. Arms on the same cached footage** | A (ship it), B (always-on scrim), **C1 (repairs, no verify)**, **C2 (full harness)**. Per arm: defects shipped (including accepted), good footage wrongly changed, repairs attempted, committed, rolled back, escalated, rounds, time or cost. | Add C0 (sensors only), C-no-guard, C-no-director, C3 (+critic), vision-only pass in Arm B, cost per fixed defect in dollars on Route G |
| **C. Failure survey** | N briefs unchecked, bright-background ones included, share failing each check, plus the quotes from section 4 | More briefs |

Arms are config flags over cached footage: `--ablate no_verify` (C1), `no_guard`, `no_director`. This costs minutes, not dollars.

**The C1 vs C2 gap is the headline harness result:** how many unverified repairs would have introduced a new defect, and what verification cost. If the always-on scrim wins a metric, say so. If a component never matters on our data, say so.

`score` = share of checks passed, equally weighted unless config says otherwise; the formula lives in the repo.

**Not scheduled:** cross-source check on a second generator, critic calibration table, critic-calls-avoided count, identity-embedding check **[UNVERIFIED: library install and licence]**.

---

## 8. Route G: generated footage and the credit hunt (do before 3:00)

Even a handful of real generated clips makes this a true generation harness and removes the biggest track-fit objection. Everything after the source is identical, so the proof does not depend on any one model.

**Do before 3:00 PM, in this order**
1. Ask the organizers whether API credits or keys are provided.
2. Check whether the provider's free tier lets you generate a few clips **[UNVERIFIED: earlier notes say about 5 per day]**.
3. Ask teammates, friends or mentors whether anyone has a paid key or credits you may use.
4. If you buy credit, set a hard cost cap in `config.yaml` and buy only what the hero clips need.

**Gate 1 (3:00 PM):** key or credits means Route G for the hero clips plus Route F for the benchmark; no key means Route F only. Write it in the README.

**Primary model to try:** MiniMax H3 Max on fal.ai (`minimax/h3-max/text-to-video`, `minimax/h3-max/image-to-video`; cheaper `minimax/h3-max-turbo/text-to-video`). Read the OpenAPI schema for exact parameters; do not guess: `https://fal.ai/api/openapi/queue/openapi.json?endpoint_id=minimax/h3-max/text-to-video`. Earlier notes quote 5 to 15 s clips, 768p at 24 fps, about $0.08/s at 768p (about $0.40 per 5 s clip), Turbo about half, latency that varies by source, free tier about 5 a day. **[UNVERIFIED: check current prices, latency and limits before spending.]**

**Use:** 3 hero clips (3 scenes x 5 s); Turbo or 480p for volume; best-of-3 reroll (Tier 1). Cache everything and commit the clips the demo uses. A budget of about $15 to $25 is a ceiling, not a target. Cost per fixed defect uses real dollars from the run log.

```python
class Source:
    def prepare(self, scene) -> Path: ...            # footage | animation | model
    def reroll(self, scene, hint=None) -> Path: ...  # Route G only
    cost_per_second: float
```

---

## 9. Hero moment (chosen by evidence, never faked)

**Default hero. Two beats in full, two as quick trace lines, all from real logged runs:**
1. **Heal (full).** A caption vanishes over bright footage; **ratio and FAIL on screen**. The director logs its decision and reason; the scrim fades in; **verify: target improved, all scenes re-audited green**.
2. **Rollback (full).** A repair fixed one thing and broke another (for example a caption move fixed contrast but clipped the margin); the guard rolls it back and the next rung is tried. **If it came from an injected interaction case, label it "injected".**
3. **Accept (5-second trace line).** One marginal defect accepted, with its reason and the note "counts as shipped".
4. **Escalate (5-second trace line).** One scene unfixable in the current route: "needs human review" instead of faking success.

Then the report card turns green for everything verifiable; v1 vs v2 split screen.

**Bonus hero (Route G):** if a real continuity break was captured, lead with it and disclose "from N runs". Do not wait for luck: injected faults and unit tests guarantee labelled catches either way.

---

## 10. Repo (judged alongside the video)

```
reshoot/
  README.md  DESCRIPTION.md  transcript.txt  LICENSE
  .env.example  .gitignore  config.yaml
  run.py  storyboard.py  assemble.py
  audit_l1.py  director.py  repair.py  harness.py    # harness.py = observe/decide/act/verify loop
  (audit_l2.py  calibrate_critic.py)                 # Tier 1
  sources/                 # footage.py, optional model adapter
  inject_faults.py  benchmark.py                     # benchmark.py also runs the ablation
  tests/                   # every gate, director decisions, guard-rollback, accept-counts-as-shipped
  dashboard/index.html     # offline replay of decision traces
  runs/demo/               # committed real run: clips, v1, v2, audit + trace JSON, report card
  runs/faults/             # injected clips, labels, results.json (dev/test, severity)
  runs/benchmark/          # per-arm and ablation results
  runs/survey/             # failure share + quotes
```

**Contracts.** `storyboard.json`: brief, aspect, scenes with `id`, `duration_s`, `script_line`, `source` (`footage | animation | model`), `visual_prompt`, and a `caption` box (`text`, `x`, `y`, `w`, `h`, `font_px`, `color`, `scrim`). `audit_vN.json`: per scene the Layer 1 values, defect list and severities, plus `score`, `all_pass`, `cost`. Decision trace as in 6.3. Run manifest: config hash, source and model ids, seeds, brief, timestamps, total cost. All values come from real runs; none are filled by hand.

**Orchestrator**
```python
storyboard = make_storyboard(brief)
clips = await prepare_clips(storyboard, route)             # cached
props = build_props(storyboard, clips)
for rnd in range(1, MAX_ITERS + 1):
    video = render(props, out=f"runs/{rid}/v{rnd}.mp4")
    audit = run_layer1(storyboard, clips, video)           # observe (deterministic)
    save(f"runs/{rid}/audit_v{rnd}.json", audit)
    if audit.all_pass or only_accepted(audit) or budget_exhausted(): break
    for defect in audit.defects:
        d = director(defect, policy, budget)               # decide: patch|accept|escalate|reroll
        trace = act_verify(d, props, clips)                # act one rung; verify target + ALL scenes
        props, clips = commit_or_rollback(trace, props, clips)
        log(trace)
export(video)
```

**Stack:** Python (asyncio, OpenCV, NumPy, Pillow) and `ffmpeg`. Overlays with `ffmpeg` and Pillow so caption box and contrast are exact. Remotion only if its smoke test already works and its licence is cleared for teams of 4 or more **[UNVERIFIED]**. One LLM key with structured JSON output **[UNVERIFIED which key]**.

**Quality bars:** unit tests for every gate, every director decision and the guard rollback; every generation and render cached; secrets only in `.env`; git history checked before pushing; **a fresh clone replays the committed run with zero keys.**

---

## 11. The clock (IST)

**Before 3:00 PM (setup only unless organizers confirm pre-written code is allowed)**
- Send the organizer questions (section 14); re-read the live event page.
- Create the empty repo with `.env.example` and `.gitignore`.
- Smoke-test `ffmpeg`, OpenCV and the LLM key.
- Credit hunt (section 8); generate one test clip if you can.
- Collect **8 to 12 clean clips**; pick **3 to 4 bright-background briefs**.
- Collect **5 real answers** for the problem section.
- If time is short, a second person can finish clips and quotes during 3:00 to 3:10 and while the pipeline is built.

| Time | Work | Exit criterion | Tier |
|---|---|---|---|
| 3:00 to 3:10 | **Gate 1:** Route G or F; write it in the README | Route chosen | 0 |
| 3:10 to 4:05 | Pipeline: brief and footage to `v1.mp4` with captions | `v1.mp4` renders end to end | 0 |
| 4:05 to 4:35 | Layer 1 gates 1 to 4 in table order (contrast, margin, dead frame, words per second), each with a unit test | A known-bad caption flagged with the correct ratio | 0 |
| 4:35 to 5:15 | **`director.py` + `harness.py` + `repair.py` (40 minutes):** policy table, ladders, verify-or-rollback, guard, traces, guard-rollback test | A failing scene heals; a bad repair is rolled back; a marginal one is accepted; all traced | 0 |
| **5:15** | **LOCK THE LOOP. Freeze features. Commit and push. Start recording raw screen footage of real runs.** | | |
| 5:15 to 5:40 | Fault injection run: 3 severity levels, labelled interaction cases, dev/test results | `runs/faults/results.json` | 0 |
| 5:40 to 6:05 | Arms and ablation (minimum: A, B, C1, C2) over cached footage; survey numbers | `runs/benchmark/`, `runs/survey/` | 0 |
| 6:05 to 6:20 | README with real results and status table; commit `runs/demo/`; fresh-clone test | Replay works on a clean clone, no keys | 0 |
| 6:20 to 6:50 | **Video, 30 minutes:** edit, burned-in captions, `transcript.txt`, `DESCRIPTION.md` | Final video plays on another device | 0 |
| **6:50** | **Submit** repo and video links; open both in a private window or on another device | Both links open | 0 |
| 6:50 to 7:00 | Buffer for fixes | | |

**Second person, from 3:10:** clean clips and labels, a first `inject_faults.py` against a stub gate, test scaffolding, the replay page and the README skeleton. This turns 5:15 to 5:40 into a run, not a build.

**In parallel after the lock (only with extra people):** vision critic with calibration, `FLICKER`, `GRADE_CLIP`, `CONTINUITY` and best-of-3 on Route G. **Tier 1 never takes time from the benchmark, README or video.**

**Cut order if behind**
1. Tier 1 (critic, grade clip, continuity, best-of-3).
2. Fuller versions in section 7: severity levels 5 to 3, ablation down to C1 vs C2, extra briefs.
3. Dashboard polish, then `FLICKER`.

**Never cut:** Layer 1 audit, director policy, verify-or-rollback loop with guard, held-out fault-injection numbers, minimum ablation (C1 vs C2), README, committed demo run, demo video. If the real deadline or extra time differs, keep the order and spend any surplus on Tier 1.

**Roles.** One person: table order, skip all Tier 1 and `FLICKER`. Two: A pipeline, gates, director, harness; B injection, benchmark, README, video. Three or four: add critic and Route G, replay page and video edit.

Commit early and often. A half-working repo that exists beats a perfect one that is not pushed.

---

## 12. The 90-second demo video

No presenter and no Q&A: **on-screen text carries the insight and the depth.** Burn in captions and key claims; ship `transcript.txt`. Look: dark mission-control UI, one display font, a monospace trace that types itself out, red and green paired with icons and labels, soft tick and whoosh, waits speed-ramped and labelled "2x".

| Act | Time | Visual | On-screen text |
|---|---|---|---|
| Why | 0 to 15 s | A real caption vanishing over bright footage, ratio on screen; one real quote | "Most videos ship with this. Nobody checks." |
| How | 15 to 55 s | Observe: scanner sweeps frames, FAIL with the real ratio. **The model proposes a shorter caption; code re-measures it.** Decide: director log with reason. Act: scrim fades in. Verify: all scenes re-audited. **A repair rolled back** (labelled if injected). Trace lines for one **accepted** and one **escalated** case. | "The model proposes. The harness decides." |
| Proof | 55 to 90 s | Report card; v1 vs v2 split screen; held-out detector scoreboard with n; arms and ablation bars (unverified vs verified repairs); cost per fix; end card with the GitHub URL | "Generate. Inspect. Reshoot." |

**Rules:** show at least one uncut real run with its real runtime; a cached real run is fine for clean takes; every number exists in `runs/`; injected cases are labelled on screen; end on the repo URL. Optional: a 3-minute technical cut.

---

## 13. README checklist

- [ ] One-sentence claim (section 1), tagline, demo video link, one GIF of the heal-and-rollback moment
- [ ] **Top of README: three links, one per rubric criterion**, each landing on its proof
- [ ] Sections named after the rubric: **Working product, Problem insight, Depth of execution**
- [ ] Problem in 5 lines with measured failure share and real quotes
- [ ] Harness-component table, the model-vs-harness table and the loop diagram (section 3)
- [ ] Results from `runs/`: held-out precision, recall, false alarms; severity results; arms and ablation table (C1 vs C2 called out); cost per fixed defect; **n stated everywhere; injected cases labelled**
- [ ] **Status table** (below)
- [ ] Defect table with thresholds and ladders; `config.yaml`
- [ ] Quickstart: `pytest`; replay with no keys; run live with keys
- [ ] Honest limits: critic less exact than math; accepted defects count as shipped; what was not verified
- [ ] "What's next": the creator wizard, story research, grade presets, sound and posting plan (clearly marked not built)
- [ ] `transcript.txt`, `DESCRIPTION.md`, burned-in video captions
- [ ] `.env.example` only; git history checked for keys; team names; licence
- [ ] Both links tested from a private window and another device

| Component | Fully built / thin / not built | Evidence |
|---|---|---|
| Pipeline brief to v1 | | |
| Layer 1 gates (list which) | | `tests/` |
| Director policy | | traces |
| Verify-or-rollback + guard | | guard test |
| Escalation | | `runs/demo/` |
| Fault injection (dev/test, severity) | | `runs/faults/` |
| Arms + ablation (list variants run) | | `runs/benchmark/` |
| Vision critic | | |
| Route G (number of generated clips) | | |

---

## 14. Risks, unverified items, organizer questions

| Risk | Mitigation |
|---|---|
| "Where is the video generation?" | Try Route G before 3:00; else state Route F plainly, show the source slot |
| "Where is the AI agent?" | Model-vs-harness table; the caption-trim moment in the demo |
| No video key | Route F default; proof stack needs no paid model |
| Schedule overrun | 40 min for director and guard; second person pre-builds injection; shrink-first evidence |
| Integration breakage | Smoke-test every tool before 3 PM; pipeline first |
| No natural failure on camera | Bright footage plus injected faults with known labels; never fake |
| Rollback or escalation never occurs naturally | Labelled injected interaction cases; mark "injected" |
| Circular proof | Dev/test split by clip; thresholds frozen before test |
| Small n | State n; many injected instances; severity levels; no significance claims |
| Always-on scrim looks sufficient | Arm B measured honestly; report if it wins a metric |
| Director accepts too much | Accepted defects count as shipped; band tuned on dev only |
| Critic unreliable | Calibrate; code decides; critic never blocks alone |
| Judges cannot run the repo | Committed demo run, keyless replay, fresh-clone test |
| Video not finished | 30 minutes reserved; recording starts at the lock |
| Submission link fails | Submit by 6:50; test on another device |
| Keys in git | `.gitignore`; check history before pushing |
| Scope creep | Tiers, cut order, no wizard, no gallery |

**Verified (event page, as of 2 Dec 2026):** date, time, venue, eligibility, three tracks, three equal criteria.

**Unverified:** submission format and whether the video is hosted or uploaded; video length limit; pre-written code allowed; judges; partner credits; extra time beyond four hours; fal prices, latency, parameters and free-tier limits; stock footage licence; competitor claims; Remotion licence; local render speed; name collisions for "Reshoot". Ignore any "9.x/10" scores from earlier model-written research.

**Ask the organizers before 3 PM**
1. Exact submission format and deadline: repo and video links, or an upload? Video length limit? Must the repo be public?
2. Is pre-written code allowed, or must everything be written during the event?
3. Are API credits or keys provided, and which tools are allowed?
4. Team size limit, and who are the judges?

**Fallback:** if the video stack fails early, stay on Route F with the same harness and proof stack. Only if the whole video track proves unworkable, switch to the Track 02 "Receipts" citation-audit harness (claims with machine-checked quotes and numbers: deterministic gate, dual-angle search, harness-off vs harness-on proof with precision and recall against hand-labelled claims), and **decide by 4:00 PM, not later.**

---

## Sources
- Event: https://buildathon.cohesivity.app/ (read today)
- MiniMax H3 Max on fal: https://fal.ai/minimax-h3-max (not re-checked)
- Anthropic, harness design for long-running apps: https://anthropic.com/engineering/harness-design-long-running-apps
- Anthropic, scaling managed agents: https://anthropic.com/engineering/managed-agents
- Claude, agent harness design patterns: https://claude.com/resources/articles/harnessing-claudes-intelligence
