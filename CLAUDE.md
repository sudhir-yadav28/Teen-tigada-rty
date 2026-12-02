# Reelsmith: rules for every Claude Code agent in this repo

Three people, three agents, one repo. Read `docs/PLAN.md` (the product), `shared/reel.ts` (the frozen contract), then your role prompt in `agents/`. Your role is in `git config reshoot.role`.

## Hard rules
1. **Edit only paths your role owns** (`OWNERS`, first match wins). Hooks enforce it. Need something elsewhere: append to your own `docs/requests/from_<role>.md` and tell your human.
2. Never commit as another role, never force-push `main`, never rewrite shared history, never bypass a hook, never delete a branch.
3. **No secrets.** `.env` is human-only. Never print, request or commit key values.
4. **No invented numbers.** Every number in the README or video comes from `runs/`. Cached LLM outputs are labelled `cached_llm: true`.
5. **Contract frozen:** `shared/reel.ts`. Change needs the repo owner's "H-C yes".
6. Stack: TypeScript end to end. Remotion renders scenes; sharp reads pixels; ffmpeg/ffprobe for media. Portable code (macOS, Windows, Linux): `path.join`, no shell-specific tricks.
7. The harness owns every pass/fail decision: the LLM proposes JSON, `harness/` gates and patches it, the creator approves.
8. Working files in `runs/_work/` (gitignored).

## Routine
- `bash scripts/sync.sh` about every 20 minutes. Branch roles: `bash scripts/open_pr.sh` when a piece works. The repo owner merges with "Create a merge commit" only.
- Before saying done: `npm run test:<your test folder>` passes and `npx tsc --noEmit` is clean for your files.
