# Human runbook (one page, for the three of you, not for the agents)

Event: Wed 2 Dec 2026, build 15:00 to 19:00 IST. Judging: working product, problem insight, depth of execution, one third each. Agents never need this file (`HUMAN` in `OWNERS`).

## The team

| Person | Role | Branch | Machine | Does |
|---|---|---|---|---|
| **Sudhir** | EVIDENCE | `main` (pushes straight to main) | MacBook M4 Air | Repo owner. Numbers, README, submission. Merges the two PRs. Only person who edits HUMAN paths. |
| **Avi** | ENGINE | `avi-engine` | Windows | The harness loop: storyboard, assemble, audit, director, repair, harness, `runs/demo`. |
| **Vinamra** | EXPERIENCE | `vinamra-experience` | (their machine) | Dashboard, Proof tab, record mode, demo video. |

To change who is who, edit `scripts/team.conf` on main before everybody runs `setup.sh`.

## Clock (24 h, IST)

| Time | What |
|---|---|
| now to 15:10 | H0 below. Everything else waits on it. |
| 15:00 to 15:10 | H1: pick the route, tell Avi's agent |
| ~15:55 | C1 screenshots (Vinamra), H2 look and feel |
| ~16:05 | C2 first render (Avi), H3 "v1 ok" |
| **~16:35** | C3 detection, H4 gates. **Merge window M1** |
| **~17:15** | C4 loop, H5 say LOCK. **Merge window M2**. Assign the Tier 1 pool files |
| before test scoring | H6 say FROZEN |
| **~18:00** | C5 evidence. **Merge window M3** |
| ~18:05 | H7 numbers sign-off |
| ~18:15 | C6 submission check |
| **~18:20** | C7 / H8 video cut. **Merge window M4** |
| 18:30 | **Freeze**. `bash scripts/integration_check.sh --final` must be green |
| 18:50 | H9 submit (repo owner only) |

Cut order is in PRD section 11. If a checkpoint slips 15 minutes, cut Tier 1; never cut the loop, the held-out numbers, C1 vs C2, the README, the demo run or the video.

## H0 checklist (tick before you start the agents)

**GitHub (Sudhir, once):**
- [ ] Repo already created (empty): https://github.com/sudhir-yadav28/Teen-tigada-rty . **Settings, Collaborators:** add Vinamra with **Write** access (Avi's account `avig14` already has Write).
- [ ] **Settings, General, Pull Requests:** tick *Allow merge commits*; untick *Allow squash merging* and *Allow rebase merging*; untick *Automatically delete head branches*. (Merge commits keep every commit of every person; this is what makes "nothing lost" true. Labels may move slightly in GitHub's UI.)
- [ ] Optional: a branch ruleset on `main` with only *Restrict deletions* and *Block force pushes*. **Do not** turn on "Require a pull request" or required reviews: Sudhir pushes main directly.
- [ ] First commit, from the kit folder, **before any hooks exist**:
  `git init -b main` then `git add -A` then `git commit -m "Reshoot kit"` then `git remote add origin https://github.com/sudhir-yadav28/Teen-tigada-rty.git` then `git push -u origin main`. (Your commit gate applies: say "commit it" to your agent, or run the git lines yourself.)

**Each person, own machine:**
- [ ] `git clone <url>` and `cd` into it. Windows: **Git Bash**. Mac: Terminal.
- [ ] `bash scripts/bootstrap.sh` (makes `.venv`, installs packages and Playwright Chromium, prints exact fixes). Then activate: Mac `source .venv/bin/activate`; Windows Git Bash `source .venv/Scripts/activate`.
- [ ] `bash scripts/setup.sh avi` (or `vinamra`, or `sudhir`). Puts you on your branch and installs the ownership hooks.
- [ ] `bash scripts/smoke_test.sh` must end with **SMOKE TEST PASSED**.
- [ ] `.env`: copy `.env.example` to `.env` and fill it. Never commit it. Never paste keys in chat.
- [ ] Open Claude Code in the repo folder and paste the role prompt: `agents/ENGINE.md` (Avi), `agents/EXPERIENCE.md` (Vinamra), `agents/EVIDENCE.md` (Sudhir).

**Mac only (Sudhir):**
- [ ] Install Homebrew (https://brew.sh), then `brew install python@3.12 ffmpeg gh`, open a new terminal. The system Python 3.9 is too old; the plain Homebrew `ffmpeg` is fine (it has libx264 but not `drawtext`, and the project never uses `drawtext`).
- [ ] `gh auth login` once (optional; without it `open_pr.sh` prints a link instead).

**Content and logistics:**
- [ ] 8 to 12 clean clips in `footage/` (human-only folder), 3 to 10 s each, at least 3 with a bright background (white wall, sky, window, snow). Your own footage or permission to use it. Keep each file under 50 MB. Commit them as the HUMAN (see below).
- [ ] 5 people asked (message below). Replies saved with permission in a text file you hand to Sudhir's agent.
- [ ] Organizer questions sent (below).
- [ ] Route decided (below).

## Doing HUMAN-path changes (Sudhir only, on main)

`contracts/ scripts/ OWNERS agents/ footage/ assets/ docs/PRD.md docs/RUNBOOK.md docs/DESIGN.md .github/ pytest.ini requirements.txt requirements/base.txt` are changed only by the repo owner. Run each change as one command with the override set:

```
RESHOOT_ROLE=human git add footage/ && RESHOOT_ROLE=human git commit -m "Add footage" && RESHOOT_ROLE=human git push
```
Windows Git Bash and Mac Terminal both accept that. Work on `main` only; the check warns you otherwise. Assign a Tier 1 pool file to a role at H5 by changing its `HUMAN` word in `OWNERS` to the role (for example `ENGINE audit_l2.py`) and pushing; the others get it on their next `sync.sh`.

## Merge procedure (Sudhir, at each window M1 to M4)

Avi or Vinamra says "PR open" (they ran `bash scripts/open_pr.sh`; it rehearsed the merge and printed or opened the PR). Then:

1. `bash scripts/sync.sh` (put your own work on main first).
2. `bash scripts/integration_check.sh --rehearse` (proves every team branch merges into main with no conflict and no ownership violation).
3. On GitHub open the PR and press **Create a merge commit**. Never *Squash and merge*, never *Rebase and merge*. Do not delete the branch. Do the same for the second PR.
4. `bash scripts/sync.sh` (pulls the merged result) then `bash scripts/integration_check.sh` (must be green).
5. Tag it: `git tag integration-M1 && git push origin integration-M1` (use M2, M3, M4).
6. Tell Avi and Vinamra "M1 merged": they run `bash scripts/sync.sh` and carry on.

**If the GitHub merge button is down or a PR page will not load** (fallback, same result: a merge commit with every commit kept): in the repo folder, on main, after step 1:
```
git fetch origin && git merge --no-ff origin/avi-engine && git merge --no-ff origin/vinamra-experience
RESHOOT_ROLE=human git push origin main
```
Never use `--squash` and never `git rebase` a merge. Then carry on at step 4. (`sync.sh` refuses to run while a merge commit sits unpushed on main, so nothing gets flattened by mistake.)

If a rehearsal or check fails, do not merge. Read the message: it names the file and the person who owns it. The fix is always "the owner moves or reverts it", never "edit it for them".

## Hackathon brief rules (from RTY-BRIEF.md, a miss means disqualified)

- First commit of the repo = the start commit (`RTY-BRIEF.md` unchanged + `START.md` + `README.md` with `roadtoycmu`), message `rty: start · <team> · <UTC time>`, made after 3:00 PM. Never rewrite or squash it. `integration_check.sh` checks this.
- Register the team at https://rty-register-2.vercel.app (repo must be public). Submission = that registration.
- Before 19:00: demo video 1 to 2 minutes, a live link, both at the top of the README; Drive links "Anyone with the link: Viewer"; README has the word `roadtoycmu`, the bias-check section and the libraries used.
- Everything submitted is built today between 3 and 7 PM. The planning kit was written earlier: the README says so plainly (organizer question 2 below).
- Ethics gate: no person is scored or ranked; a human approves spending and publishing.

## Questions for the organizers (send now, answers decide the rules)

1. What exactly is submitted (repo link, form, video length) and what is the deadline?
2. Is a pre-written kit allowed (planning docs, scripts, JSON schemas, a fixture) if we say so in the README? Is anything written before 15:00 a problem? Our `main` already has a commit dated before the start.
3. Do you judge only commits made during the window? If yes, tell us which pre-start files to drop.
4. Are credits or API keys provided (LLM, fal, video models)? Is a spending cap set?
5. Is a team of three people each with their own Claude Code session fine?
6. Must the repo be public? Is a licence required?

Until answered, assume: repo public, kit disclosed in the README, nothing hidden.

## Route decision (H1)

- Have a fal key or credits for a few real generated clips: **Route G for the hero clips, Route F for the benchmark.** Say exactly how many clips are generated.
- No key: **Route F only.** Say so plainly in the README. Never claim generation you cannot show.
- Put the choice in `config.yaml` through Avi's agent (reply to it: "H1: route F" or "H1: route G, 3 clips real").

## Survey message (copy, send to 5 people)

> Quick question for a small project. When you make a reel or video, how many times do you redo it before posting, and what usually goes wrong (text hard to read, cut off, bad frames)? One or two lines is plenty.
> May I quote your answer in a public project page? Reply yes or no, and how to name you (first name and role, or anonymous).

Save: who, date, exact reply, yes or no. Agents quote only rows marked yes, word for word. Include at least 2 founders or builders if you can.

## Gate replies (type exactly this to the agent that raised the gate)

| Gate | Reply | Goes to |
|---|---|---|
| H0 | `H0 done` | all three |
| H-C | `H-C yes` (or `H-C no` plus why). Repo owner decides | the agent that asked |
| H1 | `H1: route F` or `H1: route G, N clips real` | ENGINE |
| H2 | `H2 yes` or notes | EXPERIENCE |
| H3 | `v1 ok` | ENGINE |
| H4 | `H4 yes` | ENGINE |
| H5 | `LOCK` | ENGINE (tell the other two) |
| H6 | `FROZEN` | EVIDENCE and ENGINE |
| H7 | `numbers ok` | EVIDENCE and EXPERIENCE |
| H8 | `H8 yes` | EXPERIENCE |
| H9 | Sudhir pushes, pastes links, opens the repo from a phone | |

Silence is never a yes. An agent that is waiting works on something that does not depend on the gate.

## Things only a human does

Spend money. Publish. Delete. Accept terms. Use a person's quote. Edit `OWNERS`, `scripts/`, `agents/`, `.env`. Approve any change under `contracts/`. Press the merge button.

## Before you submit (H9, Sudhir)

1. `bash scripts/integration_check.sh --final` ends green on a clean checkout of `main`. It checks: every team branch is merged into main (nothing lost), no ownership or junk or secret problem, tests pass, `runs/demo` and `runs/benchmark` validate, the dashboard opens offline with no errors, the deliverables list in `scripts/deliverables.txt` exists, no fixture data in `runs/`, README or video.
2. Every number in README and video is in `runs/`. Ask Sudhir's agent for the trace table.
3. Fresh clone on another machine (or folder): `bash scripts/bootstrap.sh`, then `python run.py replay runs/demo`; the demo replays with no keys.
4. Search the repo for key patterns: `git grep -nE "sk-[A-Za-z0-9_-]{20,}|AKIA[0-9A-Z]{16}|FAL_KEY=."` must print nothing.
5. Licence file chosen by you (EVIDENCE owns the file, you choose the type).
6. Tag `final` and push it.

## OPTIONAL: standing permission for the agents (paste only if you want it)

Many global rules make Claude stop before every `git commit` and search the web before every code change. That is slow for three agents working four hours. Each person may paste the block below into their own agent session (replace `<branch>`). If you do not paste it, your agent keeps asking you.

```
Standing authorization for this event only (Wed 2 Dec 2026, until 19:00 IST):
- You may run `git commit` on my own branch (<branch>) without waiting for "commit it", and run `bash scripts/sync.sh`, which pushes my branch (the main person's sync pushes main; a branch role never pushes main).
- Still never: commit to a branch that is not mine, force-push main, bypass the hooks, touch .env, or commit anything the hooks reject.
- For code that only uses libraries already in requirements.txt, you may rely on the documentation you already checked this session. Check current docs before using a new library or API.
```

This does not change your global file. It expires at the end of the event.
