// Pixel maths, browser-safe. Reads only pixel values and box geometry; never anything about people.
export interface RawImage { width: number; height: number; channels: number; data: Uint8Array | Uint8ClampedArray }

export function srgbToLinear(c255: number): number {
  const c = c255 / 255;
  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

export function luminance(r: number, g: number, b: number): number {
  return 0.2126 * srgbToLinear(r) + 0.7152 * srgbToLinear(g) + 0.0722 * srgbToLinear(b);
}

export function contrastRatio(l1: number, l2: number): number {
  const hi = Math.max(l1, l2), lo = Math.min(l1, l2);
  return (hi + 0.05) / (lo + 0.05);
}

export function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

export function hexLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex);
  return luminance(r, g, b);
}

export function hexContrast(a: string, b: string): number {
  return contrastRatio(hexLuminance(a), hexLuminance(b));
}

export interface Box { x: number; y: number; w: number; h: number }

/** Luminances of the pixels inside a fractional box, after a black scrim of opacity `scrim` (sRGB blend). */
export function boxLuminances(img: RawImage, box: Box, scrim = 0, step = 2): number[] {
  const x0 = Math.max(0, Math.floor(box.x * img.width)), y0 = Math.max(0, Math.floor(box.y * img.height));
  const x1 = Math.min(img.width, Math.ceil((box.x + box.w) * img.width));
  const y1 = Math.min(img.height, Math.ceil((box.y + box.h) * img.height));
  const out: number[] = [];
  const k = 1 - scrim;
  for (let y = y0; y < y1; y += step) {
    for (let x = x0; x < x1; x += step) {
      const i = (y * img.width + x) * img.channels;
      out.push(luminance(img.data[i] * k, img.data[i + 1] * k, img.data[i + 2] * k));
    }
  }
  return out;
}

export function percentile(values: number[], p: number): number {
  if (!values.length) return 0;
  const s = [...values].sort((a, b) => a - b);
  const idx = Math.min(s.length - 1, Math.max(0, Math.round((p / 100) * (s.length - 1))));
  return s[idx];
}

/** WCAG ratio of the caption colour against the worst-case background under the caption box (95th percentile
 *  for light text, 5th for dark text), on the clean graded frame (no caption drawn). */
export function captionContrast(img: RawImage, box: Box, color: string, scrim = 0): number {
  const lum = boxLuminances(img, box, scrim);
  const lt = hexLuminance(color);
  const median = percentile(lum, 50);
  const bg = lt >= median ? percentile(lum, 95) : percentile(lum, 5);
  return contrastRatio(lt, bg);
}

/** Share of pixels crushed to black or blown to white (whole frame, sampled). */
export function clipShares(img: RawImage, step = 4): { crushed: number; blown: number } {
  let n = 0, crushed = 0, blown = 0;
  for (let y = 0; y < img.height; y += step) {
    for (let x = 0; x < img.width; x += step) {
      const i = (y * img.width + x) * img.channels;
      const l = luminance(img.data[i], img.data[i + 1], img.data[i + 2]);
      n++;
      if (l < 0.01) crushed++;
      else if (l > 0.98) blown++;
    }
  }
  return { crushed: crushed / Math.max(1, n), blown: blown / Math.max(1, n) };
}

/** Mean absolute difference between two same-size images (0..255), sampled. */
export function meanAbsDiff(a: RawImage, b: RawImage, step = 4): number {
  let n = 0, sum = 0;
  for (let i = 0; i < Math.min(a.data.length, b.data.length); i += a.channels * step) {
    sum += Math.abs(a.data[i] - b.data[i]) + Math.abs(a.data[i + 1] - b.data[i + 1]) + Math.abs(a.data[i + 2] - b.data[i + 2]);
    n += 3;
  }
  return sum / Math.max(1, n);
}
