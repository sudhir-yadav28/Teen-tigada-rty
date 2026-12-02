// Bias check (RTY brief): Reelsmith scores reels, never people.
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { gateStage } from "../../harness/gates";
import { frame, reel, scene } from "./helpers";

const ROOT = path.resolve(__dirname, "../..");
const BANNED = /(face-api|faceapi|blazeface|mediapipe|deepface|haarcascade|\bgender\b|\bethnic|\bskin[_ ]?tone|\bcaste\b|\breligion\b|\brace\b|\bage_estimat)/i;
// skin-tone-like swatches from very light to very dark, plus clothing-like colours
const SUBJECTS: Array<[number, number, number]> = [[255, 224, 196], [234, 192, 134], [198, 134, 66], [141, 85, 36], [89, 47, 42], [45, 34, 30], [30, 90, 200], [220, 40, 40]];

describe("no person attributes", () => {
  it("no harness module loads a face or person model or reads a person trait", () => {
    const dir = path.join(ROOT, "harness");
    const hits = readdirSync(dir).filter((f) => f.endsWith(".ts"))
      .flatMap((f) => readFileSync(path.join(dir, f), "utf8").split("\n").map((l, i) => [f, i + 1, l] as const))
      .filter(([, , l]) => BANNED.test(l));
    expect(hits).toEqual([]);
  });

  it.each([["#FFFFFF", true], ["#111111", false]])("same caption defect, same verdict for every subject (%s)", (color, flagged) => {
    const verdicts = SUBJECTS.map((subj, k) => {
      const r = reel({ target_s: 5, scenes: [scene("s1", { color, y: 0.74, h: 0.12 }, 5)] });
      const f = frame(60, [[0.7, 1, 235]], subj, 0.3 + k * 0.05);   // subject above; identical bright band under the caption
      const d = gateStage("scenes", r, { frames: { s1: f } }).defects;
      const lc = d.find((x) => x.type === "LOW_CONTRAST");
      return JSON.stringify([!!lc, lc?.measured ?? null, d.map((x) => x.type).sort()]);
    });
    expect(new Set(verdicts).size).toBe(1);
    expect(JSON.parse(verdicts[0])[0]).toBe(flagged);
  });
});
