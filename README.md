# Reshoot

**Generate. Inspect. Reshoot.** · `roadtoycmu`

> **Live link:** https://sudhir-yadav28.github.io/Teen-tigada-rty/dashboard/index.html?run=runs/demo&proof=runs/benchmark _(slot: goes live when GitHub Pages is on and `runs/demo` is merged)_
> **Demo video (1 to 2 min):** _(slot: link added after H8)_
> **One-command run, no keys:** `bash scripts/bootstrap.sh && .venv/bin/python run.py replay runs/demo`

**What it does, in one line:** Reshoot is a harness around a video source. It assembles a short video, **inspects its own footage with measured checks**, **decides per defect what to do** (patch, accept, escalate, reroll), **repairs only the broken scene**, and **verifies every repair before keeping it**.

**Track:** 03 · Video generation (harness for video generation) · **Team Teen Tigada:** Avi Gupta (engine), Vinamra Jan (experience), Sudhir Yadav (evidence)

| Rubric | Where the proof is |
|---|---|
| **Working product** | [Live replay](#working-product) · `runs/demo/` · `python run.py replay runs/demo` |
| **Problem insight** | [Problem insight](#problem-insight) · arm A in `runs/benchmark/` |
| **Depth of execution** | [Depth: measured results](#depth-of-execution) · `runs/faults/` · `runs/benchmark/` · `tests/` |

---

## Working product

<!-- TABLE:demo -->
_Not measured yet: no real result in `runs/demo/run.json`. This slot fills itself when `python run.py ... --out runs/demo` has run._
<!-- /TABLE:demo -->

Open the replay offline: `python run.py replay runs/demo` (no keys, no network). The dashboard shows the report card, a v1/v2 filmstrip with measured contrast ratios, and the harness trace (observe, decide, act, verify) one record at a time.

## Problem insight

**Who:** founders, small teams and student creators who make launch videos, demo clips and reels, with AI tools or their own footage, and have nobody to review the result.

**What goes wrong:** captions drawn in code vanish on bright backgrounds, run off the edge or flash by too fast. Footage has black frames or freezes. One bad scene means redoing the whole video.

**Why it happens:** the tool that makes the shot, the tool that adds the text and the person who reviews are three blind steps. Nothing measures the rendered frames against a standard, so the human eye is the only gate. "It rendered" does not mean "it is good."

**Why it needs an agent, not a filter:** fixing a defect can break something else. A scrim fixes contrast but can crush the blacks, and moving a caption fixes contrast but can clip the margin. Doing this well needs a loop that observes, decides per defect, acts, **re-checks every scene**, and rolls back what got worse. That loop is the harness.

**What we measured, and what we did not:** we did not survey creators during the event, so we quote nobody and make no claim about how often people redo videos. The failure evidence here is measured: how many v1 defects real footage produces when shipped unchecked is in the arms table below (arm A).

## How the harness works

| Part | In Reshoot | Where |
|---|---|---|
| **Tools** | Deterministic Layer 1 sensors (WCAG contrast on the clean plate, safe margin, dead and frozen frames, words per second), typed repair rungs (scrim, flip colour, move, shrink, trim words), Pillow caption renderer, ffmpeg encoder | `audit_l1.py`, `repair.py`, `assemble.py` |
| **Memory** | Run manifest, per-round audits, a decision trace per repair attempt, an LLM response cache keyed by (model, prompt, inputs), and `tried_rungs` so a failed rung is never repeated | `runs/<id>/run.json`, `cache/` |
| **Loop** | observe, then decide, act, verify, and commit or roll back, until all pass, only accepted defects remain, or a cap is hit | `harness.py` |
| **Guardrails** | A rule-based director (the model may phrase a reason, never change a decision), a regression guard that re-audits **every** scene after each repair, round and cost caps, escalation to a human, and a human gate before anything spends money or publishes | `director.py`, `config.yaml` |

```
brief (+ footage) -> STORYBOARD (LLM -> typed JSON, schema-checked) -> ASSEMBLE v1
  -> OBSERVE (Layer 1, no LLM) -> DECIDE (policy table) -> ACT (one rung, one scene)
  -> VERIFY (target improved AND no scene regressed) -> commit | rollback -> next rung | escalate
```

**The model proposes. The harness decides.**

## Depth of execution

All numbers below are generated from `runs/` by `evidence/make_readme_tables.py`. None are typed by hand. Every fault is **injected and labelled**. n is given beside every number.

### Detector accuracy on labelled faults (dev and held-out test, split by clip)

<!-- TABLE:detectors -->
_Not measured yet: no real result in `runs/benchmark/proof.json`. This slot fills itself when `python benchmark.py --engine real` has run._
<!-- /TABLE:detectors -->

### Detection by severity

<!-- TABLE:severity -->
_Not measured yet: no real result in `runs/benchmark/proof.json`. This slot fills itself when `python benchmark.py --engine real` has run._
<!-- /TABLE:severity -->

### Arms and ablation on the same cached footage

<!-- TABLE:arms -->
_Not measured yet: no real result in `runs/benchmark/proof.json`. This slot fills itself when `python benchmark.py --engine real` has run._
<!-- /TABLE:arms -->

Accepted defects count as shipped. "Good scenes changed" counts scenes with no v1 defect that the arm altered anyway.

### Labelled interaction cases (guard and rollback exercised on purpose)

<!-- TABLE:cases -->
_Not measured yet: no real result in `runs/benchmark/proof.json`. This slot fills itself when `python benchmark.py --engine real` has run._
<!-- /TABLE:cases -->

Footage: 10 single-shot segments (6 s each) of public-domain NASA video, bright (snow, sky, Earth from orbit) and dark (night launch pads), listed with source URL and cut point in `runs/faults/footage_sources.json`. Re-run everything: `python evidence/fetch_footage.py`, `python inject_faults.py --all --footage runs/_work/footage`, then `python benchmark.py --engine real` (dev), and after thresholds are frozen `python benchmark.py --engine real --frozen` (the test split is scored once).

## How we checked it for bias

Reshoot scores **videos, never people**. `tests/evidence/test_no_person_attributes.py` checks this in two ways:

1. **Static check:** no sensor, director, repair or evidence module loads a face, person, age or gender model, and none reads a trait of a person (gender, skin tone, age, caste, religion, region, race).
2. **Behaviour check:** the same caption defect is placed on footage whose subject has eight different skin-tone-like and clothing colours in different positions. The verdict (flagged or not, measured ratio, defect list) must be identical for all of them. It is, because the sensors read only the pixels under the caption box, box geometry, text length and frame-to-frame change.

Run it: `python -m pytest -q tests/evidence/test_no_person_attributes.py`. It runs against the real engine when it is present, otherwise against the stub.

**Other ethics guardrails:** no scraping and no personal data (benchmark footage is public-domain NASA video, sources in `runs/faults/footage_sources.json`); the agent asks a human before anything that spends money or publishes; injected faults are labelled everywhere; when unsure, the harness escalates instead of exporting a false pass.

## How to run it

```bash
bash scripts/bootstrap.sh            # makes .venv, installs requirements, Playwright Chromium
source .venv/bin/activate            # Windows Git Bash: source .venv/Scripts/activate
python run.py replay runs/demo       # keyless replay in the dashboard
python -m pytest -q                  # all tests
python evidence/fetch_footage.py     # re-fetch the 10 public-domain NASA clip segments (runs/_work/footage)
python inject_faults.py --all --footage runs/_work/footage   # rebuild the labelled faults
python benchmark.py --engine real    # detectors, severity, arms, cases -> runs/benchmark/proof.json
```
A live run needs an LLM key in `.env` (see `.env.example`): `python run.py "<brief>" --footage a.mp4 b.mp4 c.mp4`.

## Status (honest)

| Component | Built / thin / not built | Evidence |
|---|---|---|
| Pipeline brief to v1 | _(fills at M2)_ | `runs/demo/` |
| Layer 1 gates | _(fills at M2)_ | `tests/engine/` |
| Director policy | _(fills at M2)_ | traces in `runs/demo/` |
| Verify-or-rollback + guard | _(fills at M2)_ | guard test |
| Escalation | _(fills at M2)_ | `runs/demo/` |
| Fault injection (5 faults x 3 severities, dev/test by clip, 2 interaction cases) | built | `inject_faults.py`, `tests/evidence/` |
| Benchmark: detectors, severity, arms A/B/C1/C2 | built (real numbers after M2) | `benchmark.py`, `runs/benchmark/` |
| Vision critic (Tier 1) | not built | |
| Route G (generated clips) | _(H1 decision)_ | |

## Related open-source work we looked at

We skimmed these on the day. We claim only what their public pages say:
- [VBench](https://arxiv.org/pdf/2311.17982) scores generative video models with automatic metrics. It is a benchmark, not a repair loop.
- [VideoGen-Eval](https://arxiv.org/html/2503.23452v1) is an agent-based evaluator for generated video.
- [VAHBench](https://arxiv.org/pdf/2611.20535) benchmarks harnesses for agentic long-video generation.
- [OpenEdit by VEED](https://www.veed.io/learn/openedit-by-veed) and [OpenMontage](https://github.com/badgids/OpenMontage) are agent-driven editing pipelines.

Reshoot is different in its narrow focus: it publishes re-runnable detector accuracy on labelled, held-out faults, and it keeps a repair only after re-checking every scene.

## Libraries and models used

Footage: NASA Image and Video Library (public domain, no endorsement implied). Python, NumPy, OpenCV (decode), Pillow (captions, with the bundled DejaVu font), ffmpeg/libx264 (encode), jsonschema, PyYAML, pytest, Playwright (dashboard checks), the Anthropic SDK for the storyboard LLM (model ids are recorded in each run's `manifest.models`).

## Disclosure

The planning kit was written **before** the event: the plan, PRD, JSON contracts, ownership rules, helper scripts, role prompts and **fake fixtures** (`fixtures/`, marked `"fixture": true`; the dashboard shows a FIXTURE ribbon). All product code and every result in `runs/` were built during the event, 2 Dec 2026, 15:00 to 19:00 IST. Fixture and stub numbers never appear in this README or the video.

## What's next (not built)

Creator wizard, story research, grade presets, sound and posting plan, vision critic for drift and continuity.

## License

See `LICENSE`.
