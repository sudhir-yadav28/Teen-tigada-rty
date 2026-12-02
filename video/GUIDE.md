# Reelsmith demo video guide

Status: **plan only. Nothing is built.** Owner of the film: Vinamr (EXPERIENCE). Avi owns `remotion/` (reel templates) and will work on the video tooling; this guide is the brief for both. Written 2 Dec 2026, 18:05 IST. Hard deadline for submission: **7:00 PM**.

## 1. What the demo must do (from the brief and the plan)

- 1 to 2 minutes (the brief). We aim for **90 seconds**.
- Show the agent working end to end, not slides. Judges score working product, problem insight and depth, one third each.
- Every number on screen exists in a real run log. Injected cases are labelled. No fake failures. The video is the only thing many judges watch, so it must also carry the problem and the "harness" idea in text.
- The ethics rules apply to the film too: no impersonated voices, no invented facts, no music we do not have rights to, and a human approves the final cut (gate H8).

## 2. What we learned

### The reference you sent
- **What I could verify:** title "Voyager - AI Harness for Creative Work", channel "Create with Voyager", length 1:24, about 1.1K views, description is only a download link. It opens on a very large "VOYAGER" wordmark over a presenter filmed outdoors. Around the 8 second mark it shows a dark terminal with video-editing code and a small blue preview window, with a cyan glow.
- **What I could not verify:** the voice-over, the story beats after the first seconds, music, captions, the ending. The video stopped buffering when I sampled it, and there is no transcript. Please watch it once and tell me which two or three things you want us to copy (pacing, the wordmark opening, the terminal-plus-preview shot, the voice). I will not guess.
- **What it suggests, as an inference only:** a 90 second film built around one big name, a human face for trust, and "the machine doing real work" shots.

### How startup demos are usually built
These sources mostly come from vendor blogs, so treat exact figures as rules of thumb.
- **Structure:** hook, problem, solution, walkthrough, call to action. One guide puts a 60 second timeline at roughly 0 to 5 s hook, 5 to 45 s product, 45 to 55 s proof, 55 to 60 s call to action. ([FlowJam](https://flowjam.com/blog/startup-product-demo-video), [Product Hunt tips](https://producthunt.com/stories/5-pro-tips-for-making-a-great-product-demo-video), [HubSpot examples](https://blog.hubspot.com/marketing/demo-video))
- **Length:** most sources cluster at 60 to 90 seconds, with three minutes as a ceiling. ([Stackmatix](https://www.stackmatix.com/blog/product-demo-video-for-startups))
- **Lead with the problem, not the feature.** Show the pain in the first seconds.
- **End with one clear action.** A large B2B study found 54% of demos had no clear call to action. ([Motion](https://www.motiontheagency.com/blog/product-demo-video-best-practices))
- **Captions and clean audio matter**, because many people watch muted.

## 3. Our story in one line

> Most reels ship with a bug nobody checks. Reelsmith will not let a reel move forward until it passes its own checks.

Arc: **problem (a caption you cannot read) → the product (8 gated steps) → the proof moment (real numbers, a fix, everything re-checked) → the result (a real MP4) → one action (the live link).**

## 4. Storyboard (90 seconds, 16:9, 1920x1080)

Visuals are screen captures of the real site plus simple Remotion title and number cards. The "source" column says where each fact comes from. Do not show anything that is not in that source.

| Time | What we see | Voice-over (draft) | On-screen text | Source of truth |
|---|---|---|---|---|
| 0:00 to 0:08 | A bright reel frame with white caption text you cannot read. A ring draws around it. The measured ratio appears. | "This reel is live right now. Nobody checked it." | "Most reels ship with this bug." | The Scenes stage on a bright look, caption contrast from the live gate (measured, for example 1.0:1 to 1.5:1 depending on the look) |
| 0:08 to 0:16 | Reelsmith wordmark, then the first screen with its two floating frames. | "Reelsmith turns an idea into a finished reel. Every step is checked before you move on." | "Reelsmith" and the one-line pitch | `site/` first screen |
| 0:16 to 0:30 | Pick a genre, write the story, the hook check turns from red to green ("15 words, limit 12" then fixed). | "You write the story. A plain check keeps the hook short." | "Think." | Hook gate numbers from the page |
| 0:30 to 0:42 | Look stage: flip through the colour grades on one frame, recommended first. A grade that blows out the frame is flagged with its real percentage, then softened. | "Try any look. The harness measures what each look does to your footage." | "Style it. Try any look." | Grade clip numbers from the page |
| 0:42 to 1:00 | Scenes: five frames fail contrast with their real ratio. One click fixes them. Each shows a ratio above 4.5:1 and VERIFIED. One scene is re-rolled alone and all five are re-checked. | "Math first. It fixes only what is broken, then checks every scene again." | "Fix only what's broken." | Audit log: before and after ratios, rounds, rolled-back count |
| 1:00 to 1:12 | Sound: cuts drift off the beat (worst drift in ms), then snap to the beat. Captions and posting plan appear. | "Cuts land on the beat. Captions and a posting plan follow." | "Sound. Captions. Plan." | Beat gate numbers from the page |
| 1:12 to 1:24 | Export. The file appears. The final audit reads 100%. | "Then you export a real vertical video." | "Real MP4. Re-checked." | Export file, final audit |
| 1:24 to 1:30 | End card: wordmark, live link, repo link, "Generate. Inspect. Reshoot." | "Reelsmith. Try it." | Live link and repo | README links |

**Optional proof beat (add only if it fits and only with real data):** a title card with the benchmark result from Sudhir's `runs/bench` (detector precision and recall, with n). We do not have those numbers yet; do not draw this beat until they exist.

**The assistant:** show it only from a real run. The page's AI help needs a Claude key that the human enters. If no real AI run is captured, show the built-in helper and label it "built-in helper", or leave the assistant out.

## 5. Voice-over with ElevenLabs

- **Use is non-commercial**, which fits the free plan. The free plan has no commercial licence, and content made on it must carry attribution: put "elevenlabs.io" in the video title and description. ([ElevenLabs help: publishing generated content](https://elevenlabs.io/docs/help-center/legal/can-i-publish-the-content-i-generate-on-the-platform), [Terms](https://elevenlabs.io/terms-of-use))
- **Credits:** the free tier gives about 10,000 credits a month, roughly 10 minutes of speech, which is enough for one 90 second film and a few retakes. Check the live pricing page before relying on this. ([Pricing](https://elevenlabs.io/pricing/api))
- **API key:** the human creates and enters it. I will never ask for it or put it in the repo. It goes in `.env`, which is human-only.
- **Voice choice:** pick a stock voice from the library. Do **not** clone or imitate a real person (ethics rule). Confirm the chosen voice's licence allows our non-commercial use before generating.
- **Direction:** calm, confident, slightly warm, about 150 words a minute. Roughly 190 to 210 words for 90 seconds including pauses. Write short sentences so captions can sit on single lines.
- **Workflow:** one clip per storyboard row, named `vo_01.mp3`, `vo_02.mp3`, and so on. Keep the script in `video/script.md` so a re-generation is one command. Measure each clip's length and set the scene length from it, not the other way round.
- **Music:** none by default. If we want a bed, use CC0 audio (for example Kenney) and credit it. No copyrighted tracks.

## 6. Remotion plan

- **Licence:** Remotion's Free License covers an organisation or team of up to 3 people, with no difference in features. We are three people, so we qualify; confirm on the current terms page before publishing. ([Remotion license FAQ](https://www.remotion.dev/docs/license/faq))
- **Skills:** Remotion publishes official agent skills. Install with `npx skills add remotion-dev/skills`, or the official Claude Code plugin. Prefer the official `remotion-dev` source and read the `SKILL.md` before installing, since a skill is instructions the agent will follow. I have not verified current command syntax; check [remotion.dev/skills](https://www.remotion.dev/skills). Installing is the human's call.
- **Where it lives:** Avi's `remotion/` holds the reel scene templates. The demo film is a separate project in **`video/remotion-demo/`** so the two never collide. It can import Avi's grades and templates if they are ready.
- **Composition:** 1920x1080 at 30 fps, 90 seconds, one `Sequence` per storyboard row. Components: `Title`, `Ratio` (animates a measured number from a JSON value), `ScreenClip` (the recorded screen video via `OffthreadVideo`), `Caption`, `EndCard`.
- **Numbers come from data:** a `facts.json` generated from the exported `audit-log.json` and the benchmark run. Components read it; nothing is typed by hand. This makes "every number is real" mechanically true.
- **Captions:** burned in by Remotion as text, one line each, large, high contrast, matching the voice-over.
- **Look:** the site's own tokens: near-black ground, Newsreader Light titles over Geist, one white pill accent, status colours only for status. Keep motion to a fade, a slide and the ratio count-up. No glow, no stock footage.
- **Render:** `npx remotion render` to MP4, H.264, then check with ffprobe (duration about 90 s, 1920x1080, audio present).

## 7. Capturing the real run

- **Method:** a Playwright script drives `site/index.html` at 1920x1080 and records the screen. It must follow the real flow (same clicks the tests use) so the footage is an honest run, not a mock-up.
- **Pick a bright look on purpose** (for example Explainer with Clean Bright) so the contrast failure happens for real. This is allowed by the plan: natural failures, never staged.
- **Record once, edit later:** capture the whole run uncut, then cut it into the storyboard rows. The plan requires at least one uncut real run to exist.
- **Save the logs:** download `audit-log.json` and `reel.json` from the export step into `video/run/` and use them to generate `facts.json`.
- **Real export:** keep the exported `reel.mp4` as the end-of-film reveal. Its numbers (length, size) are real.

## 8. Plan for the time left (from 18:05)

1. **Now:** you pick the reference traits you want and one voice. I draft `video/script.md`.
2. **+10 min:** capture the uncut real run with Playwright. Save logs.
3. **+10 min:** generate the voice lines (needs your ElevenLabs key in `.env`).
4. **+15 min:** assemble. If Remotion is ready, use it; if not, the fallback is an ffmpeg assembly of the recording, voice clips and Pillow caption frames (no drawtext), which Avi's Remotion work can replace later.
5. **By 18:45:** a cut for your H8 approval. **By 18:50:** export, check playback, upload with "Anyone with the link: Viewer", add links to the README.
6. **7:00 PM:** submit. Do not start new features after 18:40.

## 9. Decisions only you can make

- Which parts of the reference video to copy, and whether a human face or voice appears (a real person on camera needs their consent).
- The ElevenLabs voice and account, and whether to pay for a month to avoid the attribution line (not required for non-commercial use).
- Whether to include the benchmark proof beat (only if real numbers exist in time).
- Whether to use Remotion for the whole film or only for title and number cards.
- The final cut (gate H8).

## 10. Risks

| Risk | What we do |
|---|---|
| Time: about 55 minutes left | Fallback assembly path in section 8; no new features |
| A claim in the film not backed by a log | `facts.json` generated from logs; check every number against it before export |
| The live link is not up when the video says it is | Test the link in a private window before recording the end card |
| The AI assistant shown without a real key run | Show the built-in helper and label it, or omit |
| Voice sounds robotic | Shorter sentences, a retake, or record a human voice-over |
| Video not accepted as a file | Host it publicly and put the link at the top of the README |

## Sources

- Startup demo structure and length: [FlowJam](https://flowjam.com/blog/startup-product-demo-video), [Product Hunt](https://producthunt.com/stories/5-pro-tips-for-making-a-great-product-demo-video), [HubSpot](https://blog.hubspot.com/marketing/demo-video), [Stackmatix](https://www.stackmatix.com/blog/product-demo-video-for-startups), [Motion](https://www.motiontheagency.com/blog/product-demo-video-best-practices)
- Remotion: [skills](https://www.remotion.dev/skills), [license FAQ](https://www.remotion.dev/docs/license/faq)
- ElevenLabs: [publishing generated content](https://elevenlabs.io/docs/help-center/legal/can-i-publish-the-content-i-generate-on-the-platform), [terms](https://elevenlabs.io/terms-of-use), [API pricing](https://elevenlabs.io/pricing/api)
- Reference video: https://www.youtube.com/watch?v=YJcy9zRJBRk (title and first frames only; not fully reviewed)
