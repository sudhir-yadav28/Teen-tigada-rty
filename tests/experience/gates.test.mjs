// Plain node assert tests for site/reel/gates.js. Run: node tests/experience/gates.test.mjs
import assert from 'node:assert'; // loose: arrays built inside the vm sandbox have another prototype
import fs from 'node:fs';
import vm from 'node:vm';
// gates.js is a classic browser script (UMD). Load it the way a page would, in a sandbox with a fake window.
const sandbox = { window: {} };
vm.runInNewContext(fs.readFileSync(new URL('../../site/reel/gates.js', import.meta.url), 'utf8'), sandbox);
const G = sandbox.window.Reel.gates;

// Build an RGBA plate; fn(x01,y01)->gray. Pixel (0,0) gets a speck so the frame is not "dead".
function plate(fn, W = 100, H = 100) {
  const data = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let v = fn(x / W, y / H);
    if (x === 0 && y === 0) v = v > 127 ? v - 40 : v + 40;
    const i = (y * W + x) * 4; data[i] = data[i + 1] = data[i + 2] = v; data[i + 3] = 255;
  }
  return { data, width: W, height: H };
}
const scene = (id, p, d = 3) => ({ id, duration_s: d, props: Object.assign({ text: 'hello world', x: 0.1, y: 0.4, w: 0.8, h: 0.2, font_px: 16, color: '#ffffff', scrim: 0 }, p) });
const L = G.luminance;

// Reference maths.
assert.ok(Math.abs(G.ratio(L(0, 0, 0), L(255, 255, 255)) - 21) < 1e-9, 'black on white is 21');
assert.ok(Math.abs(G.ratio(L(255, 255, 255), L(255, 255, 255)) - 1) < 1e-9, 'white on white is 1');
assert.deepEqual(G.hexToRgb('#fff'), [255, 255, 255]);

// Known failing caption flagged with the right ratio.
{
  const gray = plate(() => 150);
  const r = G.checkScene(scene('a', {}), gray);
  const d = r.defects.find(x => x.type === 'LOW_CONTRAST');
  assert.ok(d, 'LOW_CONTRAST flagged');
  assert.ok(Math.abs(d.measured - G.ratio(1, L(150, 150, 150))) < 1e-9);
  assert.equal(d.threshold, 4.5);
  assert.ok(d.severity > 0.05);
  assert.equal(G.boxContrast(plate(() => 0), { x: 0.1, y: 0.1, w: 0.5, h: 0.5 }, '#ffffff', 0).ratio.toFixed(6), '21.000000');
  const scrimmed = G.boxContrast(gray, { x: 0.1, y: 0.4, w: 0.8, h: 0.2 }, '#ffffff', 0.45);
  assert.ok(scrimmed.ratio > 4.5, 'scrim lifts contrast');
}

// Margin / length / dead frame / ladders.
{
  const p = plate(() => 0);
  assert.ok(G.checkScene(scene('d', {}), plate(() => 0, 10, 10)).defects.some(x => x.type === 'DEAD_FRAME'));
  const r = G.checkScene(scene('m', { x: 0.01 }), plate(() => 20));
  assert.ok(r.defects.some(x => x.type === 'MARGIN_CLIP'));
  const t = G.checkScene(scene('t', { text: 'one two three four five six seven eight nine ten' }, 2), p);
  assert.ok(t.defects.some(x => x.type === 'TEXT_TOO_LONG'));
  const s = scene('t', { text: 'one two three four five six seven eight nine ten' }, 2);
  const patch = G.nextPatch(s, { type: 'TEXT_TOO_LONG' }, []);
  assert.equal(patch.props.text, 'one two three four five six');
  assert.equal(G.nextPatch(s, { type: 'TEXT_TOO_LONG' }, ['trim_caption']), null);
  assert.equal(G.nextPatch(s, { type: 'LOW_CONTRAST' }, []).rung, 'set_scrim');
  assert.equal(G.nextPatch(s, { type: 'LOW_CONTRAST' }, ['set_scrim', 'flip_color', 'shift_caption']), null);
}

// A patch that moves the caption out of the margin is rolled back, then escalates.
{
  // White left, black right: scrim only half-helps, flip fails, shift (right) fixes contrast but clips the margin.
  const pl = plate(x => (x < 0.6 ? 255 : 0));
  const reel = { scenes: [scene('s1', { x: 0.4, w: 0.5 })] };
  const res = G.repairReel(reel, { s1: pl }, 5);
  const rb = res.trace.find(e => e.decide.rung === 'shift_caption');
  assert.ok(rb, 'shift rung was tried');
  assert.equal(rb.outcome, 'rolled_back');
  assert.ok(rb.verify.target_improved);
  assert.ok(rb.verify.new_defects.some(d => d.type === 'MARGIN_CLIP'));
  assert.ok(res.reel.scenes[0].props.x + res.reel.scenes[0].props.w <= 0.95 + 1e-9, 'caption stays in margin');
  assert.equal(res.trace[res.trace.length - 1].outcome, 'escalated');
  assert.equal(res.final.shipped, false);
  assert.equal(res.trace[0].cost, 0);
}

// A clean repair commits and reaches all-pass.
{
  const reel = { scenes: [scene('s1', {}), scene('s2', { text: 'a b c d e f g h i j k l m n o' }, 3)] };
  const pls = { s1: plate(() => 160), s2: plate(() => 30) };
  const res = G.repairReel(reel, pls, 5);
  assert.ok(res.final.all_pass, JSON.stringify(res.final.defects));
  assert.ok(res.trace.some(e => e.outcome === 'committed'));
  assert.ok(res.final.score >= 1);
}

// Marginal defect is accepted yet still ships.
{
  let g = 0;
  for (let v = 0; v < 256; v++) { const r = G.ratio(1, L(v, v, v)); if (r < 4.5 && r > 4.5 * 0.96) { g = v; break; } }
  assert.ok(g > 0, 'found marginal gray');
  const reel = { scenes: [scene('s1', {})] };
  const res = G.repairReel(reel, { s1: plate(() => g) }, 3);
  assert.equal(res.trace.length, 1);
  assert.equal(res.trace[0].decide.decision, 'accept');
  assert.equal(res.trace[0].outcome, 'accepted');
  assert.equal(res.final.shipped, true);
  assert.equal(res.final.all_pass, false);
  assert.equal(res.final.accepted.length, 1);
  assert.deepEqual(res.reel.scenes[0].props, reel.scenes[0].props);
}

// Capped run escalates.
{
  const bright = plate(() => 255);
  const reel = { scenes: [scene('s1', {}), scene('s2', {})] };
  const res = G.repairReel(reel, { s1: bright, s2: bright }, 1);
  assert.ok(res.trace.some(e => e.outcome === 'escalated' && /cap/.test(e.decide.reason)));
  assert.equal(res.final.shipped, false);
  const zero = G.repairReel(reel, { s1: bright, s2: bright }, 0);
  assert.equal(zero.trace.length, 2);
  assert.ok(zero.trace.every(e => e.outcome === 'escalated'));
}

// Hook, beats, grade, post plan.
{
  assert.equal(G.checkHook('short hook', 0.5).length, 0);
  assert.equal(G.checkHook('a b c d e f g h i j k l m', 2).length, 2);
  assert.ok(G.checkHook('x', 2)[0].type === 'WEAK_HOOK');
  const grid = G.beatGrid(120, 2, 0);
  assert.deepEqual(grid, [0, 0.5, 1, 1.5, 2]);
  const dr = G.beatDrift([0.52, 1.2], grid, 80);
  assert.equal(dr.defects.length, 1);
  assert.ok(Math.abs(dr.defects[0].measured - 200) < 1e-6);
  assert.deepEqual(G.snapCuts([0.52, 1.2], grid), [0.5, 1.0]);
  const crushed = G.gradeClip(plate(() => 0));
  assert.equal(crushed.defect.type, 'GRADE_CLIP');
  assert.equal(G.gradeClip(plate(() => 128)).defect, null);
  const soft = G.softenGrade({ lift: 0, contrast: 1 });
  assert.ok(soft.lift > 0 && soft.contrast < 1);
  const pp = G.checkPostPlan({ caption: 'x'.repeat(2300), hashtags: ['a', 'b', 'c', 'd', 'e', 'f'] }, null);
  assert.equal(pp.defects.length, 2);
  assert.equal(G.checkPostPlan({ caption: 'ok #a #b' }, { hashtags_max: 1 }).defects.length, 1);
  assert.equal(G.wordsPerSecond([{ id: 'c', text: 'a b c d e f g', duration_s: 2 }]).defects.length, 1);
}

console.log('gates: all tests passed');
