import { test } from "node:test";
import assert from "node:assert/strict";
import { siteToReel, runHarness } from "../src/harness.ts";
import { createApp } from "../src/server.ts";

const good = () => ({
  genre: "startup-story", locked: true, grade: "clean-bright", vibe: { font: "Geist" },
  story: { hook: "We sold coffee from a cart before we had a name", beats: ["Day one", "Day two", "Day three"], payoff: "Now we have 40 shops", source: "https://example.com/a", length: 20 },
  scenes: [
    { id: "s1", template: "kinetic_headline", duration_s: 5, props: { text: "We sold coffee from a cart", x: 0.08, y: 0.62, w: 0.84, h: 0.2, font_px: 72, color: "#FFFFFF", scrim: 0 } },
    { id: "s2", template: "big_number", duration_s: 5, props: { text: "Then 40 shops", x: 0.08, y: 0.62, w: 0.84, h: 0.2, font_px: 72, color: "#FFFFFF", scrim: 0 } }
  ],
  sound: { bpm: 96, cut_times_s: [0, 2.5, 5], offset: 0 }, post: { caption: "Our story", hashtags: ["#coffee", "#startup"] }
});
const gradeFor = (p: string) => ({ preset: p, exposure: 0, contrast: 1, saturation: 1, temperature: 0, tint: 0, fade: 0, vignette: 0, grain: 0 });

test("adapter: never throws on junk, always bounded", () => {
  for (const junk of [null, undefined, 5, "x", [], {}, { story: 7, scenes: "no", sound: [], post: null }, { scenes: [null, 3, {}], story: { length: 1e9, beats: [1, 2] } }]) {
    const r = siteToReel(junk, gradeFor);
    assert.equal(r.schema_version, 1);
    assert.ok(r.target_s >= 15 && r.target_s <= 30);
    assert.equal(r.story.beats.length, 3);
  }
});

test("adapter: maps the wizard shape to the contract shape", () => {
  const r = siteToReel(good(), gradeFor);
  assert.equal(r.genre, "startup-story");
  assert.equal(r.story.sources[0], "https://example.com/a");
  assert.equal(r.scenes[0].caption.text, "We sold coffee from a cart");
  assert.equal(r.vibe.grade.preset, "clean_bright");
  assert.equal(siteToReel({ genre: "gaming-music" }, gradeFor).genre, "product-launch");
  assert.equal(siteToReel({ genre: "nope" }, gradeFor).genre, undefined);
});

test("real harness: clean reel runs all 6 stages, never throws", async () => {
  const out: any = await runHarness(good());
  assert.equal(out.ok, true, JSON.stringify(out));
  assert.equal(out.stages.length, 6);
  assert.equal(out.engine, "harness/loop.ts");
});

test("real harness: bad reel is found and handled (fix, roll back or escalate)", async () => {
  const bad: any = good();
  bad.story.hook = "this hook is far far too long for anyone to say in a few seconds of a short reel really";
  bad.scenes[0].props.text = "x ".repeat(60);
  bad.post.hashtags = Array.from({ length: 12 }, (_, i) => "#tag" + i);
  const out: any = await runHarness(bad);
  assert.equal(out.ok, true, JSON.stringify(out));
  assert.ok(out.totals.found > 0, "should find defects");
  assert.ok(out.totals.fixed + out.totals.escalated + out.totals.rolled_back > 0, "loop should act");
  assert.ok(out.stages.every((s: any) => !s.error), JSON.stringify(out.stages.filter((s: any) => s.error)));
});

test("route: /api/harness validates and maps", async () => {
  const app = createApp({ harness: async (j: any) => (j.fail ? { ok: false as const, reason: "nope" } : { ok: true as const, engine: "harness/loop.ts" as const, stages: [], totals: { checked: 0, found: 0, fixed: 0, rolled_back: 0, escalated: 0, remaining: 0 }, patched_scenes: [] }) });
  await new Promise<void>((r) => app.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${(app.address() as any).port}`;
  const post = (b: string) => fetch(base + "/api/harness", { method: "POST", body: b });
  assert.equal((await post("{}")).status, 200);
  assert.equal((await post("not json")).status, 400);
  assert.equal((await post("[1]")).status, 400);
  assert.equal((await post("null")).status, 400);
  assert.equal((await post('{"fail":1}')).status, 501);
  assert.equal((await fetch(base + "/api/harness")).status, 404);
  app.close();
});
