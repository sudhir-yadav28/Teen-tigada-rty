// The bounded loop: audit -> pick the worst defect -> apply the next rung -> re-audit EVERYTHING -> commit or roll back.
// A patch is kept only if the target improves AND nothing else gets worse (the regression guard).
import { mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { auditReel, score, type AuditInput } from "./audit.ts";
import { rungFor } from "./patch.ts";
import type { Defect, GateConfig, ReelJson } from "./types.ts";

export interface Trace {
  n: number; defect: { code: string; scene?: string; measured: number; threshold: number; unit: string };
  rung: string; note: string; before: unknown; after: unknown;
  target_after: number | null;       // severity of the target defect after the patch (null = gone)
  regressions: string[];             // new or worsened defects elsewhere
  committed: boolean; reason: string;
}

export interface LoopResult {
  stage: string; version: number;
  status: "all_pass" | "escalated" | "cap_reached";
  reel: ReelJson;
  gates_before: Defect[]; gates_after: Defect[];
  score_before: number; score_after: number;
  traces: Trace[];
  log_path?: string;
}

const key = (d: Defect): string => `${d.code}:${d.scene ?? ""}`;
const MAX_TOTAL_ATTEMPTS = 12;

export function regressions(before: Defect[], after: Defect[], eps: number, targetKey: string): string[] {
  const b = new Map(before.map((d) => [key(d), d.severity] as const));
  const out: string[] = [];
  for (const d of after) {
    const k = key(d);
    if (k === targetKey) continue;
    if (!b.has(k)) out.push(`new ${k}`);
    else if (d.severity > (b.get(k) as number) + eps) out.push(`worse ${k}`);
  }
  return out;
}

function nextVersion(dir: string, stage: string): number {
  try {
    const re = new RegExp(`^${stage}_v(\\d+)\\.json$`);
    const nums = readdirSync(dir).map((f) => re.exec(f)).filter(Boolean).map((m) => Number((m as RegExpExecArray)[1]));
    return nums.length ? Math.max(...nums) + 1 : 1;
  } catch { return 1; }
}

export async function runLoop(inp: AuditInput, cfg: GateConfig, opts: { stage: string; runsDir?: string; ablate?: ("no_guard")[] } ): Promise<LoopResult> {
  let reel = structuredClone(inp.reel);
  let defects = await auditReel({ ...inp, reel }, cfg);
  const gates_before = defects, score_before = score(defects);
  const traces: Trace[] = [];
  const attempts = new Map<string, number>();
  const blocked = new Set<string>();          // defect keys with no rung left
  const eps = cfg.patch.regress_eps;
  let status: LoopResult["status"] = defects.length ? "cap_reached" : "all_pass";

  for (let n = 1; n <= MAX_TOTAL_ATTEMPTS && defects.length; n++) {
    const open = defects.filter((d) => !blocked.has(key(d)) && (attempts.get(key(d)) ?? 0) < cfg.patch.max_tries)
      .sort((a, b) => b.severity - a.severity || key(a).localeCompare(key(b)));
    if (!open.length) { status = "escalated"; break; }
    const target = open[0], tk = key(target);
    const idx = attempts.get(tk) ?? 0;
    attempts.set(tk, idx + 1);
    const step = rungFor(target, idx);
    const res = step ? step[1](reel, target, cfg, { beats: inp.beats }) : null;
    const brief = { code: target.code, scene: target.scene, measured: target.measured, threshold: target.threshold, unit: target.unit };
    if (!res) {
      blocked.add(tk);
      traces.push({ n, defect: brief, rung: step ? step[0] : "none", note: "no patch can help", before: null, after: null,
                    target_after: target.severity, regressions: [], committed: false, reason: "no rung left: escalate to the human" });
      continue;
    }
    const after = await auditReel({ ...inp, reel: res.reel }, cfg);
    const tAfter = after.find((d) => key(d) === tk);
    const improved = !tAfter || tAfter.severity < target.severity - 1e-9;
    const regs = regressions(defects, after, eps, tk);
    const guardOn = !opts.ablate?.includes("no_guard");
    const commit = improved && (!guardOn || regs.length === 0);
    traces.push({ n, defect: brief, rung: res.rung, note: res.note, before: res.before, after: res.after,
                  target_after: tAfter ? tAfter.severity : null, regressions: regs, committed: commit,
                  reason: commit ? "target improved, nothing else worse" : !improved ? "target did not improve: rolled back" : "regression elsewhere: rolled back" });
    if (commit) { reel = res.reel; defects = after; }
    if (!defects.length) { status = "all_pass"; break; }
  }
  if (defects.length && status === "cap_reached" && defects.every((d) => blocked.has(key(d)))) status = "escalated";
  if (!defects.length) status = "all_pass";

  const out: LoopResult = { stage: opts.stage, version: 1, status, reel, gates_before, gates_after: defects,
                            score_before, score_after: score(defects), traces };
  if (opts.runsDir) {
    mkdirSync(opts.runsDir, { recursive: true });
    out.version = nextVersion(opts.runsDir, opts.stage);
    out.log_path = join(opts.runsDir, `${opts.stage}_v${out.version}.json`);
    writeFileSync(out.log_path, JSON.stringify(out, null, 2));
  }
  return out;
}
