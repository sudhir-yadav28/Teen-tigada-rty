// Typed patches. Each rung is a pure function: reel in, new reel out (or null when it cannot help). Nothing mutates its input.
import { effectiveGrade } from "./audit.ts";
import { marginOf, nearestBeat, wordCount } from "./simple.ts";
import type { Defect, GateConfig, Grade, ReelJson, Scene } from "./types.ts";

export interface PatchResult { reel: ReelJson; rung: string; scene?: string; before: unknown; after: unknown; note: string }
export type Rung = (reel: ReelJson, d: Defect, cfg: GateConfig, ctx: { beats?: number[] }) => PatchResult | null;

const sceneOf = (reel: ReelJson, id?: string): Scene | undefined => reel.scenes?.find((s) => s.id === id);
const round = (v: number, n = 4): number => Math.round(v * 10 ** n) / 10 ** n;

function withScene(reel: ReelJson, id: string, fn: (s: Scene) => void): ReelJson {
  const next = structuredClone(reel);
  const s = next.scenes!.find((x) => x.id === id)!;
  fn(s);
  return next;
}

/** Raise the black plate behind the caption to the next step above the current one. */
const set_scrim: Rung = (reel, d, cfg) => {
  const sc = sceneOf(reel, d.scene); if (!sc) return null;
  const nxt = cfg.patch.scrim_steps.find((s) => s > sc.caption.scrim + 1e-9);
  if (nxt === undefined) return null;
  return { reel: withScene(reel, sc.id, (s) => { s.caption.scrim = nxt; }), rung: "set_scrim", scene: sc.id,
           before: sc.caption.scrim, after: nxt, note: `scrim ${sc.caption.scrim} -> ${nxt}` };
};

const flip_text_color: Rung = (reel, d, cfg) => {
  const sc = sceneOf(reel, d.scene); if (!sc) return null;
  const cur = sc.caption.color.toUpperCase();
  const nxt = cfg.patch.flip_colors.find((c) => c.toUpperCase() !== cur);
  if (!nxt) return null;
  return { reel: withScene(reel, sc.id, (s) => { s.caption.color = nxt; }), rung: "flip_text_color", scene: sc.id,
           before: cur, after: nxt, note: `text ${cur} -> ${nxt}` };
};

/** Move the caption box inside the safe margin; if it is too wide to fit, narrow it too. */
const shift_caption: Rung = (reel, d, cfg) => {
  const sc = sceneOf(reel, d.scene); if (!sc) return null;
  const m = cfg.margin.frac, c = sc.caption;
  const w = Math.min(c.w, 1 - 2 * m), h = Math.min(c.h, 1 - 2 * m);
  const x = Math.min(Math.max(c.x, m), 1 - m - w), y = Math.min(Math.max(c.y, m), 1 - m - h);
  const next = { ...c, x: round(x), y: round(y), w: round(w), h: round(h) };
  if (marginOf(next) < m - 1e-9) return null;
  if (next.x === c.x && next.y === c.y && next.w === c.w && next.h === c.h) return null;
  return { reel: withScene(reel, sc.id, (s) => { Object.assign(s.caption, next); }), rung: "shift_caption", scene: sc.id,
           before: { x: c.x, y: c.y, w: c.w, h: c.h }, after: { x: next.x, y: next.y, w: next.w, h: next.h }, note: "moved the box inside the safe margin" };
};

const shrink_font: Rung = (reel, d, cfg) => {
  const sc = sceneOf(reel, d.scene); if (!sc) return null;
  const nxt = Math.floor(sc.caption.font_px * cfg.patch.shrink_factor);
  if (nxt < cfg.patch.min_font_px || nxt >= sc.caption.font_px) return null;
  return { reel: withScene(reel, sc.id, (s) => { s.caption.font_px = nxt; }), rung: "shrink_font", scene: sc.id,
           before: sc.caption.font_px, after: nxt, note: `font ${sc.caption.font_px}px -> ${nxt}px` };
};

/** Rule-based trim to the word budget (words_per_s * duration). The LLM rewrite can replace this rung, but the code rechecks the count. */
export function trimWords(text: string, maxWords: number): string {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length <= maxWords) return text.trim();
  let kept = words.slice(0, Math.max(1, maxWords));
  while (kept.length > 1 && /^(and|or|but|the|a|an|of|to|in|on|for|with|that|which)$/i.test(kept[kept.length - 1])) kept = kept.slice(0, -1);
  return kept.join(" ").replace(/[,;:\-]+$/, "");
}

const trim_caption: Rung = (reel, d, cfg) => {
  const sc = sceneOf(reel, d.scene); if (!sc) return null;
  const budget = Math.floor(cfg.words.max_per_second * sc.duration_s + 1e-9);
  if (budget < 1) return null;
  const nt = trimWords(sc.caption.text, budget);
  if (nt === sc.caption.text.trim() || wordCount(nt) > budget) return null;
  return { reel: withScene(reel, sc.id, (s) => { s.caption.text = nt; }), rung: "trim_caption", scene: sc.id,
           before: sc.caption.text, after: nt, note: `${wordCount(sc.caption.text)} -> ${wordCount(nt)} words` };
};

const trim_hook: Rung = (reel, d, cfg) => {
  const h = reel.story?.hook; if (!h || d.unit !== "words") return null;
  const nt = trimWords(h, cfg.hook.max_words);
  if (nt === h.trim() || wordCount(nt) > cfg.hook.max_words) return null;
  const next = structuredClone(reel); next.story!.hook = nt;
  return { reel: next, rung: "trim_hook", before: h, after: nt, note: `hook ${wordCount(h)} -> ${wordCount(nt)} words` };
};

/** Move one cut onto the nearest beat. The next scene absorbs the change so the total length stays fixed. */
const snap_cut: Rung = (reel, d, _cfg, ctx) => {
  if (!ctx.beats?.length || !d.scene) return null;
  const i = Number(d.scene.replace("cut", ""));
  const sc = reel.scenes ?? [];
  if (!Number.isInteger(i) || i < 0 || i >= sc.length - 1) return null;
  let t = 0; for (let k = 0; k <= i; k++) t += sc[k].duration_s;
  const target = nearestBeat(t, ctx.beats);
  const delta = target - t;
  const nextDur = sc[i + 1].duration_s - delta, thisDur = sc[i].duration_s + delta;
  if (thisDur < 0.3 || nextDur < 0.3) return null;
  const next = structuredClone(reel);
  next.scenes![i].duration_s = round(thisDur); next.scenes![i + 1].duration_s = round(nextDur);
  return { reel: next, rung: "snap_cut", scene: d.scene, before: round(t), after: round(target), note: `cut ${round(t)}s -> ${round(target)}s` };
};

/** Pull the grade back: crushed blacks get lifted (exposure up, contrast down); blown whites get pulled down. */
const soften_grade: Rung = (reel, d, cfg) => {
  const g = effectiveGrade(reel);
  const side = (d.meta?.side as string) ?? "crushed";
  const next: Grade = { ...g };
  next.contrast = round(Math.max(-0.5, g.contrast - cfg.patch.grade_soften_step));
  next.exposure = round(g.exposure + (side === "crushed" ? cfg.patch.grade_lift_step : -cfg.patch.grade_lift_step));
  if (side === "crushed") next.fade = round(Math.min(0.5, g.fade + 0.05));
  if (JSON.stringify(next) === JSON.stringify(g)) return null;
  const out = structuredClone(reel);
  out.vibe = { palette: [], font: "Inter", motion: "", cuts_per_10s: 0, ...(out.vibe ?? {}), grade_params: next };
  return { reel: out, rung: "soften_grade", before: g, after: next, note: `grade ${side}: contrast ${g.contrast} -> ${next.contrast}, exposure ${g.exposure} -> ${next.exposure}` };
};

/** The ladder per defect code, cheapest and least visible first. */
export const LADDER: Record<string, [string, Rung][]> = {
  LOW_CONTRAST: [["set_scrim", set_scrim], ["set_scrim", set_scrim], ["set_scrim", set_scrim], ["flip_text_color", flip_text_color]],
  MARGIN_CLIP: [["shift_caption", shift_caption]],
  TEXT_TOO_LONG: [["trim_caption", trim_caption]],
  TEXT_OVERFLOW: [["shrink_font", shrink_font], ["shrink_font", shrink_font], ["trim_caption", trim_caption]],
  WEAK_HOOK: [["trim_hook", trim_hook]],
  BEAT_DRIFT: [["snap_cut", snap_cut]],
  GRADE_CLIP: [["soften_grade", soften_grade], ["soften_grade", soften_grade]],
};

/** The nth rung for a defect. Repeated rung names mean "apply again", so each retry is a bigger step. */
export function rungFor(d: Defect, attemptIndex: number): [string, Rung] | null {
  const lad = LADDER[d.code];
  return lad && attemptIndex < lad.length ? lad[attemptIndex] : null;
}
