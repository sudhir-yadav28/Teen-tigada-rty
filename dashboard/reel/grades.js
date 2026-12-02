/* Reelsmith grades: 8 presets, CSS filter approximation, per-pixel JS grade. */
(function (global) {
  'use strict';
  var Reel = global.Reel = global.Reel || {};

  // exposure in stops; contrast/saturation multipliers; temperature -1 cool..+1 warm;
  // tint -1 green..+1 magenta; fade 0..1 lifted blacks; vignette 0..1; grain 0..1.
  // split (optional): {s:[r,g,b] shadow add, h:[r,g,b] highlight add} in 0..1 units.
  var PRESETS = [
    { id: 'cinematic-teal-orange', name: 'Cinematic Teal/Orange', look: 'Cool shadows, warm highlights, firm contrast',
      suits: ['thriller', 'startup-story', 'travel'], exposure: -0.05, contrast: 1.25, saturation: 1.05, temperature: 0.1, tint: 0, fade: 0.05, vignette: 0.35, grain: 0.1,
      split: { s: [-0.03, 0.02, 0.07], h: [0.07, 0.025, -0.05] } },
    { id: 'golden-hour', name: 'Golden Hour', look: 'Warm, soft, lifted blacks',
      suits: ['travel', 'nostalgia', 'emotional'], exposure: 0.1, contrast: 0.95, saturation: 1.1, temperature: 0.5, tint: 0.05, fade: 0.2, vignette: 0.2, grain: 0.05 },
    { id: 'clean-bright', name: 'Clean Bright', look: 'Neutral, crisp, high key',
      suits: ['education', 'fashion-food', 'startup-story'], exposure: 0.3, contrast: 1.1, saturation: 1.05, temperature: 0, tint: 0, fade: 0, vignette: 0, grain: 0 },
    { id: 'moody-dark', name: 'Moody Dark', look: 'Deep blacks, muted colour, strong contrast',
      suits: ['thriller', 'emotional'], exposure: -0.45, contrast: 1.35, saturation: 0.7, temperature: -0.15, tint: 0, fade: 0, vignette: 0.55, grain: 0.15 },
    { id: 'pastel-soft', name: 'Pastel Soft', look: 'Low contrast, light, desaturated',
      suits: ['fashion-food', 'nostalgia', 'emotional'], exposure: 0.35, contrast: 0.78, saturation: 0.72, temperature: 0.05, tint: 0.1, fade: 0.35, vignette: 0, grain: 0 },
    { id: 'retro-film', name: 'Retro Film', look: 'Faded blacks, warm cast, light grain',
      suits: ['nostalgia', 'travel', 'fashion-food'], exposure: 0, contrast: 0.95, saturation: 0.85, temperature: 0.3, tint: 0.05, fade: 0.45, vignette: 0.3, grain: 0.4 },
    { id: 'black-white', name: 'Black & White', look: 'High-contrast monochrome',
      suits: ['emotional', 'thriller', 'education'], exposure: 0, contrast: 1.4, saturation: 0, temperature: 0, tint: 0, fade: 0.04, vignette: 0.35, grain: 0.25 },
    { id: 'neon-night', name: 'Neon Night', look: 'Saturated magenta and cyan on a dark base',
      suits: ['gaming-music', 'thriller'], exposure: -0.3, contrast: 1.3, saturation: 1.6, temperature: -0.1, tint: 0.35, fade: 0, vignette: 0.45, grain: 0.08,
      split: { s: [-0.03, 0.04, 0.1], h: [0.1, -0.02, 0.07] } }
  ];

  var GENRE_DEFAULT_GRADE = {
    'startup-story': { grade: 'clean-bright', reason: 'Crisp, high-key look reads as credible and modern.' },
    'travel': { grade: 'golden-hour', reason: 'Warm light flatters landscapes and people.' },
    'education': { grade: 'clean-bright', reason: 'Neutral and legible so the content stays the focus.' },
    'thriller': { grade: 'moody-dark', reason: 'Deep blacks and muted colour build tension.' },
    'fashion-food': { grade: 'pastel-soft', reason: 'Soft light tones keep skin and dishes appealing.' },
    'nostalgia': { grade: 'retro-film', reason: 'Faded blacks and grain evoke the past.' },
    'emotional': { grade: 'golden-hour', reason: 'Warm, soft tones feel intimate.' },
    'gaming-music': { grade: 'neon-night', reason: 'Saturated magenta and cyan on dark suits nightlife energy.' }
  };

  function byId(id) { for (var i = 0; i < PRESETS.length; i++) if (PRESETS[i].id === id) return PRESETS[i]; return null; }
  function resolve(p) { return typeof p === 'string' ? byId(p) : p; }
  function num(v, d) { return typeof v === 'number' && isFinite(v) ? v : d; }

  // CSS/canvas filter approximation (no vignette/grain/split; those are pixel-only).
  function gradeFilter(p) {
    p = resolve(p); if (!p) return 'none';
    var ex = num(p.exposure, 0), co = num(p.contrast, 1), sa = num(p.saturation, 1),
      te = num(p.temperature, 0), ti = num(p.tint, 0), fa = num(p.fade, 0);
    var f = [];
    f.push('brightness(' + (Math.pow(2, ex) * (1 + fa * 0.1)).toFixed(3) + ')');
    f.push('contrast(' + (co * (1 - fa * 0.2)).toFixed(3) + ')');
    f.push('saturate(' + sa.toFixed(3) + ')');
    if (te > 0) f.push('sepia(' + (te * 0.35).toFixed(3) + ')');
    else if (te < 0) f.push('hue-rotate(' + (te * 14).toFixed(1) + 'deg)');
    if (ti) f.push('hue-rotate(' + (ti * 10).toFixed(1) + 'deg)');
    return f.join(' ');
  }

  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function hash2(x, y) {
    var h = (x * 374761393 + y * 668265263) | 0;
    h = (h ^ (h >>> 13)) * 1274126177 | 0;
    h = h ^ (h >>> 16);
    return ((h >>> 0) / 4294967295) - 0.5;
  }

  // In-place per-pixel grade; deterministic (grain is hash-based). Returns imageData.
  function applyGradeToImageData(imageData, p) {
    p = resolve(p); if (!p) return imageData;
    var d = imageData.data, W = imageData.width, H = imageData.height;
    var gain = Math.pow(2, num(p.exposure, 0)), co = num(p.contrast, 1), sa = num(p.saturation, 1),
      te = num(p.temperature, 0) * 0.08, ti = num(p.tint, 0) * 0.05, fa = num(p.fade, 0) * 0.2,
      vg = num(p.vignette, 0), gr = num(p.grain, 0) * 0.14, sp = p.split;
    var cx = W / 2, cy = H / 2, inv = 1 / Math.sqrt(cx * cx + cy * cy);
    for (var y = 0, i = 0; y < H; y++) {
      for (var x = 0; x < W; x++, i += 4) {
        var r = d[i] / 255 * gain, g = d[i + 1] / 255 * gain, b = d[i + 2] / 255 * gain;
        r = (r - 0.5) * co + 0.5; g = (g - 0.5) * co + 0.5; b = (b - 0.5) * co + 0.5;
        r += te + ti * 0.5; b += -te + ti * 0.5; g -= ti;
        var l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        if (sp) {
          var lc = clamp01(l), ws = (1 - lc) * (1 - lc), wh = lc * lc;
          r += sp.s[0] * ws + sp.h[0] * wh; g += sp.s[1] * ws + sp.h[1] * wh; b += sp.s[2] * ws + sp.h[2] * wh;
          l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        }
        r = l + (r - l) * sa; g = l + (g - l) * sa; b = l + (b - l) * sa;
        if (fa) { var k = 1 - fa; r = r * k + fa; g = g * k + fa; b = b * k + fa; }
        if (vg) {
          var dx = x - cx, dy = y - cy, t = Math.sqrt(dx * dx + dy * dy) * inv;
          t = clamp01((t - 0.35) / 0.65); var v = 1 - vg * t * t * (3 - 2 * t);
          r *= v; g *= v; b *= v;
        }
        if (gr) { var n = hash2(x, y) * gr; r += n; g += n; b += n; }
        d[i] = clamp01(r) * 255 + 0.5; d[i + 1] = clamp01(g) * 255 + 0.5; d[i + 2] = clamp01(b) * 255 + 0.5;
      }
    }
    return imageData;
  }

  Reel.grades = {
    presets: PRESETS, byId: byId,
    GENRE_DEFAULT_GRADE: GENRE_DEFAULT_GRADE,
    gradeFilter: gradeFilter,
    applyGradeToImageData: applyGradeToImageData
  };
})(window);
