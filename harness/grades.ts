// Colour grade presets (docs/PLAN.md section 4). One JSON of parameters drives both the live CSS preview and the
// ffmpeg export, so what the creator sees is what exports. Browser-safe.
import type { Grade } from "../shared/reel";
import type { RawImage } from "./pixels";

type P = Omit<Grade, "preset">;
export const GRADES: Record<Grade["preset"], P & { label: string; look: string }> = {
  cinematic_teal_orange: { label: "Cinematic teal and orange", look: "Cool shadows, warm highlights, firm contrast", exposure: 0, contrast: 1.15, saturation: 1.1, temperature: 0.15, tint: -0.05, fade: 0, vignette: 0.25, grain: 0.05 },
  golden_hour: { label: "Golden hour", look: "Warm, soft, lifted blacks", exposure: 0.05, contrast: 0.95, saturation: 1.1, temperature: 0.3, tint: 0.05, fade: 0.08, vignette: 0.15, grain: 0.03 },
  clean_bright: { label: "Clean and bright", look: "Neutral, crisp, high key", exposure: 0.1, contrast: 1.05, saturation: 1.0, temperature: 0, tint: 0, fade: 0, vignette: 0, grain: 0 },
  moody_dark: { label: "Moody dark", look: "Deep blacks, muted colour, strong contrast", exposure: -0.12, contrast: 1.25, saturation: 0.75, temperature: -0.1, tint: 0, fade: 0, vignette: 0.35, grain: 0.06 },
  pastel_soft: { label: "Pastel soft", look: "Low contrast, light desaturated tones", exposure: 0.08, contrast: 0.85, saturation: 0.7, temperature: 0.05, tint: 0.05, fade: 0.12, vignette: 0, grain: 0 },
  retro_film: { label: "Retro film", look: "Faded blacks, warm cast, light grain", exposure: 0, contrast: 0.95, saturation: 0.85, temperature: 0.2, tint: 0.03, fade: 0.15, vignette: 0.2, grain: 0.12 },
  black_white: { label: "Black and white", look: "High-contrast monochrome", exposure: 0, contrast: 1.2, saturation: 0, temperature: 0, tint: 0, fade: 0, vignette: 0.2, grain: 0.05 },
  neon_night: { label: "Neon night", look: "Saturated magenta and cyan, dark base", exposure: -0.08, contrast: 1.15, saturation: 1.35, temperature: -0.15, tint: 0.15, fade: 0, vignette: 0.3, grain: 0.04 },
};

/** Fixed genre/mood -> preset table. An LLM may override it, but must give a one-line reason (shown in the UI). */
const BY_GENRE: Record<string, Grade["preset"]> = {
  "startup-story": "cinematic_teal_orange", "tech-explainer": "clean_bright", travel: "golden_hour", food: "pastel_soft",
  fitness: "moody_dark", motivation: "moody_dark", education: "clean_bright", "product-launch": "neon_night",
};
const BY_MOOD: Record<string, Grade["preset"]> = {
  nostalgic: "retro_film", emotional: "black_white", dark: "moody_dark", playful: "pastel_soft", night: "neon_night",
  warm: "golden_hour", bright: "clean_bright", dramatic: "cinematic_teal_orange",
};

export function recommendGrade(genre: string, mood = ""): { preset: Grade["preset"]; reason: string } {
  const m = mood.toLowerCase();
  for (const key of Object.keys(BY_MOOD)) {
    if (m.includes(key)) return { preset: BY_MOOD[key], reason: `Mood "${mood}" maps to ${GRADES[BY_MOOD[key]].label}` };
  }
  const p = BY_GENRE[genre] ?? "clean_bright";
  return { preset: p, reason: `Genre "${genre}" maps to ${GRADES[p].label} by default` };
}

export function gradeFor(preset: Grade["preset"]): Grade {
  const { label: _l, look: _k, ...p } = GRADES[preset];
  return { preset, ...p };
}

/** CSS filter for the live preview. */
export function gradeToCss(g: Grade): string {
  const sepia = Math.max(0, g.temperature) * 0.6 + g.fade * 0.5;
  const hue = Math.round(g.tint * 40 - Math.min(0, g.temperature) * 30);
  return [`brightness(${(1 + g.exposure).toFixed(3)})`, `contrast(${(g.contrast * (1 - g.fade * 0.5)).toFixed(3)})`,
    `saturate(${g.saturation.toFixed(3)})`, `sepia(${sepia.toFixed(3)})`, `hue-rotate(${hue}deg)`].join(" ");
}

/** ffmpeg -vf chain for the export (eq + colorbalance + vignette + noise; no text filters). */
export function gradeToFfmpeg(g: Grade): string {
  const parts = [`eq=brightness=${(g.exposure * 0.5).toFixed(3)}:contrast=${g.contrast.toFixed(3)}:saturation=${g.saturation.toFixed(3)}`];
  if (g.temperature || g.tint) {
    const t = g.temperature * 0.3, ti = g.tint * 0.3;
    parts.push(`colorbalance=rs=${t.toFixed(3)}:bs=${(-t).toFixed(3)}:gm=${(-ti).toFixed(3)}:rh=${(t / 2).toFixed(3)}:bh=${(-t / 2).toFixed(3)}`);
  }
  if (g.fade > 0) parts.push(`curves=all='0/${g.fade.toFixed(3)} 1/1'`);
  if (g.vignette > 0) parts.push(`vignette=angle=${(0.3 + g.vignette).toFixed(3)}`);
  if (g.grain > 0) parts.push(`noise=alls=${Math.round(g.grain * 60)}:allf=t`);
  return parts.join(",");
}

/** Apply a grade to raw RGB(A) pixels in code (same parameters), so gates can measure the graded frame. */
export function applyGrade(img: RawImage, g: Grade): RawImage {
  const out = new Uint8ClampedArray(img.data.length);
  const lift = g.fade * 255, gain = 1 + g.exposure;
  for (let i = 0; i < img.data.length; i += img.channels) {
    let r = img.data[i] * gain, gr = img.data[i + 1] * gain, b = img.data[i + 2] * gain;
    const l = 0.299 * r + 0.587 * gr + 0.114 * b;
    r = l + (r - l) * g.saturation; gr = l + (gr - l) * g.saturation; b = l + (b - l) * g.saturation;
    r = (r - 128) * g.contrast + 128 + g.temperature * 25; gr = (gr - 128) * g.contrast + 128 + g.tint * -15;
    b = (b - 128) * g.contrast + 128 - g.temperature * 25;
    out[i] = lift + r * (1 - g.fade); out[i + 1] = lift + gr * (1 - g.fade); out[i + 2] = lift + b * (1 - g.fade);
    if (img.channels === 4) out[i + 3] = img.data[i + 3];
  }
  return { width: img.width, height: img.height, channels: img.channels, data: out };
}
