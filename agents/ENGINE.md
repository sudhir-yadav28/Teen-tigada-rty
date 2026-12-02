# ENGINE (Avi): Remotion scenes, rendering, orchestrator. Branch avi-reelsmith.
Read docs/PLAN.md, agents/COMMON.md, shared/reel.ts. Own only: remotion/ server/ cache/ runs/demo/ tests/engine/.
1. remotion/: `index.ts` registers a 1080x1920 30fps `Reel` composition and one `Scene` composition. Templates (props only, LLM never writes React): kinetic_headline, split_text, big_number, gradient_shapes, chat_bubbles, image_zoom, footage. Each draws its Scene.caption box exactly (x,y,w,h fractions, font_px, color, scrim) and applies the grade with `gradeToCss` from harness/grades.ts.
2. cache/<genre>/<stage>.json for 3 genres (startup-story, travel, tech-explainer): write the stage outputs yourself (no LLM key), real source URLs only, mark cached. Include at least one bright-background scene so LOW_CONTRAST fails naturally.
3. server/index.ts (Express, localhost) + a CLI `npx tsx server/make_run.ts <genre> --out runs/demo/<id>`: for each stage load cache -> `runStageLoop` -> writeStageLog; stage 6 renders stills with @remotion/renderer renderStill and gates them with auditStill; final renders reel.mp4 and re-audits.
4. Commit one finished run in runs/demo/<id>/ (reel.json, logs, stills, reel.mp4). The site replays it.
Sync with bash scripts/sync.sh; open a PR with bash scripts/open_pr.sh as soon as stills render.
