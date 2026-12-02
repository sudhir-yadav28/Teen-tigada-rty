// Benchmark: the same cached drafts through three arms, every stage.
//   A  unchecked     the model's draft ships as proposed (noPatch)
//   B  blind repair  one fixed patch per defect, no re-check (noVerify)
//   C  full harness  gate -> patch -> re-gate all -> commit or roll back, max 3 tries, escalate
// Input:  cache/<genre>/draft.json (a full Reel as the model proposed it) + cache/<genre>/frames/<scene>.png (clean frames)
// Output: runs/bench/results.json, then the README tables (bench/make_readme.ts). Every number comes from here.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { Reel, STAGES, type StageName } from "../shared/reel";
import { runStageLoop, type LoopOptions } from "../harness/loop";
import { gateStage } from "../harness/gates";
import { loadImage, REPO_ROOT } from "../harness/node";
import type { RawImage } from "../harness/pixels";

const ARMS = [
  { arm: "A", label: "Unchecked (ship the draft)", opts: { noPatch: true } },
  { arm: "B", label: "Blind repair (no re-check)", opts: { noVerify: true } },
  { arm: "C", label: "Full harness", opts: {} },
] as const;
const GATED: StageName[] = STAGES.filter((s) => s !== "final");

async function loadFrames(dir: string): Promise<Record<string, RawImage>> {
  const out: Record<string, RawImage> = {};
  if (!existsSync(dir)) return out;
  for (const f of readdirSync(dir).filter((x) => /\.(png|jpe?g)$/i.test(x))) {
    out[path.parse(f).name] = await loadImage(path.join(dir, f), 270);   // 270x480: same ratios, fast
  }
  return out;
}

async function main() {
  const cacheDir = path.join(REPO_ROOT, process.argv[2] ?? "cache");
  const genres = existsSync(cacheDir) ? readdirSync(cacheDir).filter((g) => existsSync(path.join(cacheDir, g, "draft.json"))) : [];
  if (!genres.length) { console.error(`no drafts: expected ${cacheDir}/<genre>/draft.json`); process.exit(1); }
  const perRun: unknown[] = [];
  const totals: Record<string, Record<string, number>> = {};
  const failShare: Record<string, { checks: number; failed: number }> = {};
  for (const genre of genres) {
    const draft = Reel.parse(JSON.parse(readFileSync(path.join(cacheDir, genre, "draft.json"), "utf8")));
    const frames = await loadFrames(path.join(cacheDir, genre, "frames"));
    for (const s of GATED) {      // problem insight: how often an unchecked draft fails each stage's checks
      const g = gateStage(s, draft, { frames });
      const f = (failShare[s] ??= { checks: 0, failed: 0 });
      f.checks += g.checks; f.failed += new Set(g.defects.map((d) => `${d.type}:${d.target}`)).size;
    }
    for (const a of ARMS) {
      let reel = draft;
      const t = (totals[a.arm] ??= { runs: 0, defects_in_draft: 0, defects_shipped: 0, new_defects_shipped: 0, patches_committed: 0,
        patches_rolled_back: 0, escalated: 0, checks: 0, runtime_ms: 0 });
      t.runs++;
      for (const s of GATED) {
        const opts: LoopOptions = { frames, ...(a.opts as LoopOptions) };
        const before = new Set(gateStage(s, reel, opts).defects.map((d) => `${d.type}:${d.target}`));
        const { reel: next, log } = runStageLoop(s, reel, opts);
        reel = next;
        t.defects_in_draft += log.defects_before.length;
        t.defects_shipped += log.defects_after.length;
        t.new_defects_shipped += log.defects_after.filter((d) => !before.has(`${d.type}:${d.target}`)).length;
        t.patches_committed += log.steps.filter((x) => x.outcome === "committed").length;
        t.patches_rolled_back += log.steps.filter((x) => x.outcome === "rolled_back").length;
        t.escalated += log.steps.filter((x) => x.outcome === "escalated").length;
        t.checks += log.checks;
        t.runtime_ms += log.runtime_ms;
        perRun.push({ genre, arm: a.arm, stage: s, status: log.status, defects_before: log.defects_before, steps: log.steps,
          defects_after: log.defects_after, score_before: log.score_before, score_after: log.score_after });
      }
    }
  }
  const results = {
    schema_version: 1, generated_at: new Date().toISOString(), machine: `${os.platform()} ${os.arch()}`, cached_llm: true,
    genres, n_drafts: genres.length, n_frames_note: "frames are the clean scene renders in cache/<genre>/frames",
    arms: ARMS.map((a) => ({ arm: a.arm, label: a.label, ...totals[a.arm] }) as { arm: string; label: string } & Record<string, number>),
    unchecked_fail_share: Object.entries(failShare).map(([stage, v]) => ({ stage, checks: v.checks, failed: v.failed, share: v.checks ? v.failed / v.checks : null })),
    per_run: perRun,
  };
  const out = path.join(REPO_ROOT, "runs", "bench");
  mkdirSync(out, { recursive: true });
  writeFileSync(path.join(out, "results.json"), JSON.stringify(results, null, 2) + "\n");
  console.log(`bench: ${genres.length} drafts x ${ARMS.length} arms -> runs/bench/results.json`);
  for (const a of results.arms) console.log(`  ${a.arm} ${a.label}: shipped ${a.defects_shipped} of ${a.defects_in_draft} (new ${a.new_defects_shipped}), rolled back ${a.patches_rolled_back}, escalated ${a.escalated}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
