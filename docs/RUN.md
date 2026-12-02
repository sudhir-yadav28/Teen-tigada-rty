# Run Reelsmith on your machine (2 minutes)

1. Node 24 or newer. From the repo root: `npm install` then `cd server/coach && npm install`.
2. Create a file named `.env` in the repo root with one line: `GROQ_API_KEY=` followed by your Groq key (starts with `gsk_`). Never commit it. No key? Skip this: built-in tips still work.
3. From the repo root: `npm run reelsmith`
4. Open http://127.0.0.1:8787 in Chrome. The top bar shows whether the AI coach is on.

What runs: one local server serves the site and the AI coach. The key stays in `.env` on the server. The page never sees it.

Check it works:
- `npm run test:coach` (33 tests), `npm run test:harness`, `npx tsc --noEmit`
- `cd server/coach && npm run smoke` makes one real Groq call per step type.

How AI is kept honest: the model proposes, plain code disposes. Every AI suggestion passes the same rules as the wizard (12-word hook, 3 words a second, tempo 70 to 150, 5 hashtags, allowed looks) before the creator can click it. If the AI fails or there is no key, a built-in rule coach answers. Nothing is ever left blank.

Harness check: on the Export step, press Run harness check. The server runs the repo's real harness loop (gate, typed patch, re-check everything, keep or roll back, max 3 tries, then hand to the creator). It needs no key.

Bench: `npm run bench` (drafts in `cache/`, built by `bench/make_drafts.ts`, `cached_llm: true`).
