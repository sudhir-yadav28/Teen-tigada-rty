// Runs every gate over a reel and returns the typed defects. Deterministic: same reel + same plates = same defects.
import { contrastGate } from "./contrast.ts";
import { NEUTRAL, PRESETS, gradeClipGate, gradedPlate } from "./grade.ts";
import { beatGate, fitGate, hookGate, marginGate, wordsGate } from "./simple.ts";
import type { Defect, GateConfig, Grade, PlateSet, ReelJson } from "./types.ts";

export interface AuditInput {
  reel: ReelJson;
  plates: PlateSet;                 // clean plates (no captions), up to 5 per scene
  frame: { w: number; h: number };
  beats?: number[];                 // beat grid in seconds; BEAT_DRIFT is skipped when absent
}

export function effectiveGrade(reel: ReelJson): Grade {
  return reel.vibe?.grade_params ?? (reel.vibe?.grade ? PRESETS[reel.vibe.grade] : undefined) ?? NEUTRAL;
}

export function cutTimes(reel: ReelJson): number[] {
  const out: number[] = [];
  let t = 0;
  const sc = reel.scenes ?? [];
  for (let i = 0; i < sc.length - 1; i++) { t += sc[i].duration_s; out.push(Math.round(t * 1e6) / 1e6); }
  return out;
}

export async function auditReel(inp: AuditInput, cfg: GateConfig): Promise<Defect[]> {
  const out: Defect[] = [];
  const scenes = inp.reel.scenes ?? [];
  if (!scenes.length) throw new Error("reel has no scenes to audit");
  const grade = effectiveGrade(inp.reel);
  const graded = JSON.stringify(grade) !== JSON.stringify(NEUTRAL);
  for (const sc of scenes) {
    const raw = inp.plates[sc.id];
    if (!raw || !raw.length) throw new Error(`scene ${sc.id}: no plates supplied`);
    const plates = graded ? await Promise.all(raw.map((p) => gradedPlate(p, grade))) : raw;
    const m = marginGate(sc.id, sc.caption, cfg); if (m) out.push(m);
    const w = wordsGate(sc.id, sc.caption, sc.duration_s, cfg); if (w) out.push(w);
    const f = fitGate(sc.id, sc.caption, inp.frame, cfg); if (f) out.push(f);
    const c = await contrastGate(sc.id, sc.caption, plates, cfg); if (c.defect) out.push(c.defect);
    if (graded) { const g = await gradeClipGate(sc.id, plates, cfg, raw); if (g) out.push(g); }
  }
  // The first scene's caption is on screen from t=0, so the "first second" test passes whenever it has text.
  const first = scenes[0].caption.text.trim() ? 0 : Infinity;
  if (inp.reel.story?.hook) out.push(...hookGate(inp.reel.story.hook, first, cfg));
  if (inp.beats && inp.beats.length) out.push(...beatGate(cutTimes(inp.reel), inp.beats, cfg));
  return out;
}

export const score = (defects: Defect[]): number => 1 / (1 + defects.reduce((a, d) => a + d.severity, 0));
