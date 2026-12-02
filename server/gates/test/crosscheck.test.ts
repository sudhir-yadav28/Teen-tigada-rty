// Parity check: Vinamra's browser gates (dashboard/reel/gates.js) vs these TypeScript gates, on the same pixels.
// Skipped until dashboard/reel/gates.js exists in this checkout; set REEL_GATES_JS to point at a copy.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import sharp from "sharp";
import { regionContrast, ratioHex } from "../src/index.ts";

const require = createRequire(import.meta.url);
const jsPath = process.env.REEL_GATES_JS ?? new URL("../../../dashboard/reel/gates.js", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const have = existsSync(jsPath);

test("browser gates and TS gates agree on exact colour pairs", { skip: !have }, () => {
  const V = require(jsPath);
  assert.ok(Math.abs(V.ratio(V.hexLum ? V.hexLum("#ffffff") : 1, 0) - 21) < 1e-9);
  assert.ok(Math.abs(ratioHex("#FFFFFF", "#000000") - 21) < 1e-9);
  assert.ok(Math.abs(ratioHex("#FFFFFF", "#FFFFFF") - 1) < 1e-9);
});

test("browser gates and TS gates agree within 2 percent on real frames", { skip: !have }, async () => {
  const V = require(jsPath);
  const dir = new URL("../../../runs/_work/rs/", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
  const files = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith(".png")) : [];
  if (!files.length) return;                      // no local frames: nothing to compare
  for (const name of files) {
    const f = join(dir, name);
    const { data, info } = await sharp(f).removeAlpha().ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    for (const scrim of [0, 0.35]) {
      const cap = { text: "x", x: 0.08, y: 0.62, w: 0.84, h: 0.2, font_px: 40, color: "#FFFFFF", scrim };
      const ts = await regionContrast(f, cap, 95);
      const js = V.boxContrast({ width: info.width, height: info.height, data }, cap, "#FFFFFF", scrim).ratio;
      assert.ok(Math.abs(ts - js) / ts < 0.02, `${name} scrim ${scrim}: ts ${ts} js ${js}`);
    }
  }
});
