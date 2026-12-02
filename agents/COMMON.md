# Reelsmith: what every agent must know (read after docs/PLAN.md)

Deadline 19:00 IST. Demo first, polish later. The live link is a STATIC site on GitHub Pages:
https://sudhir-yadav28.github.io/Teen-tigada-rty/site/  (EXPERIENCE builds it into `site/` and commits it).

## Interfaces (frozen)
- `shared/reel.ts`: zod schemas + types for reel.json, Defect, PatchStep, StageLog. Import from there, never redefine.
- `harness/` (EVIDENCE, Sudhir), browser-safe (no node imports) unless the file name says node:
  - `gateStage(stage, reel, ctx?) => Defect[]`   deterministic checks per stage (harness/gates.ts)
  - `runStageLoop(stage, reel, ctx?) => { reel, log: StageLog }`   gate -> typed patch -> re-gate ALL -> commit/rollback, max 3 tries (harness/loop.ts)
  - `GRADES`, `recommendGrade(genre, mood)`, `gradeToCss(grade)`, `gradeToFfmpeg(grade)` (harness/grades.ts)
  - `contrastRatio`, `captionContrast(image, caption, scrim)` on raw RGBA {width,height,data} (harness/pixels.ts)
  - node only: `auditStill(pngPath, caption)` (sharp), `writeStageLog(log)` to runs/<run_id>/<stage>_vN.json (harness/node.ts)
- `runs/demo/<run_id>/reel.json` + stage logs + stills + reel.mp4: the committed real run the site replays (ENGINE writes).
- LLM: no key. Stage outputs (ideas, story, vibe, refs, scene props, sound, captions, post) are written as JSON into `cache/<genre>/<stage>.json` by the Claude Code agent during the build, marked cached. The harness still gates and patches them for real.

## Libraries (list them in the README, the brief requires it; mention no other projects or companies anywhere)
Remotion, React, Vite, zod, sharp, FFmpeg, Express, Vitest, TypeScript.
