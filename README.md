# Reelsmith

**Make a reel that passes its own checks.** · `roadtoycmu`

> **Live link:** https://sudhir-yadav28.github.io/Teen-tigada-rty/site/
> **Demo video (1 to 2 min):** _link added before 19:00_
> **Run it yourself:** no install, no account, no key. Open the live link, or run it locally (see [How to run it](#how-to-run-it)).

**What it does, in one line:** Reelsmith walks a creator from a genre and a story to a finished vertical reel, and measures every step with real maths before it lets them move on: unreadable captions, text off the edge, too many words, a slow hook and cuts off the beat are caught, repaired, and re-checked across every scene.

**Track:** 03 · Video generation

**Team Teen Tigada:** Avi Gupta · Vinamra Jain · Sudhir Yadav

---

## The problem

Creators make reels with one tool for the idea, another for the edit, another for the captions and another for the music. Nothing checks the finished result against what makes a reel work: a hook in the first second, captions you can actually read, pacing a viewer can follow, cuts that land on the beat.

The classic failure: a white caption that looked fine on a dark draft disappears when the shot behind it is bright. Nobody measures it, so it ships. Fixing it by hand is also risky, because each fix can break something else. A dark plate behind the text crushes the shot, and moving the caption pushes it off the safe area.

That is why this needs a harness rather than a filter: something has to **observe, decide, act and verify**, re-checking every scene after every fix, and undo any fix that made things worse.

## How it works

The creator moves through the wizard: **genre and story → look and colour grade → scenes → sound → captions and posting plan → export**. Each step is checked before the next one opens.

| Harness part | In Reelsmith | Where |
|---|---|---|
| **Tools** | Deterministic checks with no AI in the loop: WCAG contrast of each caption against the frame behind it, 5% safe margin, words per second, hook length and time to first text, cut drift against the beat grid, crushed or blown pixels after a colour grade, dead frames, caption and hashtag limits. Typed repairs: add a dark plate behind the text, flip the text colour, move or shrink the caption, trim words, snap cuts to the beat. | `site/reel/gates.js` |
| **Memory** | One `reel.json` that every step reads and extends, plus an audit log of every check, decision and repair. Both can be downloaded from the export screen. | `site/reelsmith.js` |
| **Loop** | Fix one defect at a time, re-audit **every** scene, keep the fix only if the target improved and nothing else got worse, otherwise roll it back and try the next repair. A defect within 5% of its limit is accepted as marginal and still counted as shipped. After 3 rounds, or when no repair is left, it escalates to the creator instead of pretending it passed. | `repairReel` in `site/reel/gates.js` |
| **Guardrails** | Code decides pass or fail, never the model. The optional AI assistant only proposes typed JSON; plain code validates it, sends the failures back, and gives up after 3 tries. The built-in helper never invents stories or sources. The creator approves every step and is the one who exports. | `site/reel/ai.js` |

**The model proposes. The harness decides. The creator approves.**

**Colour grades:** the creator can flip between grade presets on the same frame and see the result instantly. Because a grade changes what is behind the captions, contrast is measured again after grading.

**Music:** no copyrighted tracks are embedded. If the creator brings their own audio, its tempo is detected in the browser and the cuts snap to the beat.

**Export:** the reel is encoded inside the browser, as MP4 where the browser supports H.264 encoding and as WebM otherwise. Nothing is uploaded.

## Optional AI assistant

Reelsmith works fully without AI. A creator can add their own Claude API key on the page to get story ideas and hook rewrites. The key is stored only in that browser's local storage and sent only to the Anthropic API. Every answer passes the same deterministic checks before it is used. Free-form questions are labelled "advice, not checked".

## How we checked it for bias

Reelsmith scores reels, never people. Every check reads only pixel values inside the caption box, box geometry, word counts and beat times. No part of it loads a face, person, age or gender model, or reads or infers anything about the people on screen. So the same caption on the same background gets the same verdict whoever appears in the shot.

`tests/harness/bias.test.ts` runs this check on our TypeScript version of the gates. It verifies that no module references a person model or trait, and that one caption defect gets an identical verdict over eight subjects of different skin tones and clothing colours.

**Other guardrails:** no scraping and no personal data; nothing leaves the page unless the creator adds their own key; the creator decides what to export and post.

## How to run it

**In the browser:** open https://sudhir-yadav28.github.io/Teen-tigada-rty/site/

**Locally (any OS with Python 3):**
```bash
git clone https://github.com/sudhir-yadav28/Teen-tigada-rty.git
cd Teen-tigada-rty
python3 -m http.server 8000
# open http://localhost:8000/site/
```

**Tests:**
```bash
python3 -m pytest -q tests/experience      # site checks, gate maths, the assistant's bounded loop (needs pytest; Playwright for the browser test)
node --test tests/experience/gates.test.mjs # gates and repair loop in Node
npm install && npx vitest run tests/harness # TypeScript gate library, incl. the bias test
```

## Honest status

| Part | Status |
|---|---|
| Guided wizard from genre to export | Built, live at the link above |
| Deterministic checks and repair loop with rollback and escalation | Built (`site/reel/gates.js`), tested |
| Colour grade presets with live preview | Built |
| Beat detection and snapping for the creator's own audio | Built |
| Export in the browser (MP4, WebM fallback) | Built |
| AI assistant (bring your own key) | Built; optional; every answer is validated by code |
| Measured results across many reels | Not done in the time available. We publish no numbers we did not measure. |

**Built during the event:** all product code was written on 2 Dec 2026 between 15:00 and 19:00 IST. Planning documents were prepared beforehand. We changed direction mid-event from an earlier design; that code stays in the git history.

## Libraries, fonts and models

- [mp4-muxer](https://github.com/Vanilagy/mp4-muxer) (MIT): MP4 export in the browser
- [music-tempo](https://github.com/killercrush/music-tempo) (MIT): beat and tempo detection
- [Color Thief](https://github.com/lokesh/color-thief) (MIT): palette from reference images
- Geist, Geist Mono and Newsreader fonts (SIL Open Font License), bundled in `site/fonts/`
- TypeScript, zod, sharp and Vitest (tooling and tests)
- Claude (Anthropic) as the optional assistant, using the creator's own key; Claude Code helped build the project

All libraries are vendored in `site/vendor/` with their licence files, so the page makes no CDN calls.

## License

MIT, see [`LICENSE`](LICENSE).
