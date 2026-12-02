// Beat grid for an uploaded audio file: ffmpeg decodes to mono float PCM, music-tempo (BeatRoot, MIT) finds tempo and beats.
// Music is analysed here, never embedded in the reel by us.
import { spawn } from "node:child_process";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

export interface BeatInfo { bpm: number; beats: number[] }

function decodeMonoF32(file: string, rate = 22050, maxSeconds = 90): Promise<Float32Array> {
  return new Promise((resolve, reject) => {
    const p = spawn("ffmpeg", ["-v", "error", "-t", String(maxSeconds), "-i", file, "-ac", "1", "-ar", String(rate), "-f", "f32le", "pipe:1"]);
    const chunks: Buffer[] = []; let err = "";
    p.stdout.on("data", (c: Buffer) => chunks.push(c));
    p.stderr.on("data", (c: Buffer) => { err += c.toString(); });
    p.on("error", (e) => reject(new Error(`ffmpeg not found or failed to start: ${e.message}`)));
    p.on("close", (code) => {
      if (code !== 0) return reject(new Error(`ffmpeg could not decode ${file}: ${err.trim().slice(0, 200)}`));
      const buf = Buffer.concat(chunks);
      if (buf.length < 4 * rate) return reject(new Error(`audio too short to find a beat: ${file}`));
      const copy = new Uint8Array(buf).buffer;
      resolve(new Float32Array(copy, 0, Math.floor(buf.length / 4)));
    });
  });
}

export async function detectBeats(file: string): Promise<BeatInfo> {
  const MusicTempo = require("music-tempo");
  const pcm = await decodeMonoF32(file);
  const mt = new MusicTempo(Array.from(pcm));
  const beats = (mt.beats as number[]).map((b) => Math.round(b * 1e4) / 1e4);
  if (!beats.length || !(mt.tempo > 0)) throw new Error("no beat found in this audio");
  return { bpm: Math.round(Number(mt.tempo) * 10) / 10, beats };
}
