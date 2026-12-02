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

**The assistant (corrected 18:19):** the AI help is now Avi's coach (`server/coach`, Groq, key kept on the server in `.env`, human only). Show an "AI" suggestion only if a real run with the server and key is captured; every AI suggestion has already passed the gates server-side. Without the server or key the same card shows built-in tips: label those "built-in tips", or leave the assistant out.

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

---

# Part 2: camera, motion, vector work, Canva and psychology

Added after review. Evidence labels: **[sourced]** means a source below says it. **[inference]** means my own design decision based on those sources. **[unverified]** means I could not confirm it.

## 11. The psychology toolkit, and how each idea lands in our film

Rule that overrides all of them: persuasion must never deceive. No invented testimonials, no fake user counts, no fake scarcity, no staged failures. Our proof is measured numbers from real runs.

| Idea | What it says | Where we use it | Evidence |
|---|---|---|---|
| **Hook in the first 3 seconds** | If the opening is not intriguing, people leave | 0:00 to 0:08: an unreadable caption with a ring and a measured ratio | [sourced: PlayPlay] |
| **Curiosity gap** | Showing partial information the video resolves later pulls people forward. Curiosity follows an inverted U: a little is enough, too much satisfies it | Open with the question "Is your caption readable?" and answer it at the fix moment around 0:50 | [sourced: HubSpot, citing Loewenstein] |
| **Cognitive fluency and simplicity** | Easy-to-process things feel more true and more valuable. Show only the features that matter | One idea per beat, one focal point per frame, plain words, about 4 words of on-screen text at a time | [sourced: XO3D summary] [inference for our rules] |
| **Peak-end rule** | People judge an experience mostly by its most intense moment and its ending, not its length | Make the **fix moment** the peak (ratio jumps from about 1.5 to above 4.5, every scene flips to VERIFIED). Make the **ending** the real MP4 landing plus one clear action | [sourced: Kahneman's 1993 studies, NN/g, Laws of UX]. Evidence that it raises ad effectiveness is [unverified] |
| **Reduce uncertainty by showing the real thing** | A clear demo replaces doubt with concrete proof | The film uses the real product and real numbers, never mock-ups | [sourced: Shopify] |
| **Mini-story structure** | Hook, reveal, proof, call to action | Our storyboard in section 4 | [sourced: Shopify, Product Hunt] |
| **One clear call to action** | Many demos have none | Last 6 seconds: live link, repo, one sentence | [sourced: Motion study] |
| **Social proof** | People trust what others use | **We have none, so we do not fake it.** If Sudhir collects real, consented quotes later, add them. Until then the "proof" is our measured results | [sourced: Cialdini via HubSpot] |
| **Zeigarnik, loss aversion, scarcity** | Common in sales advice | **Not researched. Not used.** Scarcity tactics would be dishonest here | [unverified] |

## 12. Camera and motion language

### 12.1 How good screen demos get their "camera"
- Tools like Screen Studio zoom toward where the click happens, follow the cursor when there are no clicks, enlarge the cursor, and ease the cursor with a light spring so it glides instead of jumping. [sourced: Screen Studio guide, reviews]
- Camtasia exposes the same idea as three knobs: travel duration, a pause before and after a click, and easing that slows near the target. [sourced: TechSmith]
- Some tools add a slight tilt during zooms for a more cinematic feel. [sourced: Product Hunt listing] We will skip the tilt: it can look gimmicky.

### 12.2 Our plan: a virtual camera in Remotion [inference]
We do not need a screen-recording app. We drive the browser ourselves, so we **know every click and cursor position**.
1. The Playwright capture script writes an `events.json`: time, x, y, what was clicked, and which panel matters.
2. We record the screen at **2560x1440** (or device scale 2) so a 1.6x zoom into a 1920x1080 frame stays sharp.
3. In Remotion, a `Camera` wrapper scales and translates the recording using keyframes made from `events.json`: ease toward the click target, hold, ease back out. The cursor is drawn as a vector arrow on top, smoothed through the recorded points, with a soft click ring.
4. Camera moves: 600 to 900 ms, ease in and out. Hold 300 to 500 ms before the action happens (anticipation) so the viewer's eye arrives first.

### 12.3 Timing and easing rules [sourced + inference]
- UI-scale motion (cards, labels, chips): **200 to 500 ms, ease-out**. Bounce or elastic curves need 800 to 1200 ms. Avoid ease-in on things the viewer is waiting for. [sourced: web.dev, NN/g]
- Exits are faster than entrances, about 75% of the entrance time. [sourced: motion-design guidance]
- Disney's principles that matter here: **anticipation** (a small pre-move), **slow in and slow out** (easing), **follow-through** (a slight settle after a stop), **staging** (guide the eye to one place). [sourced: Adobe, Creative Bloq, Creative Boom] How exactly to apply them to product films is [inference].
- Our own rules [inference]: one focal point per beat; dim or blur everything else; a number counts up with a tiny overshoot and settles; no more than two things move at once; cuts land on a beat if we use music.
- Never animate for decoration. Every move must show cause and effect (check, fail, fix, verify).

### 12.4 Vector and SVG work in Remotion
- **`evolvePath()`** (from `@remotion/paths`) takes a progress from 0 to 1 and an SVG path and returns the dash values that draw the path on. [sourced: remotion.dev] Use it for: the grease-pencil ring that draws around the failing caption, the tick that draws on VERIFIED, the beat grid lines, the wordmark loop.
- **`interpolatePath()`**, `getLength()`, `getPointAtLength()` exist in the same package. [sourced] `getPointAtLength` is how the cursor can glide along a drawn path.
- **`@remotion/shapes`** has rect, circle, triangle, star and more as components. [sourced: remotion.dev standalone list] Fine for dividers and sprocket holes.
- **`spring()`**, **`interpolate()` with `Easing`**, and **`@remotion/transitions` (`springTiming`, `linearTiming`)** cover easing and scene transitions. [sourced: Remotion docs mirrors; confirm on remotion.dev]
- **Lottie and motion blur:** I could not confirm the packages' current APIs. [unverified] We do not need Lottie: our shapes are simple and are better drawn as SVG paths we control. Motion blur is optional polish only if render time allows.

### 12.5 Camera and motion per storyboard row
| Row | Camera and motion |
|---|---|
| 0:00 to 0:08, the unreadable caption | Start wide, push in 1.4x to the caption over 700 ms, hold. The ring draws with `evolvePath` over 600 ms. The ratio counts up from 0. |
| 0:08 to 0:16, first screen | Wordmark loop draws on, then settles. The floating frames drift in with slow ease-out. |
| 0:16 to 0:30, story and hook gate | Zoom to the hook field. The red check row shakes once, then turns green when the fix is typed. |
| 0:30 to 0:42, look stage | Slow lateral glide across the grade thumbnails (like a dolly). Stop on the flagged one. |
| 0:42 to 1:00, scenes | **The peak.** Pull back to show all five frames red, then one click: they flip one after another with a 120 ms stagger and a settle. The ratio numbers swap. |
| 1:00 to 1:12, sound | Zoom to the timeline. Off-beat cuts turn red, then slide to the beat lines. |
| 1:12 to 1:30, export and end | Quiet moment. The MP4 lands. The camera pulls back. End card with a slow fade. |

## 13. Will we make frames in Canva?

**Yes, for the things that are not the product. No, for the product itself.**
- **Good uses:** the title card, the end card, background plates and textures, and small vector icons exported as SVG or PNG. Canva's tools can generate and export these. [inference]
- **Not allowed:** a Canva "mock" of our interface, or fake before/after frames. The film must show the real product. A fake UI would mislead viewers and break our honesty rule.
- **Keep it consistent:** use the site's tokens (near-black ground, Newsreader Light titles over Geist, one white accent) so Canva frames look like part of the product.
- **Practical limit:** Canva output is static. Any motion (the draw-on, the zoom, the counters) is done in Remotion on top of it.

## 14. "So good that anyone would want to buy it": what that really takes

- **Clarity beats flash.** The viewer must be able to say, after one watch: "It checks my reel's captions and fixes them, and I can see the proof." If a flourish blurs that, cut it.
- **A visible problem and a visible win.** The unreadable caption and the verified fix are the two images people will remember (peak-end). Spend most of the polish budget on those two moments.
- **Honest numbers read as confidence.** A measured "1.5 to 4.7" on screen is more persuasive than a claim, and it is checkable.
- **Premium feel comes from restraint:** consistent spacing, one typeface pair, one accent, slow confident easing, clean audio, captions that never fight the picture.
- **Honest limit:** nobody can promise a video will make people buy. We can make it clear, true and well made.

## 15. Updated production checklist (adds to section 8)
1. Add `events.json` output to the capture script (time, x, y, target).
2. Capture at 2560x1440.
3. Build `Camera`, `Cursor`, `Ratio`, `DrawOn` (evolvePath) and `Caption` components in `video/remotion-demo/`.
4. Generate the voice lines and measure their lengths; set row lengths from them.
5. Render a 20 second slice of the peak (rows 0:42 to 1:00) first and review it before building the rest.
6. Export, run ffprobe, check every number against `facts.json`.

## Sources (Part 2)
- Psychology: [HubSpot, psychology hacks for engaging videos](https://blog.hubspot.com/marketing/psychology-hacks-for-making-engaging-videos), [PlayPlay, engaging videos](https://playplay.com/blog/engaging-videos/), [XO3D, psychology tips for demo videos](https://xo3d.co.uk/blog/successful-product-demo-videos-8-psychology-tips-behind/), [Shopify, product demos](https://www.shopify.com/blog/product-demos), [Mailchimp, product demo](https://mailchimp.com/resources/product-demo/)
- Peak-end rule: [Nielsen Norman Group](https://www.nngroup.com/articles/peak-end-rule/), [Laws of UX](https://lawsofux.com/peak-end-rule/), [Smashing Magazine](https://www.smashingmagazine.com/2016/08/user-memory-design-how-to-design-for-experiences-that-last/), [Unruly on ads](https://unruly.co/?p=38498) (headline only, effect sizes not verified)
- Camera and cursor: [Screen Studio guide](https://www.screen.studio/help), [Screen Studio animations](https://www.screen.studio/guide/animations-motion), [TechSmith cursor smoothing](https://www.techsmith.com/learn/tutorials/camtasia/cursor-smoothing/)
- Remotion: [evolvePath](https://remotion.dev/docs/paths/evolve-path), [paths package](https://remotion.dev/docs/paths/), [easing](https://www.remotion.dev/docs/easing), [transitions](https://www.remotion.dev/docs/transitions), [springTiming](https://www.remotion.dev/docs/transitions/timings/springtiming)
- Easing and duration: [web.dev, choosing the right easing](https://web.dev/articles/choosing-the-right-easing), [NN/g, animation duration](https://nngroup.com/articles/animation-duration)
- Animation principles: [Adobe, principles of animation](https://www.adobe.com/creativecloud/animation/discover/principles-of-animation), [Creative Bloq](https://www.creativebloq.com/advice/understand-the-12-principles-of-animation), [Creative Boom](https://www.creativeboom.com/tips/learn-to-animate-like-disney/)

---

# Part 3: music, sound effects and the mix

Labels as before: **[sourced]**, **[inference]**, **[unverified]**. Most mixing numbers come from tool and vendor guides, not standards bodies, so treat them as starting points and verify with a loudness meter.

## 16. Do we use music at all?

The film is voice-led and information-dense (numbers, checks, a fix). **Default: a quiet, simple bed, or no music. Never let music compete with the voice.** [inference]

What the research says, and how much to trust it:
- Tempo drives arousal: fast music raises it, slow music lowers it. One review proposes a preferred range of 70 to 110 BPM. [sourced, review; single-source range]
- Fast tempo in a major key can raise purchase intent for promotion-style ads, and tempo had no meaningful effect for prevention-style ads. [sourced, individual studies; results are mixed]
- Fast music can cause information overload when the message itself is dense. A 2012 thesis found worse recall under slow tempo. [sourced, tourism-ad study and a student thesis; weak evidence]
- **Our reading [inference]:** a calm major-key bed at about **90 to 110 BPM**, no vocals, minimal melody, so the viewer's attention stays on the numbers.

**A nice proof of the product [inference]:** the site already detects a track's BPM in the browser (`site/reel/audio.js` using the vendored music-tempo library) and snaps cuts to the beat. Run the chosen track through it once, save `beats.json`, and cut the film's scene changes on those beats. The video then uses our own beat-snap feature, and the film says so in one caption.

How music supports the story arc:
| Moment | Music |
|---|---|
| 0:00 to 0:08, the problem | Almost silent. A low, sparse tone or nothing. Let the unreadable caption sit. |
| 0:08 to 0:42, the product | The bed enters softly, steady pulse. |
| 0:42 to 1:00, the fix (the peak) | A half-second of silence just before the ratios flip, then the bed lifts slightly. [inference, from the peak-end rule] |
| 1:12 to 1:30, export and end | One warm, resolving chord, then a clean fade. The ending is what people remember. |

## 17. Sound effects: small, honest, rare

- Sound should be **feedback, not decoration**. Keep each sound very short and subtle. Silence is as much a design choice as sound. [sourced: Toptal, Material, UX Planet]
- **Success sounds bright and resolved, failure sounds dull and low.** [sourced: game-audio guide]
- **Vary repeated sounds slightly** (a small pitch or volume change) so the five scene flips do not sound like one loop. [sourced]
- **Whooshes for camera moves: not researched.** [unverified] Use them very sparingly or skip them. A cheap option: generate one with ffmpeg (`anoisesrc` through a low-pass filter and a fade) so there is no licence question. [inference]

Cue sheet (each cue lines up with something on screen that really happens):
| On screen | Sound |
|---|---|
| Ring draws around the failing caption | Very soft, short pencil-like texture, or silence |
| FAIL stamp and the measured ratio | One low, dull, quiet tick |
| Fix applied, ratios flip to above 4.5:1 | A bright tick per scene, five in a row with a small rising pitch step, 120 ms apart |
| Cuts snap to the beat | A soft click on each snap |
| MP4 export finishes | One short warm chime |

**Sources of effects:** Kenney's UI audio packs are CC0 (checked on kenney.nl earlier in this project). [sourced] ElevenLabs' sound-effect terms were updated in Feb 2026, but I could not see their free-plan clause, so **do not rely on ElevenLabs sound effects** until the current terms page is read. [unverified]

## 18. Licensing: pick the track last, and pick the safest one

| Source | What we know | Verdict |
|---|---|---|
| **CC0 (public domain dedication)** | No attribution, no use limits, edits allowed. [sourced: Soundstripe] | **Best choice.** |
| **Pixabay music** | Sources say no attribution is required and use in videos and commercial projects is allowed, but some uses are prohibited. I have not read the licence text. [sourced, secondary] | Fine after a human reads the licence page. |
| **YouTube Audio Library** | Most tracks need no credit, CC BY tracks do, and the library licence covers YouTube only, not other platforms. [sourced: vidIQ] | Only if the film is hosted only on YouTube. |
| **Free Music Archive** | Licences differ per track. [sourced] | Check every track. |
| **Eleven Music (ElevenLabs)** | Free plan is non-commercial with a required credit that names "Eleven Music". The older terms I found also limited downloads on the free tier and are archived; the current terms were not confirmed. [sourced, partly archived] | **Avoid** unless the current terms clearly allow our use. |
| **Copyrighted songs, including film and trending tracks** | Not allowed by our plan or the ethics rules. | **Never.** |

Rules:
1. Prefer **CC0**, or no music.
2. Keep **`video/CREDITS.md`**: every audio asset, its licence, its URL, and the date we checked it.
3. A human (you) reads the licence page for the chosen track before it goes in. Checking a licence is not something I can do from a search summary.

## 19. The mix

- **Voice first.** Clean the voice-over before mixing (no clicks, even level). [sourced: ducking guides]
- **Music level:** either a fixed bed about **20 to 25 dB below the voice** [sourced: music-licensing vendor blog], or **duck by 6 to 12 dB** while the voice speaks, with a fast attack (about 30 to 80 ms) and slower release (about 250 to 700 ms). [sourced: one ducking guide]
- **Do not make the music so quiet that the viewer strains to hear it.** That draws attention to it. [sourced: Wistia]
- **Loudness:** aim for about **-16 LUFS** for web delivery. [sourced: one tutorial; verify against the platform you upload to] Measure it with ffmpeg's `ebur128` or `loudnorm` filter before export. [inference]
- **In Remotion:**
  - Set the volume with a number computed from `useCurrentFrame()` and `interpolate()`; the callback form of the `volume` prop is no longer recommended. Fades are an `interpolate` from 1 to 0. [sourced: Remotion docs]
  - Remotion has no built-in ducking. Write one small function: music volume is the base level, dropping toward the duck level during each voice clip's start and end frames, which we already know from the clip lengths. [sourced for the gap; the function is my inference]
  - `useAudioData` and `visualizeAudio` give a frequency spectrum per frame, useful for a subtle visual pulse. They are **not** beat detection, so take beat times from `beats.json`. [sourced]
  - `useAudioData` loads the whole file into memory; keep the music file small, or use the windowed version for large WAVs. [sourced]
- **Captions stay on** because many people watch with the sound off.

## 20. Updated checklist (adds to sections 8 and 15)
1. Decide: CC0 bed or no music. You read the licence page; I log it in `video/CREDITS.md`.
2. Run the chosen track through the site's BPM detector once; save `beats.json`; set cut times from it.
3. Collect or generate the five effects in the cue sheet (CC0 Kenney, or ffmpeg-generated).
4. Write the Remotion `AudioMix` component: voice, music with a ducking function, effects at the cue frames.
5. Measure loudness with ffmpeg before export; adjust to about -16 LUFS.
6. Listen once with headphones and once on laptop speakers.

## Sources (Part 3)
- Mixing and ducking: [Wistia, background music volume](https://wistia.com/blog/background-music-volume), [Typecast, audio ducking](https://typecast.ai/learn/?p=14829), [Sonilo, music for software demos](https://sonilo.com/blog/guides/background-music-software-demo-videos), [Foxi Music, explainer video mixing](https://www.foximusic.com/blog/?p=849), [Storyblocks, balance audio](https://www.storyblocks.com/resources/tutorials/how-to-balance-audio-premiere-pro), [Soundstripe, audio levels](https://www.soundstripe.com/blogs/how-to-perfect-your-audio-levels)
- Tempo and advertising: [PMC review on tempo](https://pmc.ncbi.nlm.nih.gov/articles/PMC10497766/), [European Journal of Marketing, advertising music](https://emerald.com/insight/content/doi/10.1108/EJM-01-2021-0017), [Hospitality Net, PolyU tempo study](https://www.hospitalitynet.org/news/4058816/polyu-study-finds-music-tempo-key-to-tourism-commercial-effectiveness), [Erasmus thesis](https://thesis.eur.nl/pub/11734/Hoeberichts,%20N.%20%28332698nh%29.pdf)
- UI and feedback sound: [Toptal, UX sounds](https://www.toptal.com/designers/ux/ux-sounds-guide), [Material, applying sound](https://m2.material.io/design/sound/applying-sound-to-ui.html), [UX Planet, sound in UX](https://uxplanet.org/dos-and-don-ts-of-sound-in-ux-766178f1ae95), [SFX Engine, UI sounds](https://sfxengine.com/blog/best-practices-for-game-ui-sounds)
- Licensing: [vidIQ, YouTube Audio Library](https://vidiq.com/blog/post/royalty-free-music-youtube-audio-library/), [Soundstripe, Creative Commons music](https://www.soundstripe.com/blogs/creative-commons-music), [Uscreen, music licensing](https://www.uscreen.tv/blog/music-licensing-rights/), [ElevenLabs, publishing generated content](https://elevenlabs.io/docs/help-center/legal/can-i-publish-the-content-i-generate-on-the-platform), [ElevenLabs sound effects terms](https://elevenlabs.io/sound-effects-terms), [Eleven Music terms](https://elevenlabs.io/eleven-music-model-specific-terms)
- Remotion audio: [volume](https://www.remotion.dev/docs/audio/volume), [audio visualization](https://www.remotion.dev/docs/audio/visualization)

---

## 21. Candidate beat tracks (shortlist, not yet chosen, nothing downloaded)

Observed on Mixkit's public listings on 2 Dec 2026 (technology and house categories). Track names, artists, tags and lengths below are copied from those pages. **Mixkit does not show a BPM**, so tempo is unknown until we measure it. After you download one, run it through the site's BPM detector (`site/reel/audio.js`) or the Sound stage upload to get the real BPM.

| Track | Artist | Mixkit tags | Length | Why it might fit |
|---|---|---|---|---|
| **Minimal Techno 02** | Alejandro Magaña (A. M.) | Rhythmic Underscore, Propulsive | 1:34 | Under-the-voice pulse, closest to our 90 s |
| **Close Up** | Michael Ramir C. | Corporate Music, Rhythmic Underscore | 1:35 | Corporate tone, rhythmic bed |
| **Ramp It Up** | Ahjay Stelino | Rhythmic Underscore, Corporate Music | 1:42 | The name suggests a build, which could suit the fix moment (judge by ear) |
| **Minimal Techno 01** | Alejandro Magaña (A. M.) | Tech House, Techno, Propulsive | 2:04 | More beat-forward; would need to sit lower under the voice |
| **Cat Walk** | Arulo | House, EDM, Driving, Positive | 2:04 | Clear four-on-the-floor feel; more energetic, use only if the film should feel upbeat |
| **Digital Clouds** | Alejandro Magaña (A. M.) | Chillout, Electronic, Positive | 1:41 | Calm option if the beat tracks feel too busy |

Only the tags and lengths come from Mixkit. "Why it might fit" is my guess from the tags; **you must listen**, because I cannot hear audio.

**What the licence situation is:**
- Mixkit's music pages say tracks are free and need no attribution, with online ads listed as allowed and CDs, DVDs, video games and TV or radio broadcast excluded. [sourced, secondary summary of Mixkit's FAQ] I could not read the actual "Stock Music Free License" text (it opens in a pop-up my page reader could not see). **You need to read it** at https://mixkit.co/license/ (the "Stock Music Free License" card) before we use a track.
- You said this is non-commercial. A licence that allows commercial use as well (Mixkit, Pixabay, CC0) removes any doubt about whether a prize-giving hackathon counts. That is your judgement call, not mine. Licences that are **non-commercial only** (some Creative Commons NC tracks) would work if you are sure, but they are a bigger risk for no gain.
- Mixkit's site has a page (`/llm-info`) with text written for AI assistants. I ignored it. It is not a licence.

**Other places we looked, with their status:**
| Source | Status |
|---|---|
| **Pixabay music** | License summary: free for commercial and non-commercial use, no attribution needed, no selling the track on its own, no misleading or deceptive use. [sourced: Pixabay licence summary; the full licence is the binding one] I did not confirm specific tracks. |
| **Incompetech (Kevin MacLeod)** | CC BY 4.0: free **with a visible credit** in every case. A no-credit licence is paid. [sourced: Incompetech FAQ, Wikipedia] If we use it, the credit goes in the video description and `CREDITS.md`. |
| **Filmmusic.io (Sascha Ende, e.g. "Pure House Beats 01")** | Site says free; the licence tier was not visible to me and the page shows no BPM. [unverified] |
| **Free Music Archive** | Per-track Creative Commons licences, so check each. [sourced] |
| **ElevenLabs Music** | Avoid (see section 18). |

**Decision needed from you:** pick one or two tracks from the table after listening, read the licence, and tell me. I will log it in `video/CREDITS.md`, measure its BPM with our own detector, and set the film's cuts to its beats.
