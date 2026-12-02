// The bounded harness loop for one stage: gate -> typed patch -> re-gate EVERYTHING -> commit or roll back.
// A patch is kept only if it fixes (or strictly improves) its target AND creates no new defect anywhere in the stage.
// At most CONFIG.max_tries patches per target; then escalate to the creator. Browser-safe.
import type { Defect, PatchStep, Reel, StageLog, StageName } from "../shared/reel";
import { CONFIG } from "./config";
import { gateStage, score, type GateContext } from "./gates";
import { patchFor } from "./patches";

export interface LoopOptions extends GateContext {
  /** ablation: commit every patch without re-checking (used by the benchmark to show what verification buys). */
  noVerify?: boolean;
  /** ablation: never patch (ship what the model proposed). */
  noPatch?: boolean;
  version?: number;
}

const key = (d: Defect) => `${d.type}:${d.target}`;

function improved(before: Defect, after: Defect | undefined): boolean {
  if (!after) return true;
  const higherIsWorse = after.measured > after.threshold || before.measured > before.threshold;
  return higherIsWorse ? after.measured < before.measured - 1e-9 : after.measured > before.measured + 1e-9;
}

export function runStageLoop(stage: StageName, reel: Reel, opts: LoopOptions = {}): { reel: Reel; log: StageLog } {
  const t0 = Date.now();
  const first = gateStage(stage, reel, opts);
  let cur = reel, curGate = first;
  const steps: PatchStep[] = [];
  const rungs: Record<string, number> = {};
  const escalated = new Set<string>();
  let n = 0;
  if (opts.noVerify && !opts.noPatch) {
    // Ablation: repair blindly. One first-rung patch per defect found up front, committed without re-checking.
    for (const d of first.defects) {
      const patch = patchFor(d, cur, 0);
      if (!patch) continue;
      cur = patch.apply(cur);
      steps.push({ try: 1, defect: d.type, target: d.target, patch: patch.name, before: d.measured, after: "unchecked",
        target_fixed: false, new_defects: [], outcome: "committed" });
    }
    curGate = gateStage(stage, cur, opts);
    n = 50;
  }
  while (!opts.noPatch && n < 50) {
    const d = curGate.defects.find((x) => !escalated.has(key(x)));
    if (!d) break;
    const k = key(d);
    const rung = rungs[k] ?? 0;
    const patch = rung < CONFIG.max_tries ? patchFor(d, cur, rung) : null;
    n++;
    if (!patch) {
      escalated.add(k);
      steps.push({ try: rung + 1, defect: d.type, target: d.target, patch: "none", before: d.measured, after: d.measured,
        target_fixed: false, new_defects: [], outcome: "escalated" });
      continue;
    }
    rungs[k] = rung + 1;
    const cand = patch.apply(cur);
    const candGate = gateStage(stage, cand, opts);
    const after = candGate.defects.find((x) => key(x) === k);
    const oldKeys = new Set(curGate.defects.map(key));
    const fresh = candGate.defects.filter((x) => !oldKeys.has(key(x)));
    const ok = opts.noVerify || (improved(d, after) && fresh.length === 0);
    steps.push({ try: rung + 1, defect: d.type, target: d.target, patch: patch.name, before: d.measured,
      after: after ? after.measured : "pass", target_fixed: !after, new_defects: fresh, outcome: ok ? "committed" : "rolled_back" });
    if (ok) { cur = cand; curGate = candGate; }
  }
  const status: StageLog["status"] = curGate.defects.length === 0 ? (steps.length ? "patched" : "pass") : "escalated";
  const log: StageLog = {
    schema_version: 1, run_id: reel.run_id, stage, version: opts.version ?? 1, started_at: new Date(t0).toISOString(),
    cached_llm: reel.cached_llm, checks: curGate.checks, defects_before: first.defects, steps, defects_after: curGate.defects,
    score_before: score(first), score_after: score(curGate), status, runtime_ms: Date.now() - t0,
  };
  return { reel: cur, log };
}
