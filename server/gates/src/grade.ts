// Grade presets as parameter JSON, a pixel model of them (used by the gates), and the GRADE_CLIP histogram gate.
// Preview is CSS/SVG and export is ffmpeg; this model is only what the gates measure. It is an approximation, so the
// final render audit measures the real exported frames.
import sharp from "sharp";
import { decodeRgb } from "./pixels.ts";
import type { Defect, GateConfig, Grade, Plate } from "./types.ts";

export const NEUTRAL: Grade = { exposure: 0, contrast: 0, saturation: 0, temperature: 0, tint: 0, fade: 0, vignette: 0, grain: 0 };

export const PRESETS: Record<string, Grade> = {
  clean:      { ...NEUTRAL },
  warm_film:  { exposure: 0.05, contrast: 0.10, saturation: 0.05, temperature: 0.25, tint: 0.05, fade: 0.10, vignette: 0.20, grain: 0.15 },
  cool_tech:  { exposure: 0, contrast: 0.15, saturation: -0.05, temperature: -0.25, tint: 0, fade: 0, vignette: 0.10, grain: 0 },
  moody_dark: { exposure: -0.20, contrast: 0.25, saturation: -0.15, temperature: -0.05, tint: 0, fade: 0.05, vignette: 0.35, grain: 0.10 },
  bright_pop: { exposure: 0.20, contrast: 0.10, saturation: 0.30, temperature: 0.05, tint: 0, fade: 0, vignette: 0, grain: 0 },
  faded_vhs:  { exposure: 0.05, contrast: -0.15, saturation: -0.20, temperature: 0.10, tint: 0.10, fade: 0.30, vignette: 0.25, grain: 0.35 },
  mono:       { exposure: 0, contrast: 0.20, saturation: -1, temperature: 0, tint: 0, fade: 0.05, vignette: 0.15, grain: 0.10 },
  teal_orange:{ exposure: 0, contrast: 0.20, saturation: 0.15, temperature: 0.15, tint: -0.10, fade: 0.05, vignette: 0.15, grain: 0 },
};

const clamp8 = (v: number): number => Math.max(0, Math.min(255, v));

/** Apply a grade to RGB bytes (sRGB space, per pixel). Vignette and grain are ignored: they do not change what the gates see at the caption box. */
export function applyGrade(data: Uint8Array, g: Grade): Uint8Array {
  const out = new Uint8Array(data.length);
  const gain = Math.pow(2, g.exposure);
  const cf = 1 + g.contrast;
  for (let i = 0; i < data.length; i += 3) {
    let r = data[i] * gain, gg = data[i + 1] * gain, b = data[i + 2] * gain;
    r = (r - 128) * cf + 128; gg = (gg - 128) * cf + 128; b = (b - 128) * cf + 128;
    const y = 0.2126 * r + 0.7152 * gg + 0.0722 * b;
    const s = 1 + g.saturation;
    r = y + (r - y) * s; gg = y + (gg - y) * s; b = y + (b - y) * s;
    r += g.temperature * 20; b -= g.temperature * 20; gg += g.tint * 20;
    const lift = g.fade * 60;                       // fade raises the black point
    r = lift + r * (1 - lift / 255); gg = lift + gg * (1 - lift / 255); b = lift + b * (1 - lift / 255);
    out[i] = clamp8(Math.round(r)); out[i + 1] = clamp8(Math.round(gg)); out[i + 2] = clamp8(Math.round(b));
  }
  return out;
}

/** Re-encode a plate with the grade applied, so the contrast gate can measure what the viewer will see. */
export async function gradedPlate(plate: Plate, g: Grade): Promise<Buffer> {
  const raw = await decodeRgb(plate, undefined, 480);
  const px = applyGrade(raw.data, g);
  return sharp(Buffer.from(px), { raw: { width: raw.width, height: raw.height, channels: 3 } }).png().toBuffer();
}

async function clipShare(plate: Plate, cfg: GateConfig): Promise<{ share: number; dark: number; clipped: number }> {
  const raw = await decodeRgb(plate, undefined, 160);
  let clipped = 0, dark = 0;
  const n = raw.width * raw.height;
  for (let i = 0; i < n; i++) {
    const y = 0.2126 * raw.data[i * 3] + 0.7152 * raw.data[i * 3 + 1] + 0.0722 * raw.data[i * 3 + 2];
    if (y <= cfg.grade.crushed_luma) { clipped++; dark++; } else if (y >= cfg.grade.blown_luma) clipped++;
  }
  return { share: clipped / n, dark, clipped };
}

/**
 * GRADE_CLIP: share of pixels the GRADE pushed to black or white, beyond what the source already had.
 * `plates` are graded; `baseline` are the same frames before grading. A naturally bright shot is not a grade defect.
 */
export async function gradeClipGate(sceneId: string, plates: Plate[], cfg: GateConfig, baseline?: Plate[]): Promise<Defect | null> {
  if (baseline) {
    let worstAdd = 0, at = 0, sd: "crushed" | "blown" = "crushed";
    for (let p = 0; p < plates.length; p++) {
      const g = await clipShare(plates[p], cfg), b = await clipShare(baseline[p], cfg);
      const add = g.share - b.share;
      if (add > worstAdd + 1e-12) { worstAdd = add; at = p; sd = g.dark - b.dark >= (g.clipped - b.clipped) / 2 ? "crushed" : "blown"; }
    }
    const th0 = cfg.grade.max_clipped_share;
    if (worstAdd <= th0) return null;
    const pct0 = plates.length > 1 ? Math.round((at / (plates.length - 1)) * 100) : 0;
    return { code: "GRADE_CLIP", scene: sceneId, measured: worstAdd, threshold: th0, unit: "fraction", severity: (worstAdd - th0) / th0,
             detail: "the grade crushed or blew pixels the source did not", frame_ref: `${sceneId}@${pct0}%`, meta: { side: sd } };
  }
  let worst = 0, worstAt = 0, side: "crushed" | "blown" = "crushed";
  for (let p = 0; p < plates.length; p++) {
    const raw = await decodeRgb(plates[p], undefined, 160);
    let clipped = 0, dark = 0;
    const n = raw.width * raw.height;
    for (let i = 0; i < n; i++) {
      const y = 0.2126 * raw.data[i * 3] + 0.7152 * raw.data[i * 3 + 1] + 0.0722 * raw.data[i * 3 + 2];
      if (y <= cfg.grade.crushed_luma) { clipped++; dark++; }
      else if (y >= cfg.grade.blown_luma) clipped++;
    }
    const share = clipped / n;
    if (share > worst + 1e-12) { worst = share; worstAt = p; side = dark * 2 >= clipped ? "crushed" : "blown"; }
  }
  const th = cfg.grade.max_clipped_share;
  if (worst <= th) return null;
  const pct = plates.length > 1 ? Math.round((worstAt / (plates.length - 1)) * 100) : 0;
  return { code: "GRADE_CLIP", scene: sceneId, measured: worst, threshold: th, unit: "fraction", severity: (worst - th) / th,
           detail: "crushed or blown pixels after the grade", frame_ref: `${sceneId}@${pct}%`, meta: { side } };
}
