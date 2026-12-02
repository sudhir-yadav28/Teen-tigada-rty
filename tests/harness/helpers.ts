import type { Reel, Scene } from "../../shared/reel";
import type { RawImage } from "../../harness/pixels";
import { gradeFor } from "../../harness/grades";

/** A synthetic 108x192 RGB frame: `base` grey everywhere, optional bands [y0,y1) of grey `v`, optional subject blob. */
export function frame(base: number, bands: Array<[number, number, number]> = [], subject?: [number, number, number], subjectX = 0.5): RawImage {
  const w = 108, h = 192, data = new Uint8Array(w * h * 3);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let v = base;
    for (const [y0, y1, g] of bands) if (y / h >= y0 && y / h < y1) v = g;
    let rgb: [number, number, number] = [v, v, v];
    if (subject && (x / w - subjectX) ** 2 / 0.04 + (y / h - 0.35) ** 2 / 0.03 < 1) rgb = subject;
    data.set(rgb, (y * w + x) * 3);
  }
  return { width: w, height: h, channels: 3, data };
}

export function scene(id: string, over: Partial<Scene["caption"]> = {}, duration_s = 5): Scene {
  return { id, duration_s, script_line: "line", source: "template", template: "kinetic_headline", props: {}, refs: [], status: "draft",
    caption: { text: "Ship it today", x: 0.1, y: 0.7, w: 0.8, h: 0.12, font_px: 64, color: "#FFFFFF", scrim: 0, ...over } };
}

export function reel(over: Partial<Reel> = {}): Reel {
  return { schema_version: 1, run_id: "test", cached_llm: true, aspect: "9:16", target_s: 15, genre: "travel",
    vibe: { palette: ["#0B0B0F", "#FFD23F"], text_color: "#FFFFFF", bg_color: "#0B0B0F", font: "Inter", motion: "snappy",
      cuts_per_10s: 5, grade: { ...gradeFor("clean_bright"), exposure: 0, contrast: 1, saturation: 1 }, grade_recommended: "clean_bright", grade_reason: "test" },
    scenes: [scene("s1"), scene("s2"), scene("s3")], ...over };
}
