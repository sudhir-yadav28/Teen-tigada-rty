# Interface design brief (the EXPERIENCE role builds this; the demo video shows it)

**Subject:** a harness that inspects AI-made video. **Audience:** hackathon judges watching a 90 s screen recording, and builders reading the repo. **Primary job of the page:** make one idea legible in seconds: *it measured the footage, decided, repaired one scene, checked everything, and kept or reverted the change.*

## Concept: the editing bay's proof sheet

Reshoot is a film crew. The page borrows the vocabulary of a **contact sheet and grease-pencil review**, not generic dashboard chrome. Scenes sit on a **filmstrip**; failures are marked the way an editor circles a bad frame on a proof; repairs wipe in; the decision log reads like a crew's call sheet. No cards-in-a-grid, no gradient washes.

**The one memorable moment (spend boldness here, keep the rest quiet):** the *scan and mark*. A thin playhead sweeps a frame; where contrast fails, a hand-drawn red grease-pencil ring closes around the caption with the measured ratio written beside it; then the repair wipes in and the ring turns into a green tick only after the **verify** line prints "all scenes re-audited". Everything else is still.

## Tokens (starting values; adjust only with a reason, and validate chart colours)

- **Colour**
  - `bay` #121519 (deep blue-slate background, not pure black)
  - `bay-raised` #1A1F26 (panels)
  - `ink` #E8EAED (primary text), `ink-dim` #9AA3AE (secondary text)
  - `mark-fail` #FF5D5D (grease-pencil red, always paired with an icon and the word FAIL)
  - `mark-pass` #4FD1A1 (verified, paired with a tick and the word VERIFIED)
  - `mark-accept` #F2B84B (accepted marginal, paired with a half-circle icon and the word ACCEPTED)
  - `mark-escalate` #7AA2FF (needs human review, paired with a hand icon and the word ESCALATED)
  - Avoid the usual generated-page look: no cream-and-terracotta, no black plus single neon accent, no repeated identical rounded cards, no tracked-out all-caps eyebrow on every heading.
- **Type** (bundle `.woff2` files in `dashboard/fonts/`; no CDN)
  - Display and UI: a characterful grotesque with real weight range (for example Bricolage Grotesque), used large and tight for the claim and the ratio numbers.
  - Trace and numbers: a clean mono (for example JetBrains Mono) used only where the content really is log output or measured values.
  - Sentence case everywhere. No all-caps labels except the four outcome words, which are status stamps.
  - Line length under 80 characters; clear scale (for example 14, 16, 20, 28, 48, 96 px).
- **Shape and spacing:** 8 px base grid; square-ish frames with a thin sprocket-hole edge on the filmstrip only; radii vary by role (frames 2 px, chips fully round, panels 10 px). No shared soft grey drop shadow.
- **Motion:** only the scan-and-mark moment, the v1 to v2 wipe, and trace lines typing in. Everything answers a person's keypress in record mode. `prefers-reduced-motion` shows final states instantly, **except with `?record=1`, which ignores it** so the scan-and-mark moment still animates in the video.

## Layout (1920x1080 stage)

```
+--------------------------------------------------------------------------+
| Reshoot   "brief"            route F   score 0.5 -> 0.9   shipped 1   $0 |  report card
+-------------------------------------------+------------------------------+
|  FILMSTRIP  [ s1 ][ s2 ][ s3 ]            |  HARNESS TRACE               |
|  big frame with caption box + ratio       |  round 1 / s2 / LOW_CONTRAST |
|  v1 | drag split | v2                     |  observe  1.8:1 vs 4.5:1     |
|  grease-pencil marks on failing frames    |  decide   patch: scrim       |
|                                           |  act      scrim 0 -> 0.45    |
|                                           |  verify   all scenes green   |
|                                           |  [VERIFIED]                  |
+-------------------------------------------+------------------------------+
| tabs:  Run   |   Proof (detector scoreboard, severity curve, arms bars)  |
+--------------------------------------------------------------------------+
```
The capital letters in this wireframe (FILMSTRIP, HARNESS TRACE, VERIFIED) only label positions. Real UI text is sentence case; only the four outcome stamps are all caps.
Alignment: left-aligned text, numbers right-aligned in tables, the big ratio set in the display face and anchored to the caption box it measures.

## States to design explicitly
Empty (no run loaded: say what to do: "Open a run folder or add ?run=runs/demo"), FIXTURE (diagonal ribbon), running/replaying, all pass, accepted marginal (amber, counts as shipped, says so), rolled back (shows the new defect that caused it), escalated (blue, "Needs human review", with the reason), injected (small tag on any injected trace line), error (what failed and the fix).

## Charts (Proof tab) follow the dataviz skill
- **Detector scoreboard:** table with precision, recall, false alarms, n, dev and test in separate columns.
- **Severity curve:** line, x = fault severity, y = share caught, one line per detector, direct labels, hover tooltip with n.
- **Arms and ablation:** horizontal bars of defects shipped (including accepted) per arm; C1 vs C2 emphasised by position and label, not by loud colour. Each bar has its n.
- Categorical colours must pass the dataviz skill's own `validate_palette.js` (it ships with the skill, not this repo; if it is not found, compute the WCAG ratios and print them) in dark mode against `bay-raised`; status colours stay reserved for statuses and never become series colours. Provide a table view for every chart. Legend present for 2 or more series.

## Copy
Short, plain, active. "Caption is hard to read here: 1.8:1, needs 4.5:1." "Scrim added. All 3 scenes re-checked." "Reverted: moving the caption clipped the edge." "Needs human review: no repair passed within 3 rounds." Errors say what happened and what to do. Same words everywhere for the same action.

## Quality floor
Responsive down to 1280 px wide (the stage scales), keyboard focus visible, text contrast at least 4.5:1 (the product must pass its own audit), no layout shift while the trace types in.
