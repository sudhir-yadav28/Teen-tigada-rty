# Reelsmith — End-to-End Reel Maker Harness (Track 03 Build Plan)

Dec 2, 2026 · @Vinamra Jain

Reelsmith is an 8-stage wizard that takes a creator from "what genre?" to a finished reel plus a posting plan, and a harness checks every stage's output before the creator sees it. It needs no paid video model: scenes are Remotion animations, Claude-built frames, and the creator's own footage edited with ffmpeg.

## 1. The pivot from Reshoot

The old plan assumed a paid fal.ai key for generated B-roll. You have none, so the product shifts from "fix generated clips" to "guide a creator through the whole reel, with quality gates at every step". The audit-and-patch idea survives, and it now runs inside each stage.

| Topic | Reshoot (old) | Reelsmith (new) |
| --- | --- | --- |
| Visual source | MiniMax H3 Max clips on fal.ai | Remotion scene components written by Claude, plus the creator's uploaded footage |
| Input | One text brief | Genre pick, then researched story ideas, then a locked story |
| Scope | Generate, audit, patch | Ideate, style, references, scenes, sound, captions, posting plan |
| Where the harness sits | One loop at the end | A gate after every stage, plus a final render audit |
| Money needed | About $25 of API credit | $0 for video; one LLM key |

**One-line pitch:** "Reelsmith won't let a reel move forward until it passes its own checks."

## Fit to the three judging criteria

- **Working product:** a creator clicks through all 8 stages and downloads a real reel. The wizard is the core workflow shown in the demo.
- **Problem insight:** creators juggle separate tools for ideas, references, editing, music and captions, and nothing checks the result against what makes a reel work: hook in the first second, readable captions, pacing, beat sync. We will measure how often an unchecked draft fails these checks, from our own runs, and show only that number.
- **Depth of execution:** the hardest part is turning "is this a good reel?" into measurable defects with fixed repairs (section 7).

## 2. Harness engineering, in plain words

A harness is the code around the model that decides what the model may do, checks what it did, and sends it back when it is wrong. The model proposes; the harness disposes. Without one, an LLM wizard just chats; with one, each stage produces a checked, structured result.

Four parts, and where each lives in Reelsmith:

| Harness part | What it means here | Example |
| --- | --- | --- |
| Typed contract | Every stage outputs JSON against a schema, never free text | Story ideas must have a hook line, 3 beats, and a payoff |
| Deterministic gate | Plain code checks, no LLM | Hook is under 12 words; caption contrast at least 4.5:1; scene lengths add up to the reel length |
| Critic | A second LLM pass scores what code cannot | Does this hook match the genre's proven pattern? |
| Typed patch and bounded loop | A failed check triggers a fixed repair, max 3 tries | Low contrast: add a dark scrim; hook too long: trim to N words |

**How this meets the Track 03 theme.** The track asks for a harness that takes a brief through generation, review and refinement. Each Reelsmith stage runs that exact loop: generate options, review them against the gate and critic, refine, then let the creator approve. The creator's approval is the last gate, so the human stays in charge.

**Every run is logged** to `runs/` as JSON (inputs, gate results, patches, scores). Any number shown in the demo must come from there.

## 3. The 8-stage wizard

&#91;embedded content: reel wizard · 8 gated stages\]

The creator moves left to right and top to bottom, approving each stage. Stage 4 now carries the colour grade, and stage 6 lets them edit any single scene without re-rendering the rest. Section 4 spells out each gate.

## 4. Harness spec per stage

Every stage follows the same pattern: the LLM proposes typed JSON, code gates it, a critic scores what code cannot, a fixed patch repairs a failure, and the creator approves. Thresholds are starting values and live in one config file.

| # | Stage | Typed output | Deterministic gate (no LLM) | Critic (LLM) | Patch on failure |
| --- | --- | --- | --- | --- | --- |
| 1 | Genre | `genre` enum | Value is in the supported list | none | Re-prompt |
| 2 | Story ideas | 5 ideas: hook, 3 beats, payoff, sources | Hook at most 12 words; beats sum to target length (15 to 30 s); at least 1 source URL per idea | Hook strength against the genre pattern | Rewrite hook; re-research |
| 3 | Story lock | `story.json` | All fields present; frozen after approval | none | Ask the creator to fill gaps |
| 4 | Vibe and colour grade | palette, fonts, motion style, cuts per 10 s, grade preset | Every text/background pair at least 4.5:1; fonts from allowed list; graded frames keep shadows and highlights unclipped | Does the preset match the story mood? | Nudge palette lightness |
| 5 | References | 3 or more search queries and links per scene, plus creator uploads | Each query carries the preset keywords; link format valid | Do queries fit the scene? | Rewrite queries |
| 6 | Scene frames | one still per scene, rendered by Remotion | Caption contrast, 5% safe margin, text fits its box | Does the frame match the script line? | Scrim, shrink, reflow, or regenerate that scene only |
| 7 | Sound | mood, BPM, beat grid, cut times | Every cut within 80 ms of a beat (tunable) | Does the mood fit the story? | Snap cuts to the nearest beat |
| 8 | Captions and posting plan | timed captions, post copy, hashtags, engagement plan | Words per second at most 3; caption length and hashtag count within platform limits | Is the plan specific to this story? | Trim copy; regenerate plan |
| Final | Render audit | `reel.mp4` | Dead or frozen frames; every scene re-checked after any patch | none | Re-render the failing scene |

**Scene editing (stage 6).** The creator can click any scene, edit its text or style, or ask for a new take. Only that scene re-renders; the harness then re-audits all scenes, so one fix cannot silently break another.

### Colour grade presets (stage 4)

Once the story and genre are locked, the harness recommends one grade and offers the rest. The creator flips between them live and the preview updates instantly, with no re-render.

| Preset | Look | Suits |
| --- | --- | --- |
| Cinematic teal and orange | Cool shadows, warm skin and highlights, firm contrast | Drama, story-driven, startup journeys |
| Golden hour | Warm, soft, lifted blacks | Travel, memories, lifestyle |
| Clean and bright | Neutral white balance, crisp, high key | Education, tech explainers, product |
| Moody dark | Deep blacks, muted colour, strong contrast | Thriller, motivation, mystery |
| Pastel soft | Low contrast, light desaturated tones | Fashion, food, aesthetic edits |
| Retro film | Faded blacks, warm cast, light grain | Nostalgia, Bollywood-era themes |
| Black and white | High-contrast monochrome | Emotional, documentary, quotes |
| Neon night | Saturated magenta and cyan, dark base | Gaming, music, night-life, tech |

**How the recommendation works.** A fixed table maps genre and mood to a default preset; the LLM may override it, but must give a one-line reason, and the UI shows both. The creator always sees the recommended grade first, then the alternatives as thumbnails of the same frame.

**How it is applied.** A preset is a small JSON of parameters (exposure, contrast, saturation, temperature, tint, fade, vignette, grain). The preview applies them as CSS or SVG filters in the browser, and the final render applies the same parameters through `ffmpeg` filters, so what the creator sees is what exports. It works on both animated scenes and uploaded footage. Exact parameter values are tuned by eye during the build.

**Why this is part of the harness.** Grading changes the background behind captions, so the gate re-measures caption contrast after the grade. It also checks that shadows and highlights are not crushed or blown out. On failure the patch softens contrast or lifts shadows first, then adds a caption scrim.

## 5. Making scenes without a video model

There are two visual routes, and a reel can mix them scene by scene. Both end up as the same Remotion composition, so the same audit works on both.

**Route A: animated reels (no footage needed).** Claude picks from a small library of scene templates and fills in JSON props. Templates to build first: kinetic headline, split-screen text, image with slow zoom, big-number counter, gradient background with shapes, chat-bubble scene. The LLM edits props only and never writes raw React during the loop. Writing the template library is done once, before the harness runs. A Remotion agent skill may exist for this **\[UNVERIFIED: check before relying on it\]**.

**Route B: the creator's live footage.** The creator uploads a clip and the harness edits it:

1. `ffprobe` reads length, resolution, and frame rate.
2. `ffmpeg silencedetect` finds dead air; scene detection finds natural cuts.
3. Optional speech-to-text produces word timings for captions **\[UNVERIFIED: pick a model that runs on your laptops, or use an API key you already have\]**.
4. Claude proposes a cut list as JSON: trims, speed-ups, 9:16 crop, caption positions.
5. Remotion renders the cut list with captions on top; the audit then runs on the result.

**References (stage 5).** We do not scrape Pinterest: it needs login and its terms forbid it **\[UNVERIFIED: confirm\]**, and the sandbox network is restricted anyway. Instead, the harness writes tuned search queries and deep links per scene for the creator to open, and accepts uploaded or pasted reference images. Uploaded images feed the style preset (dominant colours extracted with code) and can appear as scene backgrounds.

**Music (stage 7).** We do not embed copyrighted Bollywood tracks. The harness recommends a mood, a BPM range, and a cut grid, and exports the reel with beat markers so the creator can add the trending audio inside the posting app. If the creator uploads an audio file they own, `librosa` can detect its BPM and the cuts snap to it **\[UNVERIFIED: install check\]**.

## 6. Architecture and data contracts

Use one language, TypeScript, end to end: Remotion, the wizard UI, the gates and the orchestrator all share the same types. Pixel checks read the rendered stills with `sharp` and video checks call `ffmpeg`, so there is no Python or OpenCV setup to debug in a 4-hour window.

| Piece | Choice | Note |
| --- | --- | --- |
| Wizard UI | React with Vite | One screen per stage; a progress rail; approve, edit, or re-roll buttons |
| Orchestrator | Node server | Runs each stage's loop; writes `runs/` logs |
| LLM | One Claude API key, structured JSON output | **\[UNVERIFIED: confirm you have a key; otherwise drive the same prompts through Claude Code by hand\]** |
| Research | Web search tool in the same LLM call | Each idea keeps its source URL |
| Rendering | Remotion (`still` for scene frames, `render` for the reel) | Check the licence for teams of 4 or more |
| Media tools | `ffmpeg`, `ffprobe` | Install and smoke-test before 3 PM |

The whole product hangs off one file, `reel.json`. Every stage reads it and adds its own block, and the audit log records each change.

```json
{
  "genre": "startup-story",
  "story": { "hook": "...", "beats": ["...", "...", "..."], "payoff": "...", "sources": ["https://..."] },
  "vibe": { "palette": ["#0B0B0F", "#FFD23F"], "font": "Inter", "motion": "snappy", "cuts_per_10s": 5 },
  "scenes": [
    { "id": "s1", "duration_s": 4, "source": "template", "template": "kinetic_headline",
      "props": { "text": "...", "x": 0.08, "y": 0.7, "w": 0.84, "scrim": 0.0 },
      "refs": ["query or upload id"], "status": "approved" }
  ],
  "sound": { "mood": "...", "bpm": 96, "cut_times_s": [0, 4, 8] },
  "captions": [ { "t0": 0.0, "t1": 1.8, "text": "..." } ],
  "post": { "caption": "...", "hashtags": ["..."], "plan": "..." }
}
```

Each loop writes `runs/<stage>_vN.json` with the gate results, any patch (before and after values), and a score. The score is the share of checks passed, weighted equally unless the config says otherwise. It is documented in the repo so anyone can reproduce it.

## 7. The hardest part: measurable reel defects

The hard problem is turning "is this reel good?" into defects that code can detect and fixed patches that repair them. Math runs first; the LLM critic only sees what passes. Thresholds are starting values to tune.

| Defect code | Check | Threshold | Auto-patch |
| --- | --- | --- | --- |
| `LOW_CONTRAST` | Caption colour against the background under the caption box, minimum over 5 frames per scene | Under 4.5:1 (normal text), under 3:1 (large text) | Dark scrim, then flip text colour, then move the caption |
| `MARGIN_CLIP` | Caption box against the safe area | Any edge inside 5% of the frame edge | Shrink font, reflow, shift up |
| `TEXT_TOO_LONG` | Words per second of scene length | Over about 3 | LLM trims to N words |
| `WEAK_HOOK` | Hook length and time to first text or motion | Over 12 words, or nothing on screen in the first second | Rewrite hook; move first caption to 0 s |
| `BEAT_DRIFT` | Cut times against the beat grid | Any cut over 80 ms from a beat | Snap cut to nearest beat |
| `GRADE_CLIP` | Luminance histogram after grading | Crushed blacks or blown whites beyond a set share of pixels | Soften contrast, lift shadows |
| `DEAD_FRAME` | Black or frozen frames | Near-zero luminance, or no change between frames | Re-render or replace that scene |
| `SCENE_MISMATCH` | VLM scores the frame against the script line | Under 7 out of 10 | Rewrite scene props; best of 3 takes |

**Contrast method.** Use WCAG relative luminance. For each sRGB channel `c` between 0 and 1, linearise it, then weight the channels:

```latex
L = 0.2126\,R_{lin} + 0.7152\,G_{lin} + 0.0722\,B_{lin}, \qquad \text{ratio} = \frac{L_{light} + 0.05}{L_{dark} + 0.05}
```

where `R_lin = c / 12.92` if `c <= 0.03928`, otherwise `((c + 0.055) / 1.055) ^ 2.4`. Measure on the graded frame without captions, over the pixels inside the caption box. For white text use a high percentile (about the 95th) of background luminance as the worst case. Sample 5 frames per scene and keep the minimum. After patching, measure again on the final render.

**Critic calibration.** Before trusting the LLM critic, test it on about 5 known-good and 5 known-bad frames, and pin its model and prompt in config.

## 8. Four-hour build plan (IST)

The loop and the gates are the product, so they get built and locked before the extras. Before 3:00 PM, do setup only (keys, installs, smoke tests) unless the organizers confirm pre-written code is allowed.

| Time | Milestone | Done when | Priority |
| --- | --- | --- | --- |
| Before 3:00 | Setup: Node, Remotion hello-world render, `ffmpeg`, LLM key, 3 test genres chosen | One test still and one test video render | P0 |
| 3:00 to 3:30 | M1 Skeleton: wizard shell, `reel.json`, stages 1 to 3 (genre, researched ideas, story lock) | Pick a genre, see 5 sourced ideas, lock one | P0 |
| 3:30 to 4:15 | M2 Look: scene templates, vibe preset, colour grade presets with live preview, scene stills (stages 4 to 6) | Every scene shows as a graded still; any single scene can be regenerated | P0 |
| 4:15 to 5:00 | M3 Gates: contrast, margin, words per second, hook checks, typed patches, re-audit of all scenes | A deliberately bad caption is flagged with real numbers, patched, and re-audits green | P0 |
| **5:00** | **Lock the loop. Freeze features.** |  |  |
| 5:00 to 5:30 | M4 Sound, captions, posting plan (stages 7 and 8), final render and export | A full reel exports as 9:16 MP4 with beat markers | P0 |
| 5:30 to 6:00 | M5 Live footage route and LLM critic | An uploaded clip is cut, captioned and audited | P1 |
| 6:00 to 6:30 | M6 Benchmark: run several genres, log results to `runs/` | Real numbers exist for the demo | P1 |
| 6:30 to 7:00 | M7 Capture, edit and export the demo; test playback on another machine | Final video plays | P0 |

**Cut order if behind:** extra genres, then the LLM critic, then the live footage route. Never cut the gates and their on-screen overlays.

**Suggested roles (adapt to team size):** one person on the wizard UI and presets, one on Remotion templates and scene rendering, one on gates and patches plus the `runs/` logs, one on the benchmark and demo capture.

## 9. The 90-second demo video

No presenter, so on-screen text carries the problem insight and the depth. Use real runs only; every number on screen must exist in `runs/`.

| Time | Visual | On-screen text |
| --- | --- | --- |
| 0 to 8 s | A rough reel draft: caption unreadable over a bright frame | "Most reels ship with this bug." |
| 8 to 25 s | Pick a genre; researched story ideas with sources appear; creator picks one | "Think." |
| 25 to 40 s | Vibe preset, then colour grades flipped live on one frame; recommended one highlighted | "Style it. Try any look." |
| 40 to 60 s | Scene frames appear; contrast gate shows the real ratio and FAIL; scrim fades in; one scene re-rolled alone | "Math first. Fix only what's broken." |
| 60 to 75 s | Sound and cut grid snap to the beat; captions and posting plan appear | "Sound. Captions. Plan." |
| 75 to 90 s | Before and after side by side; audit log turns green; end card | "Generate. Inspect. Reshoot." (use a measured result if the benchmark produced one) |

Honesty rules: show at least one uncut real run of the core loop. A replay of a cached real run is fine for clean takes. Do not stage a fake failure; use a bright-background story so the real contrast failure happens.

## 10. Risks, unverified items, and questions for organizers

| Risk | Mitigation |
| --- | --- |
| Too many stages for 4 hours | Build stages 1 to 6 and the gates first; sound, captions and posting plan are thin but working versions |
| LLM research returns weak or invented sources | Gate requires a source URL per idea; open and check at least one per idea in the demo |
| Pinterest cannot be scraped | Use search queries, deep links and creator uploads (section 5) |
| Copyrighted music | Recommend only; export with beat markers; no embedded tracks |
| Live footage route eats time | It is P1; the animated route alone completes the demo |
| LLM critic unreliable | Calibrate on 10 frames; the code gates carry the result |
| Remotion licence for teams of 4 or more | Check before 3 PM |
| Video-only demo not accepted | Keep a live URL or repo and be ready to demo live |

**Unverified:** video-only submission; whether pre-written code is allowed; whether you have an LLM API key for the running app; Remotion licence terms; speech-to-text option for captions; platform caption and hashtag limits (keep them in config and check current values); Remotion agent skill availability; local render speed (benchmark once at setup).

**Ask the organizers before 3 PM:**

1. Is a pre-recorded demo video accepted instead of a live presentation?
2. Is pre-written code allowed, or must everything be built in the 4 hours?
3. Are API credits provided, and which tools are allowed?
4. What are the submission format and deadline, and is there a team size limit?
