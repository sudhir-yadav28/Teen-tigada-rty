/* Reelsmith render: plate/frame/thumbnail/gate ImageData/export. Requires grades.js, templates.js. */
(function (global) {
  'use strict';
  var Reel = global.Reel = global.Reel || {};
  var W = 1080, H = 1920;

  function grade(g) { return typeof g === 'string' ? Reel.grades.byId(g) : g; }
  function sceneProps(scene) {
    var p = Object.assign({}, scene.props || {}); if (p.id == null) p.id = scene.id; return p;
  }
  function captionOf(scene) { return scene.caption || (scene.props && scene.props.caption) || null; }
  function tmplOf(scene) { return Reel.templates.byName[scene.template] || Reel.templates.gradient_shapes; }
  function setup(canvas) {
    var ctx = canvas.getContext('2d', { willReadFrequently: false });
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    return ctx;
  }
  function makeCanvas(w, h) {
    if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
    var c = document.createElement('canvas'); c.width = w; c.height = h; return c;
  }

  function drawPlateRaw(canvas, scene, vibe, t) {
    var ctx = setup(canvas);
    ctx.save(); ctx.clearRect(0, 0, W, H);
    tmplOf(scene).draw(ctx, sceneProps(scene), vibe || {}, t || 0);
    ctx.restore();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  // Exact per-pixel grade (same maths the gates measure). opts.fast uses ctx.filter + overlays.
  function applyGrade(canvas, gp, fast) {
    gp = grade(gp); if (!gp) return;
    var ctx = canvas.getContext('2d'); ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (!fast) {
      var id = ctx.getImageData(0, 0, canvas.width, canvas.height);
      Reel.grades.applyGradeToImageData(id, gp); ctx.putImageData(id, 0, 0); return;
    }
    var tmp = makeCanvas(canvas.width, canvas.height), tc = tmp.getContext('2d');
    tc.drawImage(canvas, 0, 0);
    ctx.save(); ctx.filter = Reel.grades.gradeFilter(gp); ctx.drawImage(tmp, 0, 0); ctx.restore();
    if (gp.vignette) {
      var w = canvas.width, h = canvas.height, g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.hypot(w, h) / 2);
      g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,' + (gp.vignette * 0.9).toFixed(3) + ')');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    }
  }

  function renderPlate(canvas, scene, vibe, gradeParams, t, opts) {
    drawPlateRaw(canvas, scene, vibe, t);
    applyGrade(canvas, gradeParams, opts && opts.fast);
    return canvas;
  }
  function renderFrame(canvas, scene, vibe, gradeParams, t, opts) {
    renderPlate(canvas, scene, vibe, gradeParams, t, opts);
    var cap = captionOf(scene);
    if (cap) { var ctx = setup(canvas); Reel.templates.drawCaption(ctx, cap, vibe || {}, t || 0); ctx.setTransform(1, 0, 0, 1, 0, 0); }
    return canvas;
  }
  // Graded clean plate (no caption) at reduced size, for gate measurement.
  function plateImageData(scene, vibe, gradeParams, t) {
    var c = makeCanvas(270, 480);
    renderPlate(c, scene, vibe, gradeParams, t == null ? 0.5 : t);
    return c.getContext('2d').getImageData(0, 0, 270, 480);
  }
  function thumbnail(scene, vibe, gradeParams, w) {
    w = w || 180; var c = document.createElement('canvas'); c.width = w; c.height = Math.round(w * H / W);
    renderFrame(c, scene, vibe, gradeParams, 0.5); return c.toDataURL('image/png');
  }

  // reel: {scenes:[{id,template,props,caption,duration_s}], vibe, grade}
  function exportReel(reel, opts) {
    opts = opts || {};
    var fps = opts.fps || 30, plates = opts.plates || {}, vibe = reel.vibe || {}, gp = grade(reel.grade || opts.grade);
    var scenes = reel.scenes || [], starts = [], total = 0, beats = [];
    scenes.forEach(function (s, i) {
      var d = s.duration_s > 0 ? s.duration_s : 2; starts.push(total);
      beats.push({ t: +total.toFixed(3), type: i ? 'cut' : 'start', scene_index: i, scene_id: s.id, template: s.template });
      var c = captionOf(s); if (c && c.text) beats.push({ t: +total.toFixed(3), type: 'caption', scene_index: i, scene_id: s.id, text: c.text });
      total += d;
    });
    beats.push({ t: +total.toFixed(3), type: 'end' });
    var scaled = scenes.map(function (s) { // overlay supplied plates (images/frames) without mutating input
      var o = Object.assign({}, s), pl = plates[s.id];
      if (pl) o.props = Object.assign({}, s.props, { image: pl, frame: pl });
      return o;
    });
    return new Promise(function (resolve, reject) {
      if (!scenes.length) return reject(new Error('reel has no scenes'));
      if (typeof MediaRecorder === 'undefined') return reject(new Error('MediaRecorder unavailable'));
      var canvas = document.createElement('canvas'); canvas.width = opts.width || W; canvas.height = opts.height || H;
      var mime = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].filter(function (m) { return MediaRecorder.isTypeSupported(m); })[0] || 'video/webm';
      var stream = canvas.captureStream(fps), rec, chunks = [];
      try { rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: opts.bitrate || 6000000 }); } catch (e) { return reject(e); }
      rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
      rec.onerror = function (e) { reject(e.error || new Error('recorder error')); };
      rec.onstop = function () {
        var blob = new Blob(chunks, { type: 'video/webm' }); blob.beats = beats; blob.duration_s = total; blob.mime = mime;
        if (opts.onProgress) opts.onProgress(1); resolve(blob);
      };
      var frameMs = 1000 / fps, t0 = null, nextIdx = -1;
      function draw(el) {
        var i = scenes.length - 1; while (i > 0 && el < starts[i]) i--;
        var d = scenes[i].duration_s > 0 ? scenes[i].duration_s : 2, lt = Math.min(1, Math.max(0, (el - starts[i]) / d));
        renderFrame(canvas, scaled[i], vibe, gp, lt, { fast: true });
      }
      draw(0); rec.start(250);
      function tick(now) {
        if (t0 == null) t0 = now;
        var el = (now - t0) / 1000;
        if (el >= total) { draw(total - 1e-3); setTimeout(function () { rec.stop(); }, frameMs * 3); return; }
        draw(el); if (opts.onProgress) opts.onProgress(el / total);
        requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    });
  }

  Reel.render = { renderPlate: renderPlate, renderFrame: renderFrame, plateImageData: plateImageData, thumbnail: thumbnail, exportReel: exportReel, STAGE_W: W, STAGE_H: H };
})(window);
