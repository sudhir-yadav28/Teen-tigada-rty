import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import {
  auditReel, beatGate, beatGrid, contrastGate, loadConfig, marginGate, ratioHex, runLoop, score, trimWords,
  validateReel, wordsGate, hookGate, fitGate, regressions, PRESETS,
} from "../src/index.ts";
import type { CaptionProps, ReelJson } from "../src/index.ts";

const cfg = loadConfig();
const solid = (r: number, g: number, b: number, w = 270, h = 480) =>
  sharp({ create: { width: w, height: h, channels: 3, background: { r, g, b } } }).png().toBuffer();

const cap = (o: Partial<CaptionProps> = {}): CaptionProps => ({ text: "Ship it today", x: 0.1, y: 0.4, w: 0.8, h: 0.2, font_px: 40, color: "#FFFFFF", scrim: 0, ...o });
const reelOf = (c: CaptionProps, extra: Partial<ReelJson> = {}): ReelJson => ({
  scenes: [{ id: "s1", duration_s: 3, source: "template", caption: c }], ...extra });

test("WCAG: white on black is 21, white on white is 1, known mid grey", () => {
  assert.ok(Math.abs(ratioHex("#FFFFFF", "#000000") - 21) < 1e-9);
  assert.ok(Math.abs(ratioHex("#FFFFFF", "#FFFFFF") - 1) < 1e-9);
  // oracle: python audit_l1 gives 4.4777 for #777777 vs white (WCAG known value 4.48)
  assert.ok(Math.abs(ratioHex("#FFFFFF", "#777777") - 4.4778) < 1e-3);
});

test("4.4999 is not rounded up to pass 4.5", async () => {
  // #777777 plate with white text is 4.478 < 4.5 -> must fail
  const p = await solid(0x77, 0x77, 0x77);
  const r = await contrastGate("s1", cap({ font_px: 20 }), [p], cfg);
  assert.ok(r.defect && r.defect.code === "LOW_CONTRAST");
});

test("large text uses the 3:1 bar", async () => {
  const p = await solid(0x77, 0x77, 0x77);
  const r = await contrastGate("s1", cap({ font_px: 40 }), [p], cfg);
  assert.equal(r.defect, null);
});

test("contrast takes the minimum over frames, first minimum wins on a tie", async () => {
  const dark = await solid(10, 10, 10), bright = await solid(250, 250, 250);
  const r = await contrastGate("s1", cap(), [dark, bright, bright, dark, dark], cfg);
  assert.equal(r.worst, 1);
  assert.equal(r.defect?.frame_ref, "s1@25%");
});

test("scrim is modelled: bright plate + 0.75 scrim passes", async () => {
  const p = await solid(255, 255, 255);
  assert.ok((await contrastGate("s1", cap({ scrim: 0 }), [p], cfg)).defect);
  assert.equal((await contrastGate("s1", cap({ scrim: 0.75 }), [p], cfg)).defect, null);
});

test("contrast gate rejects an empty plate list", async () => {
  await assert.rejects(contrastGate("s1", cap(), [], cfg), /no plates/);
});

test("margin gate", () => {
  assert.equal(marginGate("s1", cap({ x: 0.1 }), cfg), null);
  const d = marginGate("s1", cap({ x: 0.01 }), cfg);
  assert.ok(d && d.code === "MARGIN_CLIP" && d.severity > 0);
  assert.ok(marginGate("s1", cap({ x: 0.5, w: 0.6 }), cfg));   // runs off the right edge
});

test("words per second", () => {
  assert.equal(wordsGate("s1", cap({ text: "one two three four five six" }), 2, cfg), null);   // exactly 3/s
  assert.ok(wordsGate("s1", cap({ text: "one two three four five six seven" }), 2, cfg));
  assert.throws(() => wordsGate("s1", cap(), 0, cfg), /duration/);
});

test("hook gate: too long and nothing on screen", () => {
  assert.equal(hookGate("short hook", 0, cfg).length, 0);
  assert.equal(hookGate("a b c d e f g h i j k l m", 0, cfg).length, 1);
  assert.equal(hookGate("ok", 1.5, cfg).length, 1);
});

test("fit gate flags a long caption in a short box", () => {
  const c = cap({ text: "word ".repeat(30).trim(), h: 0.05, font_px: 40 });
  assert.ok(fitGate("s1", c, { w: 1080, h: 1920 }, cfg));
});

test("beat gate: 80 ms is allowed, 120 ms is not", () => {
  const beats = beatGrid(120, 10);          // every 0.5 s
  assert.equal(beatGate([1.08], beats, cfg).length, 0);
  assert.equal(beatGate([1.12], beats, cfg).length, 1);
  assert.throws(() => beatGrid(0, 10), /bpm/);
});

test("trimWords never leaves a dangling article", () => {
  assert.equal(trimWords("we shipped the new and", 4), "we shipped the new");
  assert.equal(trimWords("a b c d e f", 3), "a b c");
  assert.equal(trimWords("a of the", 2), "a");
});

test("schema accepts a good reel and rejects bad fields", () => {
  assert.ok(validateReel(reelOf(cap())).ok);
  assert.equal(validateReel(reelOf(cap({ color: "red" }))).ok, false);
  assert.equal(validateReel({ scenes: [] }).ok, false);
  assert.equal(validateReel({ nope: 1 }).ok, false);
  const dup = reelOf(cap()); dup.scenes!.push({ ...dup.scenes![0] });
  assert.equal(validateReel(dup).ok, false);
});

const frame = { w: 1080, h: 1920 };

test("LOOP heals bright-background low contrast with a real before/after and a log file", async () => {
  const dir = mkdtempSync(join(tmpdir(), "rs-"));
  const plate = await solid(250, 250, 245);
  const reel = reelOf(cap({ x: 0.01 }));            // low contrast AND margin clip
  const before = await auditReel({ reel, plates: { s1: [plate] }, frame }, cfg);
  assert.deepEqual(before.map((d) => d.code).sort(), ["LOW_CONTRAST", "MARGIN_CLIP"]);
  const res = await runLoop({ reel, plates: { s1: [plate] }, frame }, cfg, { stage: "scenes", runsDir: dir });
  assert.equal(res.status, "all_pass");
  assert.equal(res.gates_after.length, 0);
  assert.ok(res.score_after > res.score_before);
  assert.ok(res.reel.scenes![0].caption.scrim > 0);
  assert.equal(reel.scenes![0].caption.scrim, 0, "input must not be mutated");
  const log = JSON.parse(readFileSync(res.log_path!, "utf8"));
  assert.equal(log.version, 1);
  assert.ok(log.traces.every((t: any) => "committed" in t && "before" in t));
  const again = await runLoop({ reel, plates: { s1: [plate] }, frame }, cfg, { stage: "scenes", runsDir: dir });
  assert.equal(again.version, 2);
});

test("LOOP escalates (never fakes a pass) when no rung can help", async () => {
  const plate = await solid(128, 128, 128);
  const reel = reelOf(cap({ text: "one two three four five six seven eight nine ten", duration: undefined } as any), {});
  reel.scenes![0].duration_s = 0.3;                 // budget < 1 word, trim cannot help
  const res = await runLoop({ reel, plates: { s1: [plate] }, frame }, cfg, { stage: "scenes" });
  assert.notEqual(res.status, "all_pass");
  assert.ok(res.gates_after.some((d) => d.code === "TEXT_TOO_LONG"));
});

test("LOOP regression guard rolls back a patch that breaks something else", () => {
  const b = [{ code: "MARGIN_CLIP", scene: "s1", measured: 0, threshold: 0.05, unit: "f", severity: 0.5 }] as any;
  const a = [{ code: "LOW_CONTRAST", scene: "s1", measured: 1, threshold: 4.5, unit: "r", severity: 0.3 }] as any;
  assert.deepEqual(regressions(b, a, 0.02, "MARGIN_CLIP:s1"), ["new LOW_CONTRAST:s1"]);
  assert.deepEqual(regressions(b, b, 0.02, "other"), []);
});

test("grade clip: a crushed grade is flagged, and the loop lifts it", async () => {
  const plate = await solid(40, 40, 40);
  const reel = reelOf(cap({ scrim: 0 }), { vibe: { palette: ["#000000"], font: "Inter", motion: "none", cuts_per_10s: 3, grade: "moody_dark" } });
  const d = await auditReel({ reel, plates: { s1: [plate] }, frame }, cfg);
  assert.ok(d.some((x) => x.code === "GRADE_CLIP" && x.meta?.side === "crushed"));
  assert.ok(PRESETS.moody_dark);
  // a naturally dark shot with a neutral grade is NOT a grade defect
  const natural = await auditReel({ reel: reelOf(cap()), plates: { s1: [await solid(8, 8, 8)] }, frame }, cfg);
  assert.ok(!natural.some((x) => x.code === "GRADE_CLIP"));
  // the loop lifts the crushed grade and logs soften_grade
  const res = await runLoop({ reel, plates: { s1: [plate] }, frame }, cfg, { stage: "vibe" });
  assert.ok(res.traces.some((t) => t.rung === "soften_grade" && t.committed));
  assert.ok(!res.gates_after.some((x) => x.code === "GRADE_CLIP"));
});

test("score is 1 when clean and falls with severity", () => {
  assert.equal(score([]), 1);
  assert.ok(score([{ code: "MARGIN_CLIP", measured: 0, threshold: 0.05, unit: "f", severity: 1 }]) < 1);
});
