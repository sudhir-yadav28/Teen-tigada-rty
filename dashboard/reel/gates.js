/* Reelsmith deterministic gates: pure functions, no DOM, no network. UMD: window.Reel.gates and module.exports. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) { module.exports = api; }
  if (root) { root.Reel = root.Reel || {}; root.Reel.gates = api; }
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';

  // All thresholds live here.
  var CONFIG = {
    contrast_normal: 4.5, contrast_large: 3, large_text_px: 24, margin: 0.05, wps_max: 3,
    hook_words_max: 12, hook_first_text_s: 1, beat_tolerance_ms: 80, grade_clip_share: 0.05,
    target_len_s: [15, 30], hashtags_max: 5, caption_chars_max: 2200, max_rounds: 3,
    marginal_share: 0.05, dead_lum: 0.002, crush_level: 5, blown_level: 250, max_samples: 20000,
    scrim_rung: 0.45, light_text_lum: 0.179
  };

  // ---- colour maths ----
  // Linearise one sRGB channel (0..255) per WCAG.
  function lin(c) { var s = c / 255; return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); }
  // WCAG relative luminance of an sRGB colour (0..255 channels).
  function luminance(r, g, b) { return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b); }
  // WCAG contrast ratio of two luminances, order-free.
  function ratio(l1, l2) { var hi = Math.max(l1, l2), lo = Math.min(l1, l2); return (hi + 0.05) / (lo + 0.05); }
  // '#rgb' or '#rrggbb' to [r,g,b].
  function hexToRgb(hex) {
    var h = String(hex || '#000000').replace('#', '');
    if (h.length === 3) { h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2]; }
    var n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  // Luminance of a hex colour.
  function hexLum(hex) { var c = hexToRgb(hex); return luminance(c[0], c[1], c[2]); }
  // Value at percentile p (0..1) of an ascending-sorted array.
  function percentile(sorted, p) { return sorted.length ? sorted[Math.min(sorted.length - 1, Math.max(0, Math.round(p * (sorted.length - 1))))] : 0; }
  // Pixel-index bounds of a fractional box, clamped to the image and at least 1px.
  function pixelBox(img, box) {
    var x0 = Math.max(0, Math.min(img.width - 1, Math.floor(box.x * img.width)));
    var y0 = Math.max(0, Math.min(img.height - 1, Math.floor(box.y * img.height)));
    var x1 = Math.max(x0 + 1, Math.min(img.width, Math.ceil((box.x + box.w) * img.width)));
    var y1 = Math.max(y0 + 1, Math.min(img.height, Math.ceil((box.y + box.h) * img.height)));
    return { x0: x0, y0: y0, x1: x1, y1: y1 };
  }

  // Worst-case contrast of text over the clean plate inside box; scrim darkens bg*(1-scrim) in sRGB.
  function boxContrast(imageData, box, textColorHex, scrim) {
    var pb = pixelBox(imageData, box), k = 1 - (scrim || 0), d = imageData.data, lums = [];
    var step = Math.max(1, Math.ceil(Math.sqrt(((pb.x1 - pb.x0) * (pb.y1 - pb.y0)) / CONFIG.max_samples)));
    for (var y = pb.y0; y < pb.y1; y += step) {
      for (var x = pb.x0; x < pb.x1; x += step) {
        var i = (y * imageData.width + x) * 4;
        lums.push(luminance(d[i] * k, d[i + 1] * k, d[i + 2] * k));
      }
    }
    lums.sort(function (a, b) { return a - b; });
    var tl = hexLum(textColorHex), light = tl > CONFIG.light_text_lum;
    var bg = percentile(lums, light ? 0.95 : 0.05);
    return { ratio: ratio(tl, bg), bgLum: bg, samples: lums.length };
  }

  // Mean and variance of whole-frame luminance (subsampled).
  function frameStats(img) {
    var n = img.width * img.height, step = Math.max(1, Math.floor(n / CONFIG.max_samples)), s = 0, s2 = 0, c = 0;
    for (var p = 0; p < n; p += step) {
      var i = p * 4, l = luminance(img.data[i], img.data[i + 1], img.data[i + 2]);
      s += l; s2 += l * l; c++;
    }
    var mean = c ? s / c : 0;
    return { mean: mean, variance: Math.max(0, (c ? s2 / c : 0) - mean * mean) };
  }

  // Word count of a string.
  function countWords(t) { var m = String(t || '').trim().split(/\s+/); return m[0] === '' ? 0 : m.length; }
  // Build a defect record.
  function mk(scene, type, measured, threshold, severity, unit) {
    return { scene: scene, type: type, measured: measured, threshold: threshold, severity: Math.max(0, severity), unit: unit };
  }
  // Smallest distance from the caption box to any frame edge (fraction of frame).
  function edgeRoom(p) { return Math.min(p.x, p.y, 1 - p.x - p.w, 1 - p.y - p.h); }

  // Check one scene against its clean plate; plate may be null to run text-only checks.
  function checkScene(scene, plate) {
    var p = scene.props || {}, defects = [], out = { defects: defects, contrast: null, wps: 0, checks: 0 };
    var wps = countWords(p.text) / Math.max(0.001, scene.duration_s);
    out.wps = wps; out.checks = 2;
    var room = edgeRoom(p);
    if (room < CONFIG.margin - 1e-9) { defects.push(mk(scene.id, 'MARGIN_CLIP', room, CONFIG.margin, (CONFIG.margin - room) / CONFIG.margin, 'frac')); }
    if (wps > CONFIG.wps_max + 1e-9) { defects.push(mk(scene.id, 'TEXT_TOO_LONG', wps, CONFIG.wps_max, (wps - CONFIG.wps_max) / CONFIG.wps_max, 'wps')); }
    if (plate) {
      out.checks = 4;
      var thr = p.font_px >= CONFIG.large_text_px ? CONFIG.contrast_large : CONFIG.contrast_normal;
      var bc = boxContrast(plate, p, p.color, p.scrim);
      out.contrast = bc;
      if (bc.ratio < thr - 1e-9) { defects.push(mk(scene.id, 'LOW_CONTRAST', bc.ratio, thr, (thr - bc.ratio) / thr, 'ratio')); }
      var fs = frameStats(plate);
      if (fs.mean < CONFIG.dead_lum || fs.variance <= 1e-12) { defects.push(mk(scene.id, 'DEAD_FRAME', fs.mean, CONFIG.dead_lum, 1, 'lum')); }
    }
    return out;
  }

  // ---- patch ladders ----
  // Shallow-copy props with overrides.
  function withProps(p, o) { var r = {}, k; for (k in p) { r[k] = p[k]; } for (k in o) { r[k] = o[k]; } return r; }
  // Rung builders return new props, or null when the rung is a no-op for this scene.
  var RUNGS = {
    set_scrim: function (p) { return (p.scrim || 0) >= CONFIG.scrim_rung ? null : withProps(p, { scrim: CONFIG.scrim_rung }); },
    flip_color: function (p) { return withProps(p, { color: hexLum(p.color) > CONFIG.light_text_lum ? '#000000' : '#ffffff' }); },
    shift_caption: function (p, d) {
      if (d.type === 'MARGIN_CLIP') {
        var m = CONFIG.margin, w = Math.min(p.w, 1 - 2 * m), h = Math.min(p.h, 1 - 2 * m);
        return withProps(p, { w: w, h: h, x: Math.min(Math.max(p.x, m), 1 - m - w), y: Math.min(Math.max(p.y, m), 1 - m - h) });
      }
      return withProps(p, { x: p.x < 0.5 ? p.x + 0.3 : p.x - 0.3 }); // naive sideways move; re-audit decides if it is safe
    },
    shrink_caption: function (p) { return withProps(p, { w: p.w * 0.85, h: p.h * 0.85, font_px: Math.round(p.font_px * 0.9) }); },
    reflow: function (p) { return withProps(p, { w: p.w * 0.75, h: Math.min(0.9, p.h * 1.2) }); },
    trim_caption: function (p, d, s) {
      var n = Math.max(1, Math.floor(CONFIG.wps_max * s.duration_s)), words = String(p.text || '').trim().split(/\s+/);
      return words.length <= n ? null : withProps(p, { text: words.slice(0, n).join(' ') });
    }
  };
  var LADDERS = {
    LOW_CONTRAST: ['set_scrim', 'flip_color', 'shift_caption'],
    MARGIN_CLIP: ['shrink_caption', 'reflow', 'shift_caption'],
    TEXT_TOO_LONG: ['trim_caption']
  };

  // Next untried rung for a defect as {rung, props}, or null when the ladder is exhausted.
  function nextPatch(scene, defect, tried) {
    var ladder = LADDERS[defect.type] || [], used = tried || [];
    for (var i = 0; i < ladder.length; i++) {
      if (used.indexOf(ladder[i]) >= 0) { continue; }
      var props = RUNGS[ladder[i]](scene.props, defect, scene);
      if (props) { return { rung: ladder[i], props: props }; }
    }
    return null;
  }

  // ---- reel audit ----
  // Audit every scene; score is the share of checks passed with equal weights.
  function auditReel(reel, plates) {
    var defects = [], perScene = {}, total = 0;
    (reel.scenes || []).forEach(function (s) {
      var r = checkScene(s, plates ? plates[s.id] : null);
      perScene[s.id] = r; total += r.checks;
      r.defects.forEach(function (d) { defects.push(d); });
    });
    return { score: total ? (total - defects.length) / total : 1, all_pass: defects.length === 0, defects: defects, perScene: perScene };
  }

  // Deep copy of plain JSON data.
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  // Stable key for a defect.
  function key(d) { return d.scene + '|' + d.type; }
  // Find a defect by key in a list.
  function find(list, k) { for (var i = 0; i < list.length; i++) { if (key(list[i]) === k) { return list[i]; } } return null; }
  // Compare audits: did the target improve, and what regressed.
  function verify(before, after, target) {
    var t = find(after.defects, key(target)), regress = [];
    after.defects.forEach(function (d) {
      var b = find(before.defects, key(d));
      if (key(d) !== key(target) && (!b || d.severity > b.severity + 1e-9)) { regress.push({ scene: d.scene, type: d.type, severity: d.severity }); }
      if (key(d) === key(target) && t && t.severity > target.severity + 1e-9) { regress.push({ scene: d.scene, type: d.type, severity: d.severity }); }
    });
    return {
      target_improved: !t || t.severity < target.severity - 1e-9, new_defects: regress,
      score_before: before.score, score_after: after.score
    };
  }
  // Locate a scene by id.
  function sceneById(reel, id) { return reel.scenes.filter(function (s) { return s.id === id; })[0]; }

  // Bounded repair loop: patch one defect at a time, re-audit all scenes, commit or roll back.
  function repairReel(reel, plates, maxRounds) {
    var cap = maxRounds == null ? CONFIG.max_rounds : maxRounds;
    var cur = clone(reel), trace = [], tried = {}, handled = {}, accepted = [], escalated = [], round = 0;
    function entry(d, decision, rung, reason, before, after, ver, outcome) {
      trace.push({
        round: round, scene: d.scene, defect: d.type, observe: { measured: d.measured, threshold: d.threshold, severity: d.severity },
        decide: { decision: decision, rung: rung, reason: reason, by: 'policy' }, act: { before: before, after: after },
        verify: ver, outcome: outcome, cost: 0
      });
    }
    for (;;) {
      var audit = auditReel(cur, plates);
      var pending = audit.defects.filter(function (d) { return !handled[key(d)]; })
        .sort(function (a, b) { return b.severity - a.severity; });
      if (!pending.length) { break; }
      round++;
      if (round > cap) {
        pending.forEach(function (d) {
          handled[key(d)] = true; escalated.push(d);
          entry(d, 'escalate', null, 'round cap reached', null, null, null, 'escalated');
        });
        break;
      }
      var d = pending[0], sc = sceneById(cur, d.scene);
      handled[key(d)] = d.severity <= CONFIG.marginal_share || undefined;
      if (d.severity <= CONFIG.marginal_share) {
        accepted.push(d);
        entry(d, 'accept', null, 'within ' + CONFIG.marginal_share * 100 + '% of threshold; ships as marginal', null, null, null, 'accepted');
        continue;
      }
      var done = false, tk = key(d);
      tried[tk] = tried[tk] || [];
      for (var patch = nextPatch(sc, d, tried[tk]); patch && !done; patch = nextPatch(sc, d, tried[tk])) {
        tried[tk].push(patch.rung);
        var before = sc.props;
        sc.props = patch.props;
        var ver = verify(audit, auditReel(cur, plates), d);
        var ok = ver.target_improved && ver.new_defects.length === 0 && ver.score_after >= ver.score_before - 1e-12;
        if (!ok) { sc.props = before; }
        entry(d, 'patch', patch.rung, ok ? 'target improved, nothing regressed' : (ver.target_improved ? 'regression detected' : 'target not improved'),
          before, patch.props, ver, ok ? 'committed' : 'rolled_back');
        done = ok;
      }
      if (!done) {
        handled[tk] = true; escalated.push(d);
        entry(d, 'escalate', null, 'ladder exhausted', null, null, null, 'escalated');
      }
    }
    var fin = auditReel(cur, plates);
    return {
      reel: cur, trace: trace,
      final: {
        score: fin.score, all_pass: fin.all_pass, shipped: escalated.length === 0, accepted: accepted,
        escalated: escalated, defects: fin.defects, rounds: Math.min(round, cap)
      }
    };
  }

  // ---- hook, beats, grade, post plan ----
  // Hook gate: too many words or text appears too late.
  function checkHook(text, firstTextAtS) {
    var out = [], n = countWords(text), c = CONFIG;
    if (n > c.hook_words_max) { out.push(mk('hook', 'WEAK_HOOK', n, c.hook_words_max, (n - c.hook_words_max) / c.hook_words_max, 'words')); }
    if (firstTextAtS > c.hook_first_text_s) { out.push(mk('hook', 'WEAK_HOOK', firstTextAtS, c.hook_first_text_s, (firstTextAtS - c.hook_first_text_s) / c.hook_first_text_s, 's')); }
    return out;
  }
  // Beat times in seconds from offset up to duration.
  function beatGrid(bpm, durationS, offsetS) {
    var out = [], step = 60 / bpm, t = offsetS || 0;
    for (var i = 0; t <= durationS + 1e-9; i++) { out.push(t); t = (offsetS || 0) + (i + 1) * step; }
    return out;
  }
  // Nearest grid time to t.
  function nearest(t, grid) {
    var best = grid[0];
    grid.forEach(function (g) { if (Math.abs(g - t) < Math.abs(best - t)) { best = g; } });
    return best;
  }
  // Cuts further than tolMs from any beat become BEAT_DRIFT defects.
  function beatDrift(cutTimes, grid, tolMs) {
    var tol = tolMs == null ? CONFIG.beat_tolerance_ms : tolMs, defects = [];
    cutTimes.forEach(function (t, i) {
      var ms = Math.abs(nearest(t, grid) - t) * 1000;
      if (ms > tol) { defects.push(mk('cut' + i, 'BEAT_DRIFT', ms, tol, (ms - tol) / tol, 'ms')); }
    });
    return { defects: defects };
  }
  // Snap each cut to its nearest beat.
  function snapCuts(cutTimes, grid) { return cutTimes.map(function (t) { return nearest(t, grid); }); }

  // Share of crushed and blown pixels; GRADE_CLIP when either exceeds the limit.
  function gradeClip(imageData) {
    var n = imageData.width * imageData.height, step = Math.max(1, Math.floor(n / CONFIG.max_samples)), c = 0, b = 0, t = 0, d = imageData.data;
    for (var p = 0; p < n; p += step) {
      var i = p * 4, y = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
      if (y <= CONFIG.crush_level) { c++; } else if (y >= CONFIG.blown_level) { b++; }
      t++;
    }
    var cs = t ? c / t : 0, bs = t ? b / t : 0, worst = Math.max(cs, bs), lim = CONFIG.grade_clip_share;
    var defect = worst > lim ? mk('grade', 'GRADE_CLIP', worst, lim, (worst - lim) / lim, 'share') : null;
    return { crushed_share: cs, blown_share: bs, defect: defect, defects: defect ? [defect] : [] };
  }
  // Return gentler grade params: lifted shadows, softer contrast.
  function softenGrade(params) {
    var p = params || {};
    return withProps(p, {
      lift: Math.min(0.2, (p.lift || 0) + 0.04), contrast: Math.max(0.7, (p.contrast == null ? 1 : p.contrast) * 0.9),
      gain: Math.max(0.8, (p.gain == null ? 1 : p.gain) * 0.95)
    });
  }

  // Post plan: caption length and hashtag count vs platform limits.
  function checkPostPlan(post, platformLimits) {
    var lim = withProps({ caption_chars_max: CONFIG.caption_chars_max, hashtags_max: CONFIG.hashtags_max }, platformLimits || {});
    var cap = String(post.caption || ''), tags = post.hashtags || (cap.match(/#\w+/g) || []), out = [];
    if (cap.length > lim.caption_chars_max) { out.push(mk('post', 'CAPTION_TOO_LONG', cap.length, lim.caption_chars_max, (cap.length - lim.caption_chars_max) / lim.caption_chars_max, 'chars')); }
    if (tags.length > lim.hashtags_max) { out.push(mk('post', 'TOO_MANY_HASHTAGS', tags.length, lim.hashtags_max, (tags.length - lim.hashtags_max) / lim.hashtags_max, 'tags')); }
    return { defects: out, caption_chars: cap.length, hashtags: tags.length };
  }
  // Words-per-second gate over captions [{id,text,duration_s}].
  function wordsPerSecond(captions) {
    var defects = [], max = 0;
    captions.forEach(function (c, i) {
      var w = countWords(c.text) / Math.max(0.001, c.duration_s), id = c.id == null ? 'caption' + i : c.id;
      max = Math.max(max, w);
      if (w > CONFIG.wps_max + 1e-9) { defects.push(mk(id, 'TEXT_TOO_LONG', w, CONFIG.wps_max, (w - CONFIG.wps_max) / CONFIG.wps_max, 'wps')); }
    });
    return { max: max, defects: defects };
  }

  return {
    CONFIG: CONFIG, luminance: luminance, ratio: ratio, hexToRgb: hexToRgb, boxContrast: boxContrast, checkScene: checkScene,
    nextPatch: nextPatch, auditReel: auditReel, repairReel: repairReel, checkHook: checkHook, beatGrid: beatGrid,
    beatDrift: beatDrift, snapCuts: snapCuts, gradeClip: gradeClip, softenGrade: softenGrade, checkPostPlan: checkPostPlan,
    wordsPerSecond: wordsPerSecond
  };
});
