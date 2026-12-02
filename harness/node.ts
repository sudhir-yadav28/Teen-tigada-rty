// Node-only helpers: read stills with sharp, probe renders with ffmpeg, write stage logs to runs/.
import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import type { StageLog } from "../shared/reel";
import type { RawImage } from "./pixels";

export const REPO_ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..");

/** Load a PNG/JPG as raw RGB pixels (the clean frame a gate measures). */
export async function loadImage(file: string, width?: number): Promise<RawImage> {
  let img = sharp(file).removeAlpha();
  if (width) img = img.resize({ width });
  const { data, info } = await img.raw().toBuffer({ resolveWithObject: true });
  return { width: info.width, height: info.height, channels: info.channels, data: new Uint8Array(data) };
}

/** Per-frame mean luminance (0..1) and mean abs difference (0..255) of a rendered video, via ffmpeg at low res. */
export function renderSeries(video: string, fps = 10): { fps: number; luma: number[]; diff: number[] } {
  const w = 54, h = 96;
  const buf = execFileSync("ffmpeg", ["-v", "error", "-i", video, "-vf", `fps=${fps},scale=${w}:${h}`, "-f", "rawvideo", "-pix_fmt", "gray", "-"],
    { maxBuffer: 1 << 28 });
  const n = Math.floor(buf.length / (w * h));
  const luma: number[] = [], diff: number[] = [];
  for (let f = 0; f < n; f++) {
    let s = 0, d = 0;
    for (let i = 0; i < w * h; i++) {
      const v = buf[f * w * h + i];
      s += v;
      if (f > 0) d += Math.abs(v - buf[(f - 1) * w * h + i]);
    }
    luma.push(s / (w * h) / 255);
    diff.push(f > 0 ? d / (w * h) : 255);
  }
  return { fps, luma, diff };
}

/** Write runs/<dir>/<stage>_vN.json (N = next free version) and return its path relative to the repo root. */
export function writeStageLog(log: StageLog, runDir: string): string {
  const dir = path.isAbsolute(runDir) ? runDir : path.join(REPO_ROOT, runDir);
  mkdirSync(dir, { recursive: true });
  const taken = readdirSync(dir).filter((f) => f.startsWith(`${log.stage}_v`)).length;
  const file = path.join(dir, `${log.stage}_v${taken + 1}.json`);
  writeFileSync(file, JSON.stringify({ ...log, version: taken + 1 }, null, 2) + "\n");
  return path.relative(REPO_ROOT, file).split(path.sep).join("/");
}
