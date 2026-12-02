import { contrastRatio, hexToRgb, linear, luminance } from "./wcag.ts";
import { decodeRgb } from "./pixels.ts";
import type { CaptionProps, Defect, GateConfig, Plate } from "./types.ts";

/**
 * Worst-case contrast of the caption colour against the clean plate under the caption box.
 * The scrim (a black plate of opacity s) is modelled exactly: each background channel becomes channel * (1 - s) in sRGB space.
 * Returns the ratio that `percentile` percent of the pixels meet or beat (95th percentile worst case = 5th percentile of ratios).
 */
export async function regionContrast(plate: Plate, cap: CaptionProps, percentile: number): Promise<number> {
  const raw = await decodeRgb(plate, cap);
  const lt = luminance(...hexToRgb(cap.color));
  const keep = 1 - Math.min(1, Math.max(0, cap.scrim));
  const n = raw.width * raw.height;
  const ratios = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const r = raw.data[i * 3] * keep, g = raw.data[i * 3 + 1] * keep, b = raw.data[i * 3 + 2] * keep;
    const lb = 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
    ratios[i] = contrastRatio(lt, lb);
  }
  ratios.sort();
  const idx = Math.min(n - 1, Math.max(0, Math.floor(((100 - percentile) / 100) * n)));
  return ratios[idx];
}

export function contrastThreshold(cap: CaptionProps, cfg: GateConfig): number {
  return cap.font_px >= cfg.contrast.large_text_px ? cfg.contrast.min_large : cfg.contrast.min_normal;
}

/** LOW_CONTRAST for one scene: minimum over the plates (up to 5 frames), never averaged. */
export async function contrastGate(sceneId: string, cap: CaptionProps, plates: Plate[], cfg: GateConfig): Promise<{ defect: Defect | null; min: number; worst: number }> {
  if (!plates.length) throw new Error(`scene ${sceneId}: no plates to measure`);
  const th = contrastThreshold(cap, cfg);
  let min = Infinity, worst = 0;
  for (let i = 0; i < plates.length; i++) {
    const r = await regionContrast(plates[i], cap, cfg.contrast.percentile);
    if (r < min - 1e-12) { min = r; worst = i; }   // strict: first minimum wins, so ties are the same on every machine
  }
  if (min >= th) return { defect: null, min, worst };
  const pct = plates.length > 1 ? Math.round((worst / (plates.length - 1)) * 100) : 0;
  return {
    defect: { code: "LOW_CONTRAST", scene: sceneId, measured: min, threshold: th, unit: "ratio", severity: (th - min) / th,
              detail: `${cap.color} text on the plate under the caption box`, frame_ref: `${sceneId}@${pct}%` },
    min, worst,
  };
}
