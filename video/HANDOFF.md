# Handoff to Avi: building the Reelsmith demo video

Written 2 Dec 2026, 18:19 IST, by Vinamr's agent. Submission deadline **7:00 PM**. Nothing in the video is built yet. Read `video/GUIDE.md` first (sections 4, 11 to 15, 16 to 21); this page says who does what next.

## Where things stand (all on `main`)
- **Product:** `site/` is the static Reelsmith wizard (9 screens, live gates, repair loop, beat snap, MP4 export with the vendored `mp4-muxer`). Your coach (`server/coach`) is wired into it. `tests/experience` has 8 passing tests.
- **Guide:** `video/GUIDE.md` has the research (startup demo structure, psychology, camera and motion, music and sound, licensing) and a 90 s storyboard. Every claim is labelled sourced, inference or unverified.
- **Not done:** no capture, no voice, no music chosen, no Remotion project, no render.

## Split of work (proposal, change it if you disagree)
| Who | Does | Needs |
|---|---|---|
| **Avi** | Remotion project `video/remotion-demo/` (1920x1080, 30 fps, 90 s): components `Camera`, `Cursor`, `Ratio`, `DrawOn` (using `evolvePath`), `Caption`, `AudioMix`, `EndCard`; render; loudness check | `facts.json`, `events.json`, the screen recording, voice clips, track, `beats.json` |
| **Vinamr (me)** | Capture script (Playwright): real run, screen recording at 2560x1440, `events.json`, exported `audit-log.json` and `reel.json`; `facts.json` generator; `CREDITS.md`; voice script | Your server running if we show the AI coach; the ElevenLabs key from the human |
| **Sudhir** | Real benchmark numbers (if they exist in time) for the optional proof beat; README links; upload and share settings | Final MP4 |
| **Human (Vinamr)** | Picks the music track and reads its licence page; picks the ElevenLabs voice and supplies the key in `.env`; approves the cut (H8); decides on any face or voice on camera | none |

## File contracts (so the pieces fit)
- **`video/run/audit-log.json`**, downloaded from the Export screen. Shape: `{ log: [{t, stage, what}], final: {score, all_pass, defects:[{scene,type,measured,threshold,severity}], perScene:{...}} }`.
- **`video/run/reel.json`**, from the same screen: `{genre, story, vibe, grade, scenes:[{id,template,duration_s,props:{text,x,y,w,h,font_px,color,scrim,seed}}], sound:{bpm,cut_times_s}, post}`.
- **`video/run/events.json`** (new, I write it): `[{ "t": seconds, "type": "click|type|hover", "x": px, "y": px, "w": px, "h": px, "label": "..." }]` in recording coordinates. Remotion's `Camera` zooms toward these.
- **`video/run/facts.json`** (new, I write it from `audit-log.json`): every number the film shows, each with its source path, e.g. `{ "contrast_before": {"value": 1.51, "source": "audit-log.json#log[...]"} }`. **Components must read numbers from here, never hard-code them.**
- **`video/run/beats.json`**: beat times in seconds from the chosen track, from the site's BPM detector or `server/gates` `beats.ts`.
- **Voice:** `video/vo/vo_01.mp3 ... vo_08.mp3`, script in `video/script.md`.

## Steps and times (now is 18:19)
1. **18:20 to 18:30, parallel:**
   - Avi: scaffold `video/remotion-demo/` with the composition and the `Ratio`, `DrawOn`, `Caption` components against placeholder numbers. Read the Remotion skill's `SKILL.md` before installing it (the human decides on installing; the official source is `remotion-dev/skills`). The repo already has `remotion` and `@remotion/*` packages in `package.json`, and `npm run studio` points at `remotion/index.ts`, so check whether to reuse that entry or keep the demo project separate.
   - Me: capture script and `events.json`; export the real run files.
2. **18:30 to 18:40:** voice lines generated (needs the human's key); track chosen and licence read; `beats.json` made.
3. **18:40 to 18:50:** Avi assembles rows 0:42 to 1:00 (the peak) first and renders a 20 s slice for review, then the rest. Fallback if Remotion is not ready by 18:40: ffmpeg assembly of the recording, voice and Pillow caption frames (no `drawtext`); Remotion polish can replace it afterwards.
4. **By 18:50:** full render, `ffprobe` check (about 90 s, 1920x1080, audio present), loudness about -16 LUFS, every number checked against `facts.json`.
5. **18:50 to 18:55:** human approves (H8). Upload with "Anyone with the link: Viewer". Put the video link and the live link at the top of the README (Sudhir).
6. **After 18:40: no new features.**

## Rules that still apply
- **Real numbers only.** Injected cases are labelled. No fake UI and no staged failure: use a bright look so the contrast failure happens for real.
- **No keys in the repo.** The ElevenLabs and Groq keys live in `.env`, which only the human edits.
- **ElevenLabs free plan is non-commercial and needs attribution:** put "elevenlabs.io" in the video title and description. Use a stock voice; never imitate a real person.
- **Music:** CC0 or a licence the human has read; log it in `video/CREDITS.md`. No copyrighted tracks.
- **Captions on**, because many people watch muted.
- **The human approves the final cut (H8).**

## How to run things
- Site locally: `python -m http.server 8765` from the repo root, then open `http://127.0.0.1:8765/site/`. To use the AI coach: `cd server/coach && npm install && npm start` (port 8787, reads the key from `.env`).
- Tests: `python -m pytest -q tests/experience` and `node tests/experience/gates.test.mjs`.
- To reach any stage quickly in a script, the clicks used by the tests are in `tests/experience/test_assistant_loop.py` and the capture notes in `video/GUIDE.md` section 7.

## Open questions for you, Avi
1. Do you want the demo project inside `remotion/` (shared with the reel templates) or in `video/remotion-demo/` (separate, my suggestion)?
2. Can the coach server stay up while I record, so the AI card is real?
3. Do you want `facts.json` to be generated by you (Node, from `audit-log.json`) or by my capture script? Default: mine.
