// Deterministic gates per stage (docs/PLAN.md sections 4 and 7). No LLM. Browser-safe.
// Every gate returns the defects it found AND how many checks it ran, so score = share of checks passed.
import { GENRES, type Defect, type DefectType, type Reel, type StageName } from "../shared/reel";
import { CONFIG } from "./config";
import { applyGrade, GRADES } from "./grades";
import { captionContrast, clipShares, hexContrast, type RawImage } from "./pixels";

export interface GateContext {
  /** Clean frame per scene id (no caption drawn), BEFORE grading. Pixel gates are skipped for scenes without one. */
  frames?: Record<string, RawImage>;
  /** Final render series: mean luminance (0..1) and mean abs diff to the previous frame (0..255) per frame. */
  render?: { fps: number; luma: number[]; diff: number[] };
}

export interface GateResult { defects: Defect[]; checks: number }

const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;
const isUrl = (s: string) => /^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(s);

function mk(stage: StageName, type: DefectType, target: string, measured: number, threshold: number, unit: string,
  higherIsWorse: boolean, message: string): Defect {
  const sev = threshold === 0 ? 1 : Math.abs(higherIsWorse ? measured - threshold : threshold - measured) / Math.abs(threshold);
  return { stage, type, target, measured: Math.round(measured * 1000) / 1000, threshold, unit, severity: Math.round(sev * 1000) / 1000, message };
}

export const PRESET_KEYWORDS: Record<string, string[]> = {
  cinematic_teal_orange: ["cinematic", "teal", "orange"], golden_hour: ["golden hour", "warm", "sunset"],
  clean_bright: ["bright", "clean", "minimal"], moody_dark: ["moody", "dark", "low key"], pastel_soft: ["pastel", "soft"],
  retro_film: ["retro", "film", "vintage"], black_white: ["black and white", "monochrome"], neon_night: ["neon", "night"],
};

export function gateStage(stage: StageName, reel: Reel, ctx: GateContext = {}): GateResult {
  const D: Defect[] = [];
  let checks = 0;
  const C = CONFIG;
  switch (stage) {
    case "genre": {
      checks++;
      if (!reel.genre || !(GENRES as readonly string[]).includes(reel.genre)) D.push(mk(stage, "BAD_ENUM", "genre", 0, 1, "valid", false, `genre "${reel.genre}" is not supported`));
      break;
    }
    case "ideas": {
      for (const idea of reel.ideas ?? []) {
        checks += 3;
        const hw = words(idea.hook);
        if (hw > C.hook_max_words) D.push(mk(stage, "WEAK_HOOK", idea.id, hw, C.hook_max_words, "words", true, `hook is ${hw} words (max ${C.hook_max_words})`));
        const total = idea.beats.reduce((a, b) => a + b.duration_s, 0);
        if (total < C.target_min_s || total > C.target_max_s)
          D.push(mk(stage, "LENGTH_MISMATCH", idea.id, total, total < C.target_min_s ? C.target_min_s : C.target_max_s, "s", total > C.target_max_s, `beats add up to ${total.toFixed(1)} s (want ${C.target_min_s} to ${C.target_max_s})`));
        const good = idea.sources.filter(isUrl).length;
        if (good < 1) D.push(mk(stage, "NO_SOURCE", idea.id, good, 1, "urls", false, "no valid source URL"));
      }
      if (!(reel.ideas ?? []).length) { checks++; D.push(mk(stage, "MISSING_FIELD", "ideas", 0, 1, "ideas", false, "no ideas")); }
      break;
    }
    case "story": {
      const s = reel.story;
      checks += 2;
      const missing = !s ? ["story"] : [
        !s.hook.trim() && "hook", !s.payoff.trim() && "payoff", s.beats.some((b) => !b.text.trim()) && "beats", !s.sources.length && "sources",
      ].filter(Boolean) as string[];
      if (missing.length) D.push(mk(stage, "MISSING_FIELD", "story", missing.length, 0, "fields missing", true, `missing: ${missing.join(", ")}`));
      if (s && !s.locked) D.push(mk(stage, "MISSING_FIELD", "story.locked", 0, 1, "locked", false, "story is not locked by the creator"));
      break;
    }
    case "vibe": {
      const v = reel.vibe;
      if (!v) { checks++; D.push(mk(stage, "MISSING_FIELD", "vibe", 0, 1, "vibe", false, "no vibe")); break; }
      checks += 2;
      const r = hexContrast(v.text_color, v.bg_color);
      if (r < C.contrast_normal) D.push(mk(stage, "LOW_CONTRAST", "vibe.text_on_bg", r, C.contrast_normal, ":1", false, `text on background is ${r.toFixed(2)}:1 (min ${C.contrast_normal}:1)`));
      if (!(C.allowed_fonts as readonly string[]).includes(v.font)) D.push(mk(stage, "FONT_NOT_ALLOWED", "vibe.font", 0, 1, "allowed", false, `font "${v.font}" is not in the allowed list`));
      for (const [id, frame] of Object.entries(ctx.frames ?? {})) {
        checks++;
        const { crushed, blown } = clipShares(applyGrade(frame, v.grade));
        const worst = Math.max(crushed, blown);
        if (worst > C.grade_clip_share) D.push(mk(stage, "GRADE_CLIP", `vibe.grade@${id}`, worst, C.grade_clip_share, "share", true, `${GRADES[v.grade.preset].label} ${crushed >= blown ? "crushes blacks" : "blows highlights"} on ${(worst * 100).toFixed(1)}% of ${id}`));
      }
      break;
    }
    case "references": {
      const preset = reel.vibe?.grade.preset;
      for (const ref of reel.references ?? []) {
        checks += 3;
        if (ref.queries.length < C.min_queries_per_scene) D.push(mk(stage, "MISSING_FIELD", `refs.${ref.scene}`, ref.queries.length, C.min_queries_per_scene, "queries", false, `${ref.queries.length} queries (min ${C.min_queries_per_scene})`));
        if (preset) {
          const kw = PRESET_KEYWORDS[preset];
          const off = ref.queries.filter((q) => !kw.some((k) => q.toLowerCase().includes(k)));
          if (off.length) D.push(mk(stage, "QUERY_OFF_PRESET", `refs.${ref.scene}`, off.length, 0, "queries", true, `${off.length} queries miss the ${preset} keywords`));
        }
        const bad = ref.links.filter((l) => !isUrl(l));
        if (bad.length) D.push(mk(stage, "BAD_LINK", `refs.${ref.scene}`, bad.length, 0, "links", true, `${bad.length} malformed links`));
      }
      break;
    }
    case "scenes": {
      const scenes = reel.scenes ?? [];
      const H = C.frame.height, W = C.frame.width;
      checks++;
      const total = scenes.reduce((a, s) => a + s.duration_s, 0);
      if (Math.abs(total - reel.target_s) > C.length_tolerance_s)
        D.push(mk(stage, "LENGTH_MISMATCH", "scenes", total, reel.target_s, "s", total > reel.target_s, `scenes add up to ${total.toFixed(1)} s, reel is ${reel.target_s} s`));
      if (scenes.length) {
        checks++;
        if (!scenes[0].caption.text.trim()) D.push(mk(stage, "WEAK_HOOK", scenes[0].id, 0, 1, "text at 0 s", false, "nothing written on screen in the first second"));
      }
      for (const s of scenes) {
        const c = s.caption;
        checks += 4;
        const edge = Math.min(c.x, c.y, 1 - (c.x + c.w), 1 - (c.y + c.h));
        if (edge < C.safe_margin) D.push(mk(stage, "MARGIN_CLIP", s.id, edge, C.safe_margin, "frac", false, `caption box is ${(edge * 100).toFixed(1)}% from the edge (min ${C.safe_margin * 100}%)`));
        const charsPerLine = Math.max(1, Math.floor((c.w * W) / (c.font_px * 0.56)));
        const lines = wrapCount(c.text, charsPerLine);
        const need = lines * c.font_px * 1.25, have = c.h * H;
        if (need > have) D.push(mk(stage, "TEXT_OVERFLOW", s.id, need / have, 1, "x box", true, `${lines} lines need ${Math.round(need)} px, box is ${Math.round(have)} px`));
        const wps = words(c.text) / s.duration_s;
        if (wps > C.max_words_per_s) D.push(mk(stage, "TEXT_TOO_LONG", s.id, wps, C.max_words_per_s, "words/s", true, `${wps.toFixed(1)} words per second (max ${C.max_words_per_s})`));
        const frame = ctx.frames?.[s.id];
        if (frame) {
          const graded = reel.vibe ? applyGrade(frame, reel.vibe.grade) : frame;
          const r = captionContrast(graded, c, c.color, c.scrim);
          const th = c.font_px >= C.large_text_px ? C.contrast_large : C.contrast_normal;
          if (r < th) D.push(mk(stage, "LOW_CONTRAST", s.id, r, th, ":1", false, `caption ${r.toFixed(2)}:1 on the graded frame (min ${th}:1)`));
        } else checks--;
      }
      break;
    }
    case "sound": {
      const s = reel.sound;
      if (!s) { checks++; D.push(mk(stage, "MISSING_FIELD", "sound", 0, 1, "sound", false, "no sound plan")); break; }
      const period = 60 / s.bpm;
      s.cut_times_s.forEach((t, i) => {
        checks++;
        const k = Math.round((t - s.beat_offset_s) / period);
        const drift = Math.abs(t - (s.beat_offset_s + k * period));
        if (drift > C.beat_tolerance_s) D.push(mk(stage, "BEAT_DRIFT", `cut${i}`, drift * 1000, C.beat_tolerance_s * 1000, "ms", true, `cut at ${t.toFixed(2)} s is ${Math.round(drift * 1000)} ms off the beat`));
      });
      break;
    }
    case "captions": {
      const caps = reel.captions ?? [];
      if (caps.length) {
        checks++;
        if (caps[0].t0 > C.first_text_by_s) D.push(mk(stage, "WEAK_HOOK", "captions[0]", caps[0].t0, C.first_text_by_s, "s", true, `first caption appears at ${caps[0].t0.toFixed(2)} s`));
      }
      caps.forEach((c, i) => {
        checks++;
        const wps = words(c.text) / Math.max(0.1, c.t1 - c.t0);
        if (wps > C.max_words_per_s) D.push(mk(stage, "TEXT_TOO_LONG", `captions[${i}]`, wps, C.max_words_per_s, "words/s", true, `caption ${i + 1} runs ${wps.toFixed(1)} words per second`));
      });
      const p = reel.post;
      if (p) {
        checks += 2;
        const maxC = C.post_caption_max_chars[p.platform], maxH = C.hashtags_max[p.platform];
        if (p.caption.length > maxC) D.push(mk(stage, "POST_TOO_LONG", "post.caption", p.caption.length, maxC, "chars", true, `post copy is ${p.caption.length} chars (max ${maxC} on ${p.platform})`));
        if (p.hashtags.length > maxH) D.push(mk(stage, "TOO_MANY_HASHTAGS", "post.hashtags", p.hashtags.length, maxH, "tags", true, `${p.hashtags.length} hashtags (max ${maxH} on ${p.platform})`));
      }
      break;
    }
    case "final": {
      const r = ctx.render;
      if (!r) break;
      checks += 2;
      const need = Math.max(3, Math.round(r.fps * 0.2));
      const black = longestRun(r.luma.map((l) => l < 0.01));
      const frozen = longestRun(r.diff.map((d) => d < 0.05)) + 1;
      if (black >= need) D.push(mk(stage, "DEAD_FRAME", "reel.black", black / r.fps, need / r.fps, "s", true, `${(black / r.fps).toFixed(2)} s of black frames`));
      if (frozen >= need * 3) D.push(mk(stage, "DEAD_FRAME", "reel.frozen", frozen / r.fps, (need * 3) / r.fps, "s", true, `${(frozen / r.fps).toFixed(2)} s of frozen frames`));
      break;
    }
  }
  return { defects: D, checks: Math.max(checks, 1) };
}

export function wrapCount(text: string, charsPerLine: number): number {
  let lines = 1, cur = 0;
  for (const w of text.split(/\s+/).filter(Boolean)) {
    const add = cur === 0 ? w.length : w.length + 1;
    if (cur + add > charsPerLine && cur > 0) { lines++; cur = w.length; } else cur += add;
  }
  return lines;
}

function longestRun(flags: boolean[]): number {
  let best = 0, cur = 0;
  for (const f of flags) { cur = f ? cur + 1 : 0; best = Math.max(best, cur); }
  return best;
}

export function score(r: GateResult): number {
  const failed = new Set(r.defects.map((d) => `${d.type}:${d.target}`)).size;
  return Math.max(0, Math.round((1 - failed / r.checks) * 1000) / 1000);
}
