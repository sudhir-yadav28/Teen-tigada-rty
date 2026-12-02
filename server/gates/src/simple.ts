// Plain-arithmetic gates: margin, words per second, hook, text fit, beat drift. No pixels, no LLM.
import type { CaptionProps, Defect, GateConfig } from "./types.ts";

export const wordCount = (t: string): number => (t.trim() ? t.trim().split(/\s+/).length : 0);

/** Distance (fraction of the frame) from the caption box to the nearest frame edge. Negative = outside the frame. */
export function marginOf(c: CaptionProps): number {
  return Math.min(c.x, c.y, 1 - (c.x + c.w), 1 - (c.y + c.h));
}

export function marginGate(sceneId: string, c: CaptionProps, cfg: GateConfig): Defect | null {
  const m = marginOf(c), th = cfg.margin.frac;
  if (m >= th - 1e-12) return null;
  return { code: "MARGIN_CLIP", scene: sceneId, measured: m, threshold: th, unit: "fraction", severity: (th - m) / th,
           detail: "caption box is closer to the frame edge than the safe margin" };
}

export function wordsGate(sceneId: string, c: CaptionProps, durationS: number, cfg: GateConfig): Defect | null {
  if (!(durationS > 0)) throw new Error(`scene ${sceneId}: duration must be positive`);
  const wps = wordCount(c.text) / durationS, th = cfg.words.max_per_second;
  if (wps <= th + 1e-12) return null;
  return { code: "TEXT_TOO_LONG", scene: sceneId, measured: wps, threshold: th, unit: "words/s", severity: (wps - th) / th,
           detail: `${wordCount(c.text)} words in ${durationS}s` };
}

/** Rough fit test with no font metrics: do the wrapped lines fit the box height? */
export function fitGate(sceneId: string, c: CaptionProps, frame: { w: number; h: number }, cfg: GateConfig): Defect | null {
  const boxW = c.w * frame.w, boxH = c.h * frame.h;
  const charsPerLine = Math.max(1, Math.floor(boxW / (c.font_px * cfg.text_fit.avg_char_width_em)));
  let lines = 1, cur = 0;
  for (const w of c.text.trim().split(/\s+/).filter(Boolean)) {
    const need = (cur ? cur + 1 : 0) + w.length;
    if (cur && need > charsPerLine) { lines++; cur = w.length; } else cur = need;
  }
  const need = lines * c.font_px * cfg.text_fit.line_height_em;
  if (need <= boxH + 1e-9) return null;
  return { code: "TEXT_OVERFLOW", scene: sceneId, measured: need / boxH, threshold: 1, unit: "ratio", severity: need / boxH - 1,
           detail: `${lines} lines need ${Math.round(need)}px, the box is ${Math.round(boxH)}px high` };
}

/** WEAK_HOOK: the hook is too long, or nothing is on screen in the first second. */
export function hookGate(hook: string, firstTextAtS: number, cfg: GateConfig): Defect[] {
  const out: Defect[] = [];
  const n = wordCount(hook);
  if (n > cfg.hook.max_words) out.push({ code: "WEAK_HOOK", measured: n, threshold: cfg.hook.max_words, unit: "words",
    severity: (n - cfg.hook.max_words) / cfg.hook.max_words, detail: "hook is too long" });
  if (firstTextAtS > cfg.hook.first_text_max_s + 1e-12) out.push({ code: "WEAK_HOOK", measured: firstTextAtS, threshold: cfg.hook.first_text_max_s,
    unit: "s", severity: (firstTextAtS - cfg.hook.first_text_max_s) / cfg.hook.first_text_max_s, detail: "nothing on screen in the first second" });
  return out;
}

export function nearestBeat(t: number, beats: number[]): number {
  if (!beats.length) throw new Error("beat grid is empty");
  return beats.reduce((best, b) => (Math.abs(b - t) < Math.abs(best - t) ? b : best), beats[0]);
}

/** Beat grid for a BPM: 0, 60/bpm, 2*60/bpm ... up to the reel length. */
export function beatGrid(bpm: number, lengthS: number): number[] {
  if (!(bpm > 0)) throw new Error("bpm must be positive");
  const step = 60 / bpm, out: number[] = [];
  for (let i = 0; i * step <= lengthS + 1e-9; i++) out.push(Math.round(i * step * 1e6) / 1e6);
  return out;
}

export function beatGate(cutTimesS: number[], beats: number[], cfg: GateConfig): Defect[] {
  const th = cfg.beat.max_drift_ms;
  const out: Defect[] = [];
  cutTimesS.forEach((t, i) => {
    const drift = Math.abs(t - nearestBeat(t, beats)) * 1000;
    if (drift > th + 1e-9) out.push({ code: "BEAT_DRIFT", scene: `cut${i}`, measured: drift, threshold: th, unit: "ms", severity: (drift - th) / th,
      detail: `cut at ${t}s is ${drift.toFixed(0)} ms from the nearest beat` });
  });
  return out;
}
