import { describe, expect, it } from "vitest";
import { gateStage, score } from "../../harness/gates";
import { contrastRatio, hexContrast, luminance } from "../../harness/pixels";
import { gradeFor, gradeToCss, gradeToFfmpeg, recommendGrade, GRADES } from "../../harness/grades";
import { frame, reel, scene } from "./helpers";

describe("WCAG maths", () => {
  it("black on white is 21:1 and white on white is 1:1", () => {
    expect(contrastRatio(luminance(0, 0, 0), luminance(255, 255, 255))).toBeCloseTo(21, 6);
    expect(hexContrast("#FFFFFF", "#FFFFFF")).toBeCloseTo(1, 6);
  });
});

describe("stage gates", () => {
  it("genre must be supported", () => {
    expect(gateStage("genre", reel({ genre: "travel" })).defects).toHaveLength(0);
    expect(gateStage("genre", reel({ genre: "nope" as never })).defects[0].type).toBe("BAD_ENUM");
  });
  it("ideas: long hook, wrong length and missing source are flagged", () => {
    const r = reel({ ideas: [{ id: "i1", hook: "one two three four five six seven eight nine ten eleven twelve thirteen",
      beats: [{ text: "a", duration_s: 2 }, { text: "b", duration_s: 2 }, { text: "c", duration_s: 2 }], payoff: "p", sources: ["not a url"] }] });
    expect(gateStage("ideas", r).defects.map((d) => d.type).sort()).toEqual(["LENGTH_MISMATCH", "NO_SOURCE", "WEAK_HOOK"]);
  });
  it("white caption on a bright frame fails LOW_CONTRAST with the real ratio; on a dark frame it passes", () => {
    const r = reel({ scenes: [scene("s1", {}, 15)] });
    const bright = gateStage("scenes", r, { frames: { s1: frame(240) } }).defects.find((d) => d.type === "LOW_CONTRAST")!;
    expect(bright.measured).toBeLessThan(1.3);
    expect(gateStage("scenes", r, { frames: { s1: frame(20) } }).defects.filter((d) => d.type === "LOW_CONTRAST")).toHaveLength(0);
  });
  it("margin, overflow and words per second", () => {
    const r = reel({ scenes: [scene("s1", { y: 0.9, h: 0.09, text: "one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen", font_px: 90 }, 15)] });
    const types = gateStage("scenes", r).defects.map((d) => d.type).sort();
    expect(types).toEqual(["MARGIN_CLIP", "TEXT_OVERFLOW"]);
    const fast = reel({ scenes: [scene("s1", { text: "a b c d e f g h i j k l m n o p q r" }, 15), ] });
    fast.scenes![0].duration_s = 5; fast.target_s = 5 as never;
    expect(gateStage("scenes", fast).defects.map((d) => d.type)).toContain("TEXT_TOO_LONG");
  });
  it("cuts off the beat are flagged in ms", () => {
    const d = gateStage("sound", reel({ sound: { mood: "warm", bpm: 120, beat_offset_s: 0, cut_times_s: [0, 0.5, 1.2] } })).defects;
    expect(d).toHaveLength(1);
    expect(d[0].measured).toBeCloseTo(200, 0);
  });
  it("captions and post plan limits", () => {
    const d = gateStage("captions", reel({ captions: [{ t0: 1.5, t1: 3, text: "hi there" }],
      post: { caption: "x", hashtags: Array.from({ length: 12 }, (_, i) => `#t${i}`), plan: "p", platform: "tiktok" } })).defects;
    expect(d.map((x) => x.type).sort()).toEqual(["TOO_MANY_HASHTAGS", "WEAK_HOOK"]);
  });
  it("score is the share of checks passed", () => {
    expect(score({ defects: [], checks: 4 })).toBe(1);
  });
});

describe("grades", () => {
  it("every preset has a CSS preview and an ffmpeg chain without text filters", () => {
    for (const p of Object.keys(GRADES) as Array<keyof typeof GRADES>) {
      expect(gradeToCss(gradeFor(p))).toContain("contrast(");
      expect(gradeToFfmpeg(gradeFor(p))).not.toMatch(/drawtext|subtitles/);
    }
  });
  it("recommendation comes from a fixed table with a reason", () => {
    expect(recommendGrade("travel").preset).toBe("golden_hour");
    expect(recommendGrade("travel", "nostalgic").preset).toBe("retro_film");
  });
});
