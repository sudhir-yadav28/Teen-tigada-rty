// Typed patches: one fixed repair per defect type, tried as a ladder (rung = how many tries this target already had).
// A patch returns a NEW reel (never mutates). null = no patch left -> escalate to the creator. Browser-safe.
import type { Defect, Reel } from "../shared/reel";
import { CONFIG } from "./config";
import { hexContrast } from "./pixels";

export interface Patch { name: string; apply: (r: Reel) => Reel; }

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));
const sceneIdx = (r: Reel, id: string) => (r.scenes ?? []).findIndex((s) => s.id === id);
const trimTo = (text: string, n: number) => text.trim().split(/\s+/).slice(0, Math.max(1, n)).join(" ");

export function patchFor(d: Defect, reel: Reel, rung: number): Patch | null {
  const C = CONFIG;
  const sceneFix = (name: string, f: (s: NonNullable<Reel["scenes"]>[number]) => void): Patch => ({
    name, apply: (r) => { const o = clone(r); const i = sceneIdx(o, d.target); if (i >= 0) f(o.scenes![i]); return o; },
  });
  switch (d.type) {
    case "LOW_CONTRAST": {
      if (d.stage === "vibe") {
        if (rung > 1) return null;
        return { name: rung === 0 ? "nudge_text_lightness" : "flip_text_color", apply: (r) => {
          const o = clone(r); const v = o.vibe!;
          v.text_color = hexContrast("#FFFFFF", v.bg_color) >= hexContrast("#111111", v.bg_color) ? "#FFFFFF" : "#111111";
          return o; } };
      }
      if (rung === 0) return sceneFix("add_scrim", (s) => { s.caption.scrim = Math.max(0.55, Math.min(0.85, s.caption.scrim + 0.55)); });
      if (rung === 1) return sceneFix("flip_text_color", (s) => {
        s.caption.color = s.caption.color.toUpperCase() === "#FFFFFF" ? "#111111" : "#FFFFFF"; s.caption.scrim = 0; });
      if (rung === 2) return sceneFix("move_caption", (s) => { s.caption.y = Math.max(C.safe_margin, s.caption.y - 0.25); });
      return null;
    }
    case "MARGIN_CLIP":
      if (rung === 0) return sceneFix("pull_into_safe_area", (s) => {
        const c = s.caption, m = C.safe_margin;
        c.w = Math.min(c.w, 1 - 2 * m); c.h = Math.min(c.h, 1 - 2 * m);
        c.x = Math.min(Math.max(c.x, m), 1 - m - c.w); c.y = Math.min(Math.max(c.y, m), 1 - m - c.h); });
      if (rung === 1) return sceneFix("shrink_font", (s) => { s.caption.font_px = Math.round(s.caption.font_px * 0.85); });
      return null;
    case "TEXT_OVERFLOW":
      if (rung === 0) return sceneFix("shrink_font", (s) => { s.caption.font_px = Math.max(36, Math.round(s.caption.font_px / Math.max(1.05, d.measured) ** 0.5)); });
      if (rung === 1) return sceneFix("grow_box", (s) => { const c = s.caption; const nh = Math.min(0.4, c.h * d.measured * 1.05); c.y = Math.max(C.safe_margin, c.y - (nh - c.h)); c.h = nh; });
      if (rung === 2) return sceneFix("shrink_font", (s) => { s.caption.font_px = Math.max(32, Math.round(s.caption.font_px * 0.8)); });
      return null;
    case "TEXT_TOO_LONG":
      if (rung > 0) return null;
      if (d.target.startsWith("captions[")) {
        const i = Number(d.target.slice(9, -1));
        return { name: "trim_caption_words", apply: (r) => { const o = clone(r); const c = o.captions![i];
          c.text = trimTo(c.text, Math.floor(C.max_words_per_s * (c.t1 - c.t0))); return o; } };
      }
      return sceneFix("trim_caption_words", (s) => { s.caption.text = trimTo(s.caption.text, Math.floor(C.max_words_per_s * s.duration_s)); });
    case "WEAK_HOOK":
      if (rung > 0) return null;
      if (d.stage === "ideas") return { name: "trim_hook", apply: (r) => { const o = clone(r);
        const idea = o.ideas!.find((x) => x.id === d.target)!; idea.hook = trimTo(idea.hook, C.hook_max_words); return o; } };
      if (d.stage === "captions") return { name: "move_first_caption_to_0s", apply: (r) => { const o = clone(r); o.captions![0].t0 = 0; return o; } };
      return null;
    case "LENGTH_MISMATCH":
      if (rung > 0) return null;
      if (d.stage === "ideas") return { name: "rescale_beats", apply: (r) => { const o = clone(r);
        const idea = o.ideas!.find((x) => x.id === d.target)!; const tot = idea.beats.reduce((a, b) => a + b.duration_s, 0);
        const want = Math.min(C.target_max_s, Math.max(C.target_min_s, tot));
        idea.beats.forEach((b) => { b.duration_s = Math.round((b.duration_s * want / tot) * 100) / 100; }); return o; } };
      if (d.stage === "scenes") return { name: "rescale_scene_durations", apply: (r) => { const o = clone(r);
        const tot = o.scenes!.reduce((a, s) => a + s.duration_s, 0);
        o.scenes!.forEach((s) => { s.duration_s = Math.round((s.duration_s * o.target_s / tot) * 100) / 100; }); return o; } };
      return null;
    case "FONT_NOT_ALLOWED":
      return rung > 0 ? null : { name: "fallback_font", apply: (r) => { const o = clone(r); o.vibe!.font = "Inter"; return o; } };
    case "GRADE_CLIP":
      if (rung > 1) return null;
      return { name: rung === 0 ? "soften_contrast_lift_shadows" : "soften_more", apply: (r) => { const o = clone(r); const g = o.vibe!.grade;
        g.contrast = Math.max(0.8, g.contrast * 0.88); g.fade = Math.min(0.2, g.fade + 0.05); g.exposure = g.exposure < 0 ? g.exposure / 2 : g.exposure * 0.7; return o; } };
    case "QUERY_OFF_PRESET":
      return rung > 0 ? null : { name: "add_preset_keyword", apply: (r) => { const o = clone(r);
        const ref = o.references!.find((x) => `refs.${x.scene}` === d.target)!; const kw = PRESET_KW(o);
        ref.queries = ref.queries.map((q) => (q.toLowerCase().includes(kw) ? q : `${q} ${kw}`)); return o; } };
    case "BAD_LINK":
      return rung > 0 ? null : { name: "drop_malformed_links", apply: (r) => { const o = clone(r);
        const ref = o.references!.find((x) => `refs.${x.scene}` === d.target)!; ref.links = ref.links.filter((l) => /^https?:\/\//.test(l)); return o; } };
    case "BEAT_DRIFT":
      return rung > 0 ? null : { name: "snap_cuts_to_beat", apply: (r) => { const o = clone(r); const s = o.sound!; const p = 60 / s.bpm;
        s.cut_times_s = s.cut_times_s.map((t) => Math.round((s.beat_offset_s + Math.round((t - s.beat_offset_s) / p) * p) * 1000) / 1000); return o; } };
    case "POST_TOO_LONG":
      return rung > 0 ? null : { name: "trim_post_copy", apply: (r) => { const o = clone(r); const p = o.post!;
        p.caption = p.caption.slice(0, CONFIG.post_caption_max_chars[p.platform] - 1).replace(/\s+\S*$/, "") + "…"; return o; } };
    case "TOO_MANY_HASHTAGS":
      return rung > 0 ? null : { name: "keep_top_hashtags", apply: (r) => { const o = clone(r); const p = o.post!;
        p.hashtags = p.hashtags.slice(0, CONFIG.hashtags_max[p.platform]); return o; } };
    default:
      return null;   // BAD_ENUM, MISSING_FIELD, NO_SOURCE, DEAD_FRAME, SCENE_MISMATCH: needs the creator or a re-render
  }
}

function PRESET_KW(r: Reel): string {
  const p = r.vibe?.grade.preset ?? "clean_bright";
  return ({ cinematic_teal_orange: "cinematic", golden_hour: "golden hour", clean_bright: "bright", moody_dark: "moody",
    pastel_soft: "pastel", retro_film: "retro", black_white: "black and white", neon_night: "neon" } as Record<string, string>)[p];
}
