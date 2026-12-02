import sharp from "sharp";
import type { Plate } from "./types.ts";

export interface Raw { data: Uint8Array; width: number; height: number; channels: 3 }

/** Decode a plate to RGB bytes, optionally cropped to a box (fractions of the frame) and shrunk to at most maxW wide. */
export async function decodeRgb(plate: Plate, box?: { x: number; y: number; w: number; h: number }, maxW = 240): Promise<Raw> {
  let img = sharp(plate as string | Buffer).removeAlpha();
  if (box) {
    const meta = await sharp(plate as string | Buffer).metadata();
    const W = meta.width ?? 0, H = meta.height ?? 0;
    if (!W || !H) throw new Error("plate has no size");
    const left = Math.max(0, Math.min(W - 1, Math.round(box.x * W)));
    const top = Math.max(0, Math.min(H - 1, Math.round(box.y * H)));
    const width = Math.max(1, Math.min(W - left, Math.round(box.w * W)));
    const height = Math.max(1, Math.min(H - top, Math.round(box.h * H)));
    img = img.extract({ left, top, width, height });
  }
  const { data, info } = await img.resize({ width: maxW, withoutEnlargement: true }).raw().toBuffer({ resolveWithObject: true });
  return { data: new Uint8Array(data), width: info.width, height: info.height, channels: 3 };
}
