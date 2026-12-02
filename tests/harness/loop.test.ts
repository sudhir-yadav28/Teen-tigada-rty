import { describe, expect, it } from "vitest";
import { runStageLoop } from "../../harness/loop";
import { frame, reel, scene } from "./helpers";

describe("bounded loop", () => {
  it("heals a bright-background caption with a scrim and re-checks all scenes", () => {
    const r = reel({ target_s: 15, scenes: [scene("s1"), scene("s2"), scene("s3")] });
    const frames = { s1: frame(20), s2: frame(245), s3: frame(30) };
    const { reel: out, log } = runStageLoop("scenes", r, { frames });
    expect(log.defects_before.map((d) => `${d.type}:${d.target}`)).toEqual(["LOW_CONTRAST:s2"]);
    expect(log.steps[0]).toMatchObject({ patch: "add_scrim", outcome: "committed", target_fixed: true });
    expect(log.status).toBe("patched");
    expect(out.scenes![1].caption.scrim).toBeGreaterThan(0.5);
    expect(log.score_after).toBe(1);
  });

  it("guard rolls back a fix that breaks another check, then escalates; without verify the break ships", () => {
    // dark frame with a bright band at 80-92% height; caption sits at the very bottom edge over dark pixels
    const frames = { s1: frame(15, [[0.8, 0.92, 250]]) };
    const r = reel({ target_s: 5, scenes: [scene("s1", { y: 0.93, h: 0.065, font_px: 40, text: "Go" }, 5)] });
    const verified = runStageLoop("scenes", r, { frames });
    const first = verified.log.steps[0];
    expect(first).toMatchObject({ defect: "MARGIN_CLIP", patch: "pull_into_safe_area", outcome: "rolled_back" });
    expect(first.new_defects.map((d) => d.type)).toContain("LOW_CONTRAST");
    expect(verified.log.status).toBe("escalated");
    expect(verified.log.defects_after.map((d) => d.type)).toEqual(["MARGIN_CLIP"]);

    const unverified = runStageLoop("scenes", r, { frames, noVerify: true });
    expect(unverified.log.defects_after.map((d) => d.type)).toContain("LOW_CONTRAST");
  });

  it("never patches more than max_tries times per target and logs every step", () => {
    const r = reel({ target_s: 5, scenes: [scene("s1", {}, 5)] });
    const { log } = runStageLoop("scenes", r, { frames: { s1: frame(255, [[0, 1, 255]]) } });
    expect(log.steps.length).toBeLessThanOrEqual(4);
    expect(log.steps.every((s) => ["committed", "rolled_back", "escalated"].includes(s.outcome))).toBe(true);
  });
});
