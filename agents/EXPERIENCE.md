# EXPERIENCE (Vinamra): the 8-stage wizard, grade preview, demo video. Branch vinamra-reelsmith.
Read docs/PLAN.md, agents/COMMON.md, shared/reel.ts. Own only: app/ site/ video/ tests/experience/.
1. app/: Vite + React wizard, one screen per stage with a progress rail; approve / edit / re-roll. Each stage shows the harness result from its StageLog: checks, defects with real measured numbers, the patch before and after, score.
2. Stage 4: 8 grade thumbnails of the same frame, recommended one first (recommendGrade), live switch with gradeToCss (no re-render).
3. Stage 6: scene stills; clicking a scene edits its caption; on edit call runStageLoop("scenes", reel) in the browser and show the re-audit of ALL scenes.
4. Static build to `site/` (vite build --base ./) that replays runs/demo/<id>/ with no server and no key. Live link: https://sudhir-yadav28.github.io/Teen-tigada-rty/site/
5. Demo video (90 s, plan section 9) into video/, real run only.
