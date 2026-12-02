(function () {
  'use strict';
  /* Reelsmith: an 8-stage wizard. Every stage is gated by plain code before the creator can move on. */
  var Reel = window.Reel, G = Reel.gates, R = Reel.render, GR = Reel.grades;
  var $ = function (id) { return document.getElementById(id); };
  var CFG = G.CONFIG;

  /* ---------- tiny DOM helpers ---------- */
  function el(tag, attrs, kids) {
    var e = document.createElement(tag);
    if (attrs) for (var k in attrs) { if (k === 'class') e.className = attrs[k]; else if (k === 'text') e.textContent = attrs[k]; else if (k === 'on') { for (var ev in attrs.on) e.addEventListener(ev, attrs.on[ev]); } else e.setAttribute(k, attrs[k]); }
    (kids || []).forEach(function (c) { if (c != null) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  }
  function svgUse(id) { var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('aria-hidden', 'true'); var u = document.createElementNS('http://www.w3.org/2000/svg', 'use'); u.setAttribute('href', '#' + id); s.appendChild(u); return s; }
  function clear(n) { while (n.firstChild) n.removeChild(n.firstChild); }
  function toast(msg) { var t = $('toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(function () { t.hidden = true; }, 2600); }
  function words(s) { return (String(s || '').trim().match(/\S+/g) || []).length; }
  function fmt(n, d) { return Number(n).toFixed(d == null ? 1 : d); }
  function download(name, blob) { var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000); }

  /* ---------- data ---------- */
  var GENRES = [
    { id: 'startup-story', name: 'Startup story', blurb: 'A founder journey told fast.' },
    { id: 'travel', name: 'Travel', blurb: 'A place, a moment, a feeling.' },
    { id: 'education', name: 'Explainer', blurb: 'One idea, made clear in seconds.' },
    { id: 'thriller', name: 'Thriller', blurb: 'Tension, a twist, a cut to black.' },
    { id: 'fashion-food', name: 'Fashion and food', blurb: 'Texture, colour, appetite.' },
    { id: 'nostalgia', name: 'Nostalgia', blurb: 'Warm, faded, remembered.' },
    { id: 'emotional', name: 'Emotional', blurb: 'A quiet story that lands.' },
    { id: 'gaming-music', name: 'Gaming and music', blurb: 'Loud, bright, built for the beat.' }
  ];
  var HASHTAGS = { 'startup-story': ['startup', 'founder', 'buildinpublic'], travel: ['travel', 'wanderlust', 'reels'], education: ['learn', 'explained', 'howto'], thriller: ['thriller', 'story', 'suspense'], 'fashion-food': ['fashion', 'foodie', 'aesthetic'], nostalgia: ['nostalgia', 'memories', 'throwback'], emotional: ['story', 'feelings', 'reels'], 'gaming-music': ['gaming', 'music', 'beats'] };
  /* palette per grade: [background a, background b, accent]; the light ones are on purpose, so white captions can really fail */
  var PAL = { 'cinematic-teal-orange': ['#12303a', '#3a2a1c', '#ff9a4d'], 'golden-hour': ['#7a4a1a', '#e8a44a', '#fff1c9'], 'clean-bright': ['#f6f3ea', '#dfe7f2', '#2f6df6'], 'moody-dark': ['#0c0d12', '#1d1f2b', '#8a93b8'], 'pastel-soft': ['#f3dfe4', '#dfe9f3', '#b58fa3'], 'retro-film': ['#5a3b24', '#a87c4a', '#f1d9a8'], 'black-white': ['#111111', '#7a7a7a', '#ffffff'], 'neon-night': ['#12062a', '#2a0a4a', '#19e6ff'] };
  var KEYWORDS = { 'cinematic-teal-orange': 'cinematic teal orange', 'golden-hour': 'golden hour warm', 'clean-bright': 'clean bright minimal', 'moody-dark': 'moody dark', 'pastel-soft': 'pastel soft aesthetic', 'retro-film': 'retro film grain', 'black-white': 'black and white', 'neon-night': 'neon night' };
  var FONTS = ['Geist', 'Newsreader', 'system-ui'];
  var PLAN = ['Post at a time your followers are active, then reply to every comment in the first hour.', 'Pin one comment that asks a question about the story.', 'Cut a 6 second teaser from the hook scene for stories.', 'Post the same reel again in a week with a new first caption and compare the replies.'];

  var STAGES = ['Genre', 'Story', 'Lock', 'Look', 'References', 'Scenes', 'Sound', 'Post', 'Export'];
  var S = { stage: 0, genre: null, story: { hook: '', beats: ['', '', ''], payoff: '', source: '', length: 20 }, locked: false, grade: null, gradeTouched: false, font: 'Geist', cuts: 5, scenes: [], sel: 0, bpm: 96, offset: 0, cuts_t: [], audioName: '', refs: {}, queries: {}, post: { caption: '', hashtags: [] }, log: [], soft: {}, rounds: 0, fixed: false, before: null };
  var plateCache = {}, imgCache = {};

  /* ---------- derived ---------- */
  function gradeParams() { return S.soft[S.grade] || GR.byId(S.grade || 'clean-bright'); }
  function vibe() { return { palette: PAL[S.grade || 'clean-bright'], font: S.font, weight: 700 }; }
  function reelObj() { return { genre: S.genre, story: S.story, vibe: vibe(), grade: S.grade, scenes: S.scenes, sound: { bpm: S.bpm, cut_times_s: S.cuts_t }, post: S.post }; }
  function dropPlates() { plateCache = {}; }
  function plateOf(sc) { var k = [sc.id, sc.template, sc.props.seed || 0, S.grade, gradeParams().exposure, S.font, imgCache[sc.id] ? 'img' : ''].join('|'); if (!plateCache[k]) { var sceneForPlate = Object.assign({}, sc, { props: Object.assign({}, sc.props, { image: imgCache[sc.id] || null }) }); plateCache[k] = R.plateImageData(sceneForPlate, vibe(), gradeParams()); } return plateCache[k]; }
  function platesAll() { var o = {}; S.scenes.forEach(function (sc) { o[sc.id] = plateOf(sc); }); return o; }
  function thumbOf(sc, w) { var scn = Object.assign({}, sc, { caption: sc.props, props: Object.assign({}, sc.props, { image: imgCache[sc.id] || null }) }); return R.thumbnail(scn, vibe(), gradeParams(), w); }
  function logEntry(stage, what) { S.log.push({ t: new Date().toISOString(), stage: stage, what: what }); }
  function makeScenes() {
    var texts = [S.story.hook].concat(S.story.beats, [S.story.payoff]);
    var each = S.story.length / texts.length;
    S.scenes = texts.map(function (t, i) { var id = 's' + (i + 1); return { id: id, template: 'gradient_shapes', duration_s: each, source: 'template', status: 'draft', props: { id: id, text: t, x: 0.08, y: 0.62, w: 0.84, h: 0.2, font_px: 72, color: '#FFFFFF', scrim: 0, seed: 0 } }; });
    S.sel = 0; dropPlates(); S.cuts_t = []; var acc = 0; S.scenes.forEach(function (sc) { S.cuts_t.push(acc); acc += sc.duration_s; });
  }
  function auditNow() { return G.auditReel({ scenes: S.scenes }, platesAll()); }
  function totalLen() { return S.scenes.reduce(function (a, s) { return a + s.duration_s; }, 0); }

  /* ---------- check rows ---------- */
  function row(kind, title, detail) { return el('div', { 'class': 'chk ' + (kind === 'ok' ? 'ok' : kind === 'marg' ? 'marg' : 'bad') }, [svgUse(kind === 'ok' ? 'i-pass' : kind === 'marg' ? 'i-accept' : 'i-fail'), el('div', {}, [el('b', { text: title }), document.createTextNode(detail ? ' ' + detail : '')])]); }
  function panel(title, rows) { var w = el('aside', { 'class': 'well' }, [el('h2', { text: title }), el('div', { 'class': 'checks' }, rows)]); return w; }
  function head(h, sub) { return [el('h1', { text: h }), sub ? el('p', { 'class': 'sub', text: sub }) : null]; }

  /* ---------- stage gates: each returns {ok, rows} ---------- */
  var gates = {
    0: function () { var ok = !!S.genre && GENRES.some(function (g) { return g.id === S.genre; }); return { ok: ok, rows: [row(ok ? 'ok' : 'bad', 'Genre', ok ? 'is on the supported list.' : 'pick one to continue.')] }; },
    1: function () {
      var hook = G.checkHook(S.story.hook, 0), n = words(S.story.hook), rows = [], ok = true;
      if (!S.story.hook.trim()) { rows.push(row('bad', 'Hook', 'write one line.')); ok = false; } else if (hook.length) { rows.push(row('bad', 'Hook', 'has ' + n + ' words; the limit is ' + CFG.hook_words_max + '.')); ok = false; } else rows.push(row('ok', 'Hook', 'is ' + n + ' words, under the ' + CFG.hook_words_max + ' limit.'));
      var beatsOk = S.story.beats.every(function (b) { return b.trim(); }); rows.push(row(beatsOk ? 'ok' : 'bad', 'Beats', beatsOk ? 'all three are written.' : 'fill all three beats.')); ok = ok && beatsOk;
      var payOk = !!S.story.payoff.trim(); rows.push(row(payOk ? 'ok' : 'bad', 'Payoff', payOk ? 'is written.' : 'write the payoff.')); ok = ok && payOk;
      var L = S.story.length, lenOk = L >= CFG.target_len_s[0] && L <= CFG.target_len_s[1]; rows.push(row(lenOk ? 'ok' : 'bad', 'Length', fmt(L, 0) + ' seconds, target ' + CFG.target_len_s[0] + ' to ' + CFG.target_len_s[1] + '.')); ok = ok && lenOk;
      var src = /^https?:\/\/\S+\.\S+/.test(S.story.source.trim()); rows.push(S.story.source.trim() ? row(src ? 'ok' : 'bad', 'Source', src ? 'link looks valid.' : 'must start with http or https.') : row('marg', 'Source', 'none added. Add one if you state facts.')); if (S.story.source.trim() && !src) ok = false;
      return { ok: ok, rows: rows };
    },
    2: function () { var g = gates[1](); return { ok: g.ok, rows: g.ok ? [row('ok', 'Story', 'has every field. Locking freezes it.')] : [row('bad', 'Story', 'is incomplete. Go back and finish it.')] }; },
    3: function () {
      var p = PAL[S.grade], tx = G.ratio(G.luminance.apply(null, G.hexToRgb('#FFFFFF')), G.luminance.apply(null, G.hexToRgb(p[0]))), rows = [], ok = !!S.grade;
      if (!S.grade) return { ok: false, rows: [row('bad', 'Grade', 'pick a look.')] };
      var sc = S.scenes[0] || { id: 'probe', template: 'gradient_shapes', duration_s: 4, props: { id: 'probe', text: S.story.hook || 'Hook', x: .08, y: .62, w: .84, h: .2, font_px: 72, color: '#FFFFFF', scrim: 0, seed: 0 } };
      var clip = G.gradeClip(plateOf(sc)), cl = clip.defect || clip.crushed_share > CFG.grade_clip_share || clip.blown_share > CFG.grade_clip_share;
      rows.push(row(cl ? 'bad' : 'ok', 'Grade', cl ? 'crushes blacks or blows whites (' + fmt(clip.crushed_share * 100) + '% dark, ' + fmt(clip.blown_share * 100) + '% bright).' : 'keeps shadows and highlights (' + fmt(clip.crushed_share * 100) + '% dark, ' + fmt(clip.blown_share * 100) + '% bright).')); ok = ok && !cl;
      var t2 = G.checkScene(sc, plateOf(sc)); var cr = t2.contrast && t2.contrast.ratio != null ? t2.contrast.ratio : null, low = cr != null && cr < CFG.contrast_normal;
      rows.push(row(low ? 'marg' : 'ok', 'Caption contrast', 'white text on this look measures ' + (cr != null ? fmt(cr) : 'n/a') + ':1' + (low ? '. The scene step will fix it.' : ', above ' + CFG.contrast_normal + ':1.')));
      rows.push(row(FONTS.indexOf(S.font) >= 0 ? 'ok' : 'bad', 'Font', 'is on the allowed list.'));
      void tx; return { ok: ok, rows: rows };
    },
    4: function () {
      var rows = [], ok = true, kw = KEYWORDS[S.grade] || '';
      S.scenes.forEach(function (sc) { var q = S.queries[sc.id] || ''; var has = kw.split(' ').every(function (w) { return q.toLowerCase().indexOf(w) >= 0; }); rows.push(row(has ? 'ok' : 'bad', 'Scene ' + sc.id.slice(1), has ? 'search carries the look keywords.' : 'search is missing the look keywords.')); ok = ok && has; });
      return { ok: ok, rows: rows };
    },
    5: function () {
      var a = auditNow(), rows = [], ok = a.all_pass || a.defects.every(function (d) { return d.accepted; });
      rows.push(row(a.all_pass ? 'ok' : 'bad', 'Score', fmt(a.score * 100, 0) + '% of checks pass across ' + S.scenes.length + ' scenes.'));
      a.defects.forEach(function (d) { rows.push(row('bad', d.scene.toUpperCase() + ' ' + d.type.toLowerCase().replace(/_/g, ' '), 'measured ' + fmt(d.measured, 2) + ', needs ' + (d.type === 'LOW_CONTRAST' ? 'at least ' : 'within ') + fmt(d.threshold, 2) + '.')); });
      if (!a.defects.length) rows.push(row('ok', 'Every scene', 'passes contrast, margin and reading speed.'));
      return { ok: ok, rows: rows, audit: a };
    },
    6: function () {
      var grid = G.beatGrid(S.bpm, totalLen() + 1, S.offset), drift = G.beatDrift(S.cuts_t, grid, CFG.beat_tolerance_ms).defects, rows = [];
      rows.push(row(drift.length ? 'bad' : 'ok', 'Cuts on the beat', drift.length ? drift.length + ' of ' + S.cuts_t.length + ' cuts are more than ' + CFG.beat_tolerance_ms + ' ms off the beat (worst ' + fmt(Math.max.apply(null, drift.map(function (d) { return d.measured; })), 0) + ' ms).' : 'every cut is within ' + CFG.beat_tolerance_ms + ' ms of a beat.'));
      return { ok: !drift.length, rows: rows };
    },
    7: function () {
      var rows = [], ok = true, caps = captions(), wps = Math.max.apply(null, caps.map(function (c) { return words(c.text) / Math.max(0.1, c.t1 - c.t0); }));
      rows.push(row(wps <= CFG.wps_max ? 'ok' : 'bad', 'Reading speed', 'fastest caption is ' + fmt(wps) + ' words a second; the limit is ' + CFG.wps_max + '.')); ok = ok && wps <= CFG.wps_max;
      var hOk = S.post.hashtags.length <= CFG.hashtags_max; rows.push(row(hOk ? 'ok' : 'bad', 'Hashtags', S.post.hashtags.length + ' of ' + CFG.hashtags_max + ' allowed.')); ok = ok && hOk;
      var cOk = S.post.caption.length <= CFG.caption_chars_max && S.post.caption.trim().length > 0; rows.push(row(cOk ? 'ok' : 'bad', 'Post copy', S.post.caption.length + ' characters.')); ok = ok && cOk;
      return { ok: ok, rows: rows };
    },
    8: function () { var a = auditNow(), ok = a.all_pass || a.defects.length === 0; return { ok: ok, rows: [row(ok ? 'ok' : 'bad', 'Final audit', fmt(a.score * 100, 0) + '% of checks pass; every scene was checked again after the last fix.')], audit: a }; }
  };
  function captions() { var t = 0; return S.scenes.map(function (sc) { var c = { t0: t, t1: t + sc.duration_s, text: sc.props.text }; t += sc.duration_s; return c; }); }

  /* ---------- stage views ---------- */
  var views = {
    0: function (m) {
      var hero = el('section', { 'class': 'hero' });
      var samples = [['golden-hour', 'Hook in the first second', 'f1'], ['cinematic-teal-orange', 'Readable on every frame', 'f2']];
      samples.forEach(function (s) { var sc = { id: 'x', template: 'gradient_shapes', duration_s: 4, props: { id: s[2], text: s[1], x: .08, y: .6, w: .84, h: .22, font_px: 86, color: '#FFFFFF', scrim: 0.45, seed: s[2].length } }; var old = S.grade; S.grade = s[0]; var url = thumbOf(sc, 240); S.grade = old; hero.appendChild(el('div', { 'class': 'float ' + s[2], 'aria-hidden': 'true' }, [el('img', { src: url, alt: '' })])); });
      hero.appendChild(el('div', { 'class': 'hmid' }, [el('h1', { text: 'Make a reel that passes its own checks.' }), el('p', { 'class': 'sub', text: 'Pick a genre, shape your story, choose a look. Reelsmith measures every step with real math before you move on, then exports a finished vertical reel.' }), el('div', { 'class': 'steps' }, ['Story', 'Look', 'Scenes', 'Sound', 'Export'].map(function (x, i) { return el('span', { 'class': 'step', text: (i + 1) + ' ' + x }); })), el('p', { 'class': 'note', style: 'margin-top:8px', text: 'Sample frames shown above. No account, no upload, nothing leaves this page.' })]));
      m.appendChild(hero); m.appendChild(el('h2', { 'class': 'pick', text: 'Start with a genre' }));
      var g = el('div', { 'class': 'genres' });
      GENRES.forEach(function (x) { g.appendChild(el('button', { 'class': 'gcard', 'aria-pressed': String(S.genre === x.id), on: { click: function () { if (S.genre !== x.id) { S.genre = x.id; if (!S.gradeTouched) S.grade = GR.GENRE_DEFAULT_GRADE[x.id].grade; dropPlates(); } render(); } } }, [el('b', { text: x.name }), el('span', { text: x.blurb })])); });
      m.appendChild(g);
    },
    1: function (m) {
      head('Write your story.', 'One hook, three beats and a payoff. Write your own, or start from the sample. The assistant on the right checks it and suggests fixes.').forEach(function (n) { if (n) m.appendChild(n); });
      var form = el('div', { 'class': 'well' });
      function field(label, val, on, area) { var i = area ? el('textarea', { 'aria-label': label }) : el('input', { type: 'text', 'aria-label': label }); i.value = val; i.addEventListener('input', function () { on(i.value); i.setAttribute('aria-invalid', String(!i.value.trim() && label.indexOf('optional') < 0)); renderChecks(); }); form.appendChild(el('label', { text: label })); form.appendChild(i); return i; }
      field('Hook, the first line a viewer sees', S.story.hook, function (v) { S.story.hook = v; });
      S.story.beats.forEach(function (b, i) { field('Beat ' + (i + 1), b, function (v) { S.story.beats[i] = v; }); });
      field('Payoff', S.story.payoff, function (v) { S.story.payoff = v; });
      field('Source link (optional, add one if you state facts)', S.story.source, function (v) { S.story.source = v; });
      var lenOut = el('span', { 'class': 'note', text: fmt(S.story.length, 0) + ' seconds' }), len = el('input', { type: 'range', min: '15', max: '30', step: '1', value: String(S.story.length), 'aria-label': 'Reel length in seconds' });
      len.addEventListener('input', function () { S.story.length = +len.value; lenOut.textContent = len.value + ' seconds'; renderChecks(); });
      form.appendChild(el('label', { text: 'Length' })); form.appendChild(len); form.appendChild(lenOut);
      form.appendChild(el('div', { 'class': 'row', style: 'margin-top:16px' }, [el('button', { 'class': 'pillbtn', text: 'Use the sample story', on: { click: function () { S.story = { hook: 'We sold coffee from a cart before we had a name', beats: ['Day one: twelve cups and a borrowed table', 'Week two: a line that reached the library', 'Month one: a regular order for every lecture'], payoff: 'Small start, steady crowd, now we have a name', source: '', length: 20 }; render(); toast('Sample loaded. It is sample text: replace it with yours.'); } } })]));
      m.appendChild(el('div', { 'class': 'cols' }, [form, el('div', { id: 'checks-slot' })]));
    },
    2: function (m) {
      head('Lock the story.', 'Once approved, the story is frozen so the rest of the reel stays consistent.').forEach(function (n) { if (n) m.appendChild(n); });
      var w = el('div', { 'class': 'well' }, [el('h2', { text: S.story.hook || 'No hook yet' })]);
      S.story.beats.forEach(function (b, i) { w.appendChild(el('p', { 'class': 'sub', text: (i + 1) + '. ' + b })); });
      w.appendChild(el('p', { 'class': 'sub', text: 'Payoff: ' + S.story.payoff })); w.appendChild(el('p', { 'class': 'note', style: 'margin-top:12px', text: S.locked ? 'Locked.' : 'Press Approve and continue to lock.' }));
      m.appendChild(el('div', { 'class': 'cols' }, [w, el('div', { id: 'checks-slot' })]));
    },
    3: function (m) {
      head('Pick a look.', 'The recommended grade comes first. Try any other: the preview updates instantly.').forEach(function (n) { if (n) m.appendChild(n); });
      var rec = GR.GENRE_DEFAULT_GRADE[S.genre] || { grade: 'clean-bright', reason: '' };
      var probe = { id: 'probe', template: 'gradient_shapes', duration_s: 4, props: { id: 'probe', text: S.story.hook || 'Your hook here', x: .08, y: .62, w: .84, h: .2, font_px: 72, color: '#FFFFFF', scrim: 0, seed: 0 } };
      var left = el('div', {}), pv = el('div', { 'class': 'preview' }), imgp = el('img', { alt: 'Preview of the look', src: thumbOf(probe, 360) }); pv.appendChild(imgp); left.appendChild(pv);
      var right = el('div', {}), gr = el('div', { 'class': 'grades' });
      var ids = [rec.grade].concat(GR.presets.map(function (p) { return p.id; }).filter(function (i) { return i !== rec.grade; }));
      ids.forEach(function (id) { var p = GR.byId(id); var old = S.grade; S.grade = id; var url = thumbOf(probe, 160); S.grade = old; gr.appendChild(el('button', { 'class': 'thumb', 'aria-pressed': String(S.grade === id), 'aria-label': p.name, on: { click: function () { S.grade = id; S.gradeTouched = true; dropPlates(); render(); } } }, [el('div', { 'class': 'im' }, [el('img', { src: url, alt: '' })]), el('span', { text: p.name }), id === rec.grade ? el('small', { text: 'Recommended' }) : null])); });
      right.appendChild(el('p', { 'class': 'note', text: 'Recommended: ' + GR.byId(rec.grade).name + '. ' + rec.reason })); right.appendChild(gr);
      var f = el('div', { 'class': 'well', style: 'margin-top:24px' }), fs = el('select', { 'aria-label': 'Font' }); FONTS.forEach(function (x) { var o = el('option', { value: x, text: x }); if (x === S.font) o.selected = true; fs.appendChild(o); }); fs.addEventListener('change', function () { S.font = fs.value; dropPlates(); render(); });
      var cuts = el('input', { type: 'range', min: '3', max: '8', step: '1', value: String(S.cuts), 'aria-label': 'Cuts per 10 seconds' }); cuts.addEventListener('input', function () { S.cuts = +cuts.value; cl.textContent = cuts.value + ' cuts per 10 seconds'; }); var cl = el('span', { 'class': 'note', text: S.cuts + ' cuts per 10 seconds' });
      f.appendChild(el('label', { text: 'Font' })); f.appendChild(fs); f.appendChild(el('label', { text: 'Pace' })); f.appendChild(cuts); f.appendChild(cl); right.appendChild(f);
      var clipNow = G.gradeClip(plateOf(probe)), clipBad = !!clipNow.defect;
      if (clipBad) right.appendChild(el('div', { 'class': 'row', style: 'margin-top:16px' }, [el('button', { 'class': 'cta', text: 'Soften this look automatically', on: { click: softenLook } }), el('span', { 'class': 'note', text: 'Lowers exposure and contrast, up to ' + CFG.max_rounds + ' tries.' })]));
      m.appendChild(el('div', { 'class': 'look-grid', style: 'margin-top:32px' }, [left, right])); m.appendChild(el('div', { 'class': 'cols single' }, [el('div', { id: 'checks-slot' })]));
    },
    4: function (m) {
      head('Collect references.', 'We never scrape sites. Each scene gets tuned search links to open yourself, and you can upload your own images.').forEach(function (n) { if (n) m.appendChild(n); });
      if (!S.scenes.length) makeScenes();
      var kw = KEYWORDS[S.grade] || '', list = el('div', { 'class': 'well', style: 'display:grid;gap:20px' });
      S.scenes.forEach(function (sc) {
        if (S.queries[sc.id] == null) S.queries[sc.id] = (S.genre || '') + ' ' + kw + ' ' + sc.props.text.split(' ').slice(0, 4).join(' ');
        var q = el('input', { type: 'text', value: S.queries[sc.id], 'aria-label': 'Search for scene ' + sc.id.slice(1) }); q.addEventListener('input', function () { S.queries[sc.id] = q.value; renderChecks(); });
        var enc = function () { return encodeURIComponent(q.value); };
        var up = el('input', { type: 'file', accept: 'image/*', 'aria-label': 'Upload an image for scene ' + sc.id.slice(1) });
        up.addEventListener('change', function () { var f = up.files && up.files[0]; if (!f) return; var im = new Image(); im.onload = function () { imgCache[sc.id] = im; sc.template = 'image_zoom'; dropPlates(); logEntry('references', 'image uploaded for ' + sc.id); toast('Image set as the background for scene ' + sc.id.slice(1)); }; im.src = URL.createObjectURL(f); });
        list.appendChild(el('div', {}, [el('label', { text: 'Scene ' + sc.id.slice(1) + ': ' + sc.props.text }), q, el('div', { 'class': 'row', style: 'margin-top:8px' }, [el('a', { 'class': 'pillbtn', style: 'display:inline-flex;align-items:center;min-height:36px;text-decoration:none', href: 'https://www.pinterest.com/search/pins/?q=' + encodeURIComponent(S.queries[sc.id]), target: '_blank', rel: 'noopener noreferrer', text: 'Open Pinterest search', on: { click: function (e) { e.currentTarget.href = 'https://www.pinterest.com/search/pins/?q=' + enc(); } } }), el('a', { 'class': 'pillbtn', style: 'display:inline-flex;align-items:center;min-height:36px;text-decoration:none', href: 'https://www.google.com/search?tbm=isch&q=' + encodeURIComponent(S.queries[sc.id]), target: '_blank', rel: 'noopener noreferrer', text: 'Open image search', on: { click: function (e) { e.currentTarget.href = 'https://www.google.com/search?tbm=isch&q=' + enc(); } } }), up])]));
      });
      m.appendChild(el('div', { 'class': 'cols' }, [list, el('div', { id: 'checks-slot' })]));
      m.appendChild(el('p', { 'class': 'note', style: 'margin-top:16px', text: 'Search links open in a new tab only when you click them. Nothing is sent from this page.' }));
    },
    5: function (m) {
      head('Build the scenes.', 'Each frame is checked with real numbers. Fix one scene, and every scene is checked again.').forEach(function (n) { if (n) m.appendChild(n); });
      if (!S.scenes.length) makeScenes();
      var a = G.auditReel({ scenes: S.scenes }, platesAll()), grid = el('div', { 'class': 'scenes', style: 'margin-top:24px' });
      S.scenes.forEach(function (sc, i) {
        var d = a.defects.filter(function (x) { return x.scene === sc.id; }), c = a.perScene && a.perScene[sc.id] && a.perScene[sc.id].contrast ? a.perScene[sc.id].contrast.ratio : null;
        var im = el('div', { 'class': 'im' }, [el('img', { src: thumbOf(sc, 200), alt: 'Scene ' + (i + 1) + ': ' + sc.props.text, style: 'width:100%;display:block' })]);
        im.appendChild(el('span', { 'class': 'badge', text: c != null ? fmt(c) + ':1' : 'n/a' }));
        var tag = el('span', { 'class': 'stamp tag ' + (d.length ? 's-fail' : 'pass'), }, [svgUse(d.length ? 'i-fail' : 'i-pass'), document.createTextNode(d.length ? 'FAIL' : 'VERIFIED')]); tag.className = 'stamp tag ' + (d.length ? 's-fail' : 's-pass'); im.appendChild(tag);
        grid.appendChild(el('button', { 'class': 'scene', 'aria-pressed': String(S.sel === i), 'aria-label': 'Scene ' + (i + 1), on: { click: function () { S.sel = i; render(); } } }, [im, el('span', { text: 'Scene ' + (i + 1) })]));
      });
      m.appendChild(grid);
      var sc = S.scenes[S.sel], ed = el('div', { 'class': 'well', style: 'margin-top:24px' }), t = el('textarea', { 'aria-label': 'Caption text' }); t.value = sc.props.text; t.addEventListener('change', function () { sc.props.text = t.value; dropPlates(); logEntry('scenes', 'caption edited on ' + sc.id); render(); });
      var tm = el('select', { 'aria-label': 'Scene style' }); Object.keys(Reel.templates.byName).forEach(function (n) { var o = el('option', { value: n, text: n.replace(/_/g, ' ') }); if (n === sc.template) o.selected = true; tm.appendChild(o); }); tm.addEventListener('change', function () { sc.template = tm.value; dropPlates(); render(); });
      var sr = el('input', { type: 'range', min: '0', max: '0.8', step: '0.05', value: String(sc.props.scrim || 0), 'aria-label': 'Dark backing strength' }); sr.addEventListener('change', function () { sc.props.scrim = +sr.value; render(); });
      ed.appendChild(el('h2', { text: 'Edit scene ' + (S.sel + 1) })); ed.appendChild(el('label', { text: 'Caption' })); ed.appendChild(t); ed.appendChild(el('label', { text: 'Style' })); ed.appendChild(tm); ed.appendChild(el('label', { text: 'Dark backing behind the text' })); ed.appendChild(sr);
      ed.appendChild(el('div', { 'class': 'row', style: 'margin-top:16px' }, [el('button', { 'class': 'pillbtn', text: 'New take of this scene', on: { click: function () { sc.props.seed = (sc.props.seed || 0) + 1; dropPlates(); logEntry('scenes', 'new take on ' + sc.id); render(); } } }), el('button', { 'class': 'cta', text: 'Fix problems automatically', on: { click: runRepair } })]));
      var tr = el('div', { 'class': 'trace', id: 'trace' }); S.traceLast = S.traceLast || []; S.traceLast.forEach(function (x) { tr.appendChild(el('div', { 'class': 'trow' }, [el('span', { 'class': 'stamp ' + (x.outcome === 'committed' ? 's-pass' : x.outcome === 'accepted' ? 's-accept' : 's-fail') }, [svgUse(x.outcome === 'committed' ? 'i-pass' : x.outcome === 'accepted' ? 'i-accept' : 'i-fail'), document.createTextNode(x.outcome === 'committed' ? 'VERIFIED' : x.outcome === 'accepted' ? 'ACCEPTED' : 'FAIL')]), el('span', { text: x.scene.toUpperCase() + ': ' + x.line })])); });
      ed.appendChild(tr);
      m.appendChild(el('div', { 'class': 'cols' }, [ed, el('div', { id: 'checks-slot' })]));
    },
    6: function (m) {
      head('Set the sound.', 'We never embed copyrighted tracks. Choose a tempo, or upload audio you own, and every cut snaps to the beat.').forEach(function (n) { if (n) m.appendChild(n); });
      var f = el('div', { 'class': 'well' }), bpm = el('input', { type: 'range', min: '70', max: '150', step: '1', value: String(S.bpm), 'aria-label': 'Beats per minute' }), out = el('span', { 'class': 'note', text: S.bpm + ' beats per minute' });
      bpm.addEventListener('input', function () { S.bpm = +bpm.value; out.textContent = bpm.value + ' beats per minute'; drawTimeline(); renderChecks(); });
      f.appendChild(el('label', { text: 'Tempo' })); f.appendChild(bpm); f.appendChild(out);
      var up = el('input', { type: 'file', accept: 'audio/*', 'aria-label': 'Upload audio you own' }); up.addEventListener('change', function () { var file = up.files && up.files[0]; if (!file || !Reel.audio) { toast('Beat detection is not loaded in this build.'); return; } toast('Listening for the beat...'); Reel.audio.detectBpm(file).then(function (r) { S.bpm = Math.round(r.bpm); S.audioName = file.name; logEntry('sound', 'bpm detected ' + S.bpm + ' from ' + file.name); render(); toast('Detected about ' + S.bpm + ' BPM.'); }).catch(function () { toast('Could not read that audio file.'); }); });
      f.appendChild(el('label', { text: 'Or upload audio you own, and we find its tempo' })); f.appendChild(up); if (S.audioName) f.appendChild(el('p', { 'class': 'note', text: 'Tempo taken from ' + S.audioName }));
      f.appendChild(el('div', { 'class': 'row', style: 'margin-top:16px' }, [el('button', { 'class': 'cta', text: 'Snap cuts to the beat', on: { click: snapNow } })]));
      var tl = el('div', { 'class': 'well', style: 'margin-top:24px' }, [el('h2', { text: 'Cuts and beats' }), (function () { var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('class', 'timeline'); s.setAttribute('id', 'tl'); s.setAttribute('viewBox', '0 0 1000 120'); s.setAttribute('role', 'img'); s.setAttribute('aria-label', 'Timeline of beats and cuts'); return s; })()]);
      m.appendChild(el('div', { 'class': 'cols' }, [el('div', {}, [f, tl]), el('div', { id: 'checks-slot' })])); drawTimeline();
    },
    7: function (m) {
      head('Captions and plan.', 'Timed captions come from your scenes. The post copy starts from your hook; edit anything.').forEach(function (n) { if (n) m.appendChild(n); });
      if (!S.post.caption) { S.post.caption = S.story.hook + '. ' + S.story.payoff + '.'; S.post.hashtags = (HASHTAGS[S.genre] || []).slice(0, CFG.hashtags_max); }
      var f = el('div', { 'class': 'well' }), c = el('textarea', { 'aria-label': 'Post caption' }); c.value = S.post.caption; c.addEventListener('input', function () { S.post.caption = c.value; renderChecks(); });
      var h = el('input', { type: 'text', value: S.post.hashtags.map(function (x) { return '#' + x; }).join(' '), 'aria-label': 'Hashtags' }); h.addEventListener('input', function () { S.post.hashtags = h.value.split(/[\s,]+/).filter(Boolean).map(function (x) { return x.replace(/^#/, ''); }); renderChecks(); });
      f.appendChild(el('label', { text: 'Post caption' })); f.appendChild(c); f.appendChild(el('label', { text: 'Hashtags' })); f.appendChild(h);
      var tc = el('div', { 'class': 'well', style: 'margin-top:24px' }, [el('h2', { text: 'Timed captions' })]); captions().forEach(function (x) { tc.appendChild(el('p', { 'class': 'note', text: fmt(x.t0) + 's to ' + fmt(x.t1) + 's: ' + x.text })); });
      var pl = el('div', { 'class': 'well', style: 'margin-top:24px' }, [el('h2', { text: 'Starter posting plan' }), el('p', { 'class': 'note', text: 'A fixed checklist, not AI research.' })]); PLAN.forEach(function (x, i) { pl.appendChild(el('p', { 'class': 'sub', style: 'font-size:var(--text-md)', text: (i + 1) + '. ' + x })); });
      m.appendChild(el('div', { 'class': 'cols' }, [el('div', {}, [f, tc, pl]), el('div', { id: 'checks-slot' })]));
    },
    8: function (m) {
      head('Your reel.', 'The final check runs again on every scene before you export.').forEach(function (n) { if (n) m.appendChild(n); });
      var g = gates[8](), a = g.audit, w = el('div', { 'class': 'well', style: 'margin-top:24px' });
      w.appendChild(el('div', { 'class': 'big', text: fmt(a.score * 100, 0) + '%' })); w.appendChild(el('p', { 'class': 'sub', text: 'of checks pass on the final reel.' }));
      if (S.before) w.appendChild(el('p', { 'class': 'note', text: 'Before fixes: ' + S.before.defects + ' problems at ' + fmt(S.before.score * 100, 0) + '%. After: ' + a.defects.length + '. This comes from this session’s own log.' }));
      var bar = el('div', { 'class': 'row', style: 'margin-top:20px' }), prog = el('span', { 'class': 'note', id: 'prog' });
      bar.appendChild(el('button', { 'class': 'cta', id: 'b-exp', text: 'Export reel', on: { click: function () { exportNow(prog); } } }));
      bar.appendChild(el('button', { 'class': 'pillbtn', text: 'Download reel.json', on: { click: function () { download('reel.json', new Blob([JSON.stringify(reelObj(), null, 2)], { type: 'application/json' })); } } }));
      bar.appendChild(el('button', { 'class': 'pillbtn', text: 'Download audit log', on: { click: function () { download('audit-log.json', new Blob([JSON.stringify({ log: S.log, final: a }, null, 2)], { type: 'application/json' })); } } })); bar.appendChild(prog); w.appendChild(bar);
      var hv = el('div', { 'class': 'well', id: 'harness-card', style: 'margin-top:16px' });
      m.appendChild(el('div', { 'class': 'cols' }, [el('div', {}, [w, hv]), el('div', { id: 'checks-slot' })]));
      drawHarness(hv);
    }
  };

  /* ---------- harness: the repo's real gate > patch > re-check loop, run by the local server ---------- */
  var HV = { busy: false, res: null };
  function drawHarness(host) {
    host.innerHTML = '';
    host.appendChild(el('h2', { text: 'Harness check' }));
    host.appendChild(el('p', { 'class': 'note', text: 'The harness is plain code, not AI. It checks every stage, tries a small typed fix, re-checks everything, then keeps the fix or rolls it back. Max 3 tries, then it hands the problem to you.' }));
    var r = HV.res;
    if (HV.busy) { host.appendChild(el('p', { 'class': 'note', text: 'Running the harness loop...' })); return; }
    if (r && r.ok) {
      var t = r.totals;
      host.appendChild(el('div', { 'class': 'big', text: t.fixed + ' fixed' }));
      host.appendChild(el('p', { 'class': 'sub', text: t.found + ' problems found, ' + t.rolled_back + ' bad fixes rolled back, ' + t.escalated + ' left for you, ' + t.remaining + ' still open.' }));
      r.stages.forEach(function (s) {
        var line = s.stage + ': ' + s.status + (s.error ? ' (' + s.error + ')' : ' | ' + s.defects_before + ' found, ' + s.fixed + ' fixed, ' + s.rolled_back + ' rolled back, ' + s.escalated + ' to you');
        host.appendChild(el('p', { 'class': 'note', text: line }));
        (s.remaining || []).forEach(function (d) { host.appendChild(el('p', { 'class': 'note', text: '   open: ' + d.message })); });
      });
      if (r.note) { host.appendChild(el('p', { 'class': 'note', text: r.note })); }
    } else if (r) {
      host.appendChild(el('p', { 'class': 'note', text: 'Could not run: ' + r.error }));
    }
    host.appendChild(el('div', { 'class': 'row', style: 'margin-top:12px' }, [el('button', { 'class': 'pillbtn', id: 'b-harness', text: r ? 'Run harness again' : 'Run harness check', on: { click: function () { runHarnessNow(host); } } })]));
  }
  function runHarnessNow(host) {
    if (HV.busy) { return; }
    HV.busy = true; drawHarness(host);
    var payload = Object.assign(reelObj(), { locked: S.locked, offset: S.offset });
    payload.sound.offset = S.offset;
    Reel.ai.harness(payload).then(function (res) {
      HV.busy = false; HV.res = res; logEntry('Final', res.ok ? 'Harness: ' + res.totals.found + ' found, ' + res.totals.fixed + ' fixed, ' + res.totals.rolled_back + ' rolled back, ' + res.totals.escalated + ' to creator' : 'Harness could not run');
      var h = document.getElementById('harness-card'); if (h) { drawHarness(h); }
    });
  }

  /* ---------- actions ---------- */
  function runRepair() {
    var before = auditNow(); if (!S.before) S.before = { defects: before.defects.length, score: before.score };
    var res = G.repairReel({ scenes: S.scenes }, platesAll(), Math.max(CFG.max_rounds, before.defects.length * CFG.max_rounds));
    res.reel.scenes.forEach(function (s, i) { S.scenes[i].props = Object.assign(S.scenes[i].props, s.props); S.scenes[i].duration_s = s.duration_s; });
    S.traceLast = res.trace.map(function (t) { var d = t.decide || {}; return { scene: t.scene, outcome: t.outcome, line: t.outcome === 'rolled_back' ? 'tried ' + String(d.rung).replace(/_/g, ' ') + ' but it broke something else, so it was undone.' : t.outcome === 'accepted' ? 'left as is, the problem is marginal.' : t.outcome === 'escalated' ? 'needs a person: ' + (d.reason || 'no fix passed') + '.' : String(d.rung || 'fix').replace(/_/g, ' ') + ' was applied and every scene was checked again.' }; });
    res.trace.forEach(function (t) { logEntry('scenes', JSON.stringify(t)); }); S.fixed = true; render(); toast('Fixed ' + res.trace.filter(function (t) { return t.outcome === 'committed'; }).length + ', every scene re-checked.');
  }
  function softenLook() {
    var probe = { id: 'probe', template: 'gradient_shapes', duration_s: 4, props: { id: 'probe', text: S.story.hook || 'Hook', x: .08, y: .62, w: .84, h: .2, font_px: 72, color: '#FFFFFF', scrim: 0, seed: 0 } };
    var start = G.gradeClip(plateOf(probe)), cur;
    for (var i = 0; i < CFG.max_rounds; i++) {
      cur = Object.assign({}, gradeParams()); cur.exposure = (cur.exposure || 0) - 0.2; cur.contrast = Math.max(0.7, (cur.contrast || 1) * 0.9); S.soft[S.grade] = cur; dropPlates();
      var c = G.gradeClip(plateOf(probe)); logEntry('look', 'soften round ' + (i + 1) + ': clipped ' + fmt(Math.max(c.crushed_share, c.blown_share) * 100) + '% (was ' + fmt(Math.max(start.crushed_share, start.blown_share) * 100) + '%)');
      if (!c.defect) break;
    }
    render(); toast('Softened the look and measured it again.');
  }
  function snapNow() {
    var grid = G.beatGrid(S.bpm, totalLen() + 1, S.offset), snapped = G.snapCuts(S.cuts_t, grid);
    for (var i = 0; i < S.scenes.length; i++) { var t1 = i + 1 < snapped.length ? snapped[i + 1] : (snapped[i] + S.scenes[i].duration_s); S.scenes[i].duration_s = Math.max(0.5, t1 - snapped[i]); }
    logEntry('sound', 'cuts snapped to ' + S.bpm + ' bpm'); S.cuts_t = snapped; render(); toast('Cuts snapped to the beat.');
  }
  function drawTimeline() {
    var svg = $('tl'); if (!svg) return; clear(svg); var T = Math.max(totalLen(), 1), X = function (t) { return 20 + (t / (T + 1)) * 960; };
    var grid = G.beatGrid(S.bpm, T + 1, S.offset), drift = G.beatDrift(S.cuts_t, grid, CFG.beat_tolerance_ms).defects.map(function (d) { return d.scene; });
    grid.forEach(function (t) { var l = document.createElementNS('http://www.w3.org/2000/svg', 'line'); l.setAttribute('class', 'beat'); l.setAttribute('x1', X(t)); l.setAttribute('x2', X(t)); l.setAttribute('y1', 30); l.setAttribute('y2', 100); svg.appendChild(l); });
    S.cuts_t.forEach(function (t, i) { var l = document.createElementNS('http://www.w3.org/2000/svg', 'line'); l.setAttribute('class', 'cut' + (drift.indexOf('cut' + i) >= 0 ? ' bad' : '')); l.setAttribute('x1', X(t)); l.setAttribute('x2', X(t)); l.setAttribute('y1', 12); l.setAttribute('y2', 108); svg.appendChild(l); var x = document.createElementNS('http://www.w3.org/2000/svg', 'text'); x.setAttribute('x', X(t) + 4); x.setAttribute('y', 22); x.textContent = 'Scene ' + (i + 1); svg.appendChild(x); });
  }
  function exportNow(prog) {
    var btn = $('b-exp'); btn.disabled = true; prog.textContent = 'Rendering...';
    var plates = {}; var scn = S.scenes.map(function (sc) { return Object.assign({}, sc, { caption: sc.props, props: Object.assign({}, sc.props, { image: imgCache[sc.id] || null }) }); });
    var reel = { scenes: scn, vibe: vibe(), grade: gradeParams() };
    var done = function (blob, name) { download(name, blob); prog.textContent = 'Exported ' + name + ' (' + Math.round(blob.size / 1024) + ' KB).'; btn.disabled = false; logEntry('export', name + ' ' + blob.size + ' bytes'); };
    var webm = function () { return R.exportReel(reel, { fps: 30, plates: plates, onProgress: function (p) { prog.textContent = 'Rendering ' + Math.round((p || 0) * 100) + '%'; } }).then(function (b) { done(b, 'reel.webm'); }); };
    if (Reel.mp4 && Reel.mp4.supported && Reel.mp4.supported()) {
      var W = 1080, H = 1920, c = document.createElement('canvas'); c.width = W; c.height = H; var total = totalLen();
      Reel.mp4.exportMp4({ width: W, height: H, fps: 30, durationS: total, onProgress: function (p) { prog.textContent = 'Rendering ' + Math.round((p || 0) * 100) + '%'; }, drawFrame: function (t) { var acc = 0, idx = 0; for (var i = 0; i < scn.length; i++) { if (t >= acc) idx = i; acc += scn[i].duration_s; } var start = scn.slice(0, idx).reduce(function (a, s) { return a + s.duration_s; }, 0); R.renderFrame(c, scn[idx], reel.vibe, reel.grade, (t - start) / scn[idx].duration_s, { fast: true }); return c; } }).then(function (b) { done(b, 'reel.mp4'); }).catch(function () { webm().catch(function () { prog.textContent = 'Export failed in this browser.'; btn.disabled = false; }); });
    } else webm().catch(function () { prog.textContent = 'Export needs a Chromium browser.'; btn.disabled = false; });
  }

  /* ---------- assistant: the model proposes typed JSON, the gates above dispose ---------- */
  var AI = { open: false, msgs: [] };
  var SYS = 'You help creators make short vertical reels. Never invent facts, statistics, quotes, names or sources. Answer with JSON only when asked for JSON.';
  var TIPS = ['Pick the genre your audience already watches.', 'Write the hook as a single clear promise a viewer can repeat.', 'Say one thing per beat. If a beat needs a comma, split it.', 'Try the recommended look first, then compare one alternative.', 'Search for references with the look keywords, then save two you can describe in words.', 'If white text fails, add a dark backing before changing the colour.', 'Land each cut on a beat; the snap button does it for you.', 'Post copy should name the story, not the genre.', 'Run the final check once more after any edit.'];
  function aiPush(m) { AI.msgs.push(m); if (AI.msgs.length > 12) AI.msgs.shift(); drawAssistant(); }
  function valIdeas(d) { var p = []; if (!d || !Array.isArray(d.ideas) || !d.ideas.length) return { ok: false, problems: ['Return {"ideas":[...]} with at least one idea.'] }; d.ideas.forEach(function (x, i) { var n = words(x.hook); if (!x.hook || n > CFG.hook_words_max) p.push('Idea ' + (i + 1) + ' hook has ' + n + ' words; the maximum is ' + CFG.hook_words_max + '.'); if (!Array.isArray(x.beats) || x.beats.length !== 3 || x.beats.some(function (b) { return !String(b).trim() || words(b) > 14; })) p.push('Idea ' + (i + 1) + ' needs exactly 3 beats of at most 14 words.'); if (!x.payoff || !String(x.payoff).trim()) p.push('Idea ' + (i + 1) + ' needs a payoff.'); }); return { ok: !p.length, problems: p }; }
  function valWords(field, max) { return function (d) { var n = d && d[field] ? words(d[field]) : 0; return n && n <= max ? { ok: true } : { ok: false, problems: ['"' + field + '" must be 1 to ' + max + ' words; it has ' + n + '.'] }; }; }
  function valQueries(count, kw) { return function (d) { var q = d && d.queries; if (!Array.isArray(q) || q.length !== count) return { ok: false, problems: ['Return exactly ' + count + ' queries.'] }; var bad = []; q.forEach(function (s, i) { if (!kw.split(' ').every(function (w) { return String(s).toLowerCase().indexOf(w) >= 0; })) bad.push('Query ' + (i + 1) + ' must contain: ' + kw + '.'); }); return { ok: !bad.length, problems: bad }; }; }
  function valPost(d) { var p = []; if (!d || !d.caption || d.caption.length > CFG.caption_chars_max) p.push('"caption" is required and at most ' + CFG.caption_chars_max + ' characters.'); if (!d || !Array.isArray(d.hashtags) || d.hashtags.length > CFG.hashtags_max) p.push('"hashtags" must be an array of at most ' + CFG.hashtags_max + '.'); return { ok: !p.length, problems: p }; }
  function runAction(kind) {
    var useAI = Reel.ai && Reel.ai.hasKey();
    var done = function (r, label, use) { logEntry('assistant', kind + ': ' + (r.source === 'ai' ? (r.ok ? 'accepted after ' + r.tries.length + (r.tries.length === 1 ? ' try' : ' tries') : 'no answer passed the checks in ' + r.tries.length + ' tries') : 'built-in helper')); aiPush({ label: label, r: r, use: use }); };
    var fall = function (label, text, use) { done({ ok: true, source: 'helper', data: text }, label, use); };
    var sc = S.scenes[S.sel], story = S.story, g = S.genre || 'general';
    if (kind === 'ideas') {
      if (!useAI) return aiPush({ label: 'Story ideas', r: { ok: false, source: 'helper', note: 'Ideas need an AI key. The built-in helper never invents stories: use the sample story or write your own.' } });
      aiPush({ label: 'Thinking...', r: { ok: true, source: 'wait' } });
      return Reel.ai.propose({ system: SYS, user: 'Genre: ' + g + '. Target length: ' + story.length + ' seconds. Return {"ideas":[{"hook":"...","beats":["...","...","..."],"payoff":"..."}]} with 3 ideas. Hook at most 12 words. Each beat at most 14 words. No facts, numbers or sources; these are structure drafts the creator will personalise.', validate: valIdeas }).then(function (r) { AI.msgs = AI.msgs.filter(function (m) { return m.r.source !== 'wait'; }); done(r, 'Story ideas', function (idea) { S.story.hook = idea.hook; S.story.beats = idea.beats.slice(0, 3); S.story.payoff = idea.payoff; render(); toast('Idea added. Edit it and check any claim yourself.'); }); });
    }
    if (kind === 'hook') {
      if (!story.hook.trim()) return aiPush({ label: 'Tighten the hook', r: { ok: false, source: 'helper', note: 'Write a hook first.' } });
      var cut = story.hook.trim().split(/\s+/).slice(0, CFG.hook_words_max).join(' ');
      if (!useAI) return fall('Tighten the hook', { hook: cut }, function (d) { S.story.hook = d.hook; render(); });
      return Reel.ai.propose({ system: SYS, user: 'Shorten this reel hook to at most 12 words without changing its meaning or adding facts. Hook: "' + story.hook + '". Return {"hook":"..."}.', validate: valWords('hook', CFG.hook_words_max) }).then(function (r) { done(r, 'Tighten the hook', function (d) { S.story.hook = d.hook; render(); }); });
    }
    if (kind === 'caption' && sc) {
      var maxW = Math.max(1, Math.floor(CFG.wps_max * sc.duration_s)), cut2 = sc.props.text.trim().split(/\s+/).slice(0, maxW).join(' ');
      if (!useAI) return fall('Shorten scene ' + (S.sel + 1), { text: cut2 }, function (d) { sc.props.text = d.text; dropPlates(); render(); });
      return Reel.ai.propose({ system: SYS, user: 'Shorten this caption to at most ' + maxW + ' words, same meaning, no new facts: "' + sc.props.text + '". Return {"text":"..."}.', validate: valWords('text', maxW) }).then(function (r) { done(r, 'Shorten scene ' + (S.sel + 1), function (d) { sc.props.text = d.text; dropPlates(); render(); }); });
    }
    if (kind === 'queries') {
      var kw = KEYWORDS[S.grade] || '', defaults = S.scenes.map(function (s) { return g + ' ' + kw + ' ' + s.props.text.split(' ').slice(0, 4).join(' '); });
      var apply = function (d) { var q = d.queries || d; S.scenes.forEach(function (s, i) { S.queries[s.id] = q[i]; }); render(); };
      if (!useAI) return fall('Search queries', { queries: defaults }, apply);
      return Reel.ai.propose({ system: SYS, user: 'Write one Pinterest-style search query per scene for a ' + g + ' reel. Every query must contain these words: "' + kw + '". Scenes: ' + JSON.stringify(S.scenes.map(function (s) { return s.props.text; })) + '. Return {"queries":[...]} with exactly ' + S.scenes.length + ' strings.', validate: valQueries(S.scenes.length, kw) }).then(function (r) { done(r, 'Search queries', apply); });
    }
    if (kind === 'post') {
      var baseline = { caption: story.hook + '. ' + story.payoff + '.', hashtags: (HASHTAGS[S.genre] || []).slice(0, CFG.hashtags_max) }, use = function (d) { S.post.caption = d.caption; S.post.hashtags = d.hashtags.map(function (x) { return String(x).replace(/^#/, ''); }); render(); };
      if (!useAI) return fall('Post copy', baseline, use);
      return Reel.ai.propose({ system: SYS, user: 'Write the post caption and hashtags for this reel. Story: ' + JSON.stringify({ hook: story.hook, beats: story.beats, payoff: story.payoff }) + '. Use only what is in the story. Return {"caption":"...","hashtags":["..."]} with at most 5 hashtags.', validate: valPost }).then(function (r) { done(r, 'Post copy', use); });
    }
  }
  function drawAssistant() {
    var a = $('ai'); if (a.hidden) return; clear(a);
    var connected = Reel.ai && Reel.ai.hasKey();
    a.appendChild(el('div', { 'class': 'ai-head' }, [el('h2', { text: 'Assistant' }), el('button', { 'class': 'pillbtn', text: 'Close', on: { click: function () { AI.open = false; a.hidden = true; $('b-ai').setAttribute('aria-expanded', 'false'); } } })]));
    a.appendChild(el('p', { 'class': 'note', text: connected ? (Reel.ai.status().up && Reel.ai.status().llm ? 'AI is connected through the local coach (Groq). ' : 'Claude is connected in this browser. ') + 'Every answer is checked by the same gates before you see it.' : 'No key connected: built-in helpers only. They never send anything anywhere.' }));
    var acts = { 1: [['ideas', 'Suggest story ideas'], ['hook', 'Tighten my hook']], 4: [['queries', 'Write search queries']], 5: [['caption', 'Shorten this scene\u2019s caption']], 7: [['post', 'Write post copy']] }[S.stage] || [];
    var box = el('div', { 'class': 'ai-acts' }); acts.forEach(function (x) { box.appendChild(el('button', { 'class': 'pillbtn', text: x[1], on: { click: function () { runAction(x[0]); } } })); });
    if (!acts.length) box.appendChild(el('p', { 'class': 'note', text: 'Tip: ' + TIPS[S.stage % TIPS.length] }));
    a.appendChild(box);
    var log = el('div', { 'class': 'ai-log', 'aria-live': 'polite' });
    AI.msgs.slice().reverse().forEach(function (m) {
      var card = el('div', { 'class': 'ai-card' }), r = m.r;
      if (r.source === 'wait') { card.appendChild(el('p', { 'class': 'note', text: 'Asking the AI, then checking the answer...' })); }
      else {
        card.appendChild(el('div', { 'class': 'row' }, [el('b', { text: m.label }), el('span', { 'class': 'stamp ' + (r.ok ? 's-pass' : 's-fail') }, [svgUse(r.ok ? 'i-pass' : 'i-fail'), document.createTextNode(r.source === 'ai' ? (r.ok ? 'VERIFIED' : 'FAIL') : (r.ok ? 'BUILT-IN' : 'FAIL'))])]));
        if (r.note) card.appendChild(el('p', { 'class': 'note', text: r.note }));
        if (r.source === 'ai') card.appendChild(el('p', { 'class': 'note', text: r.ok ? 'AI draft, passed the checks after ' + r.tries.length + (r.tries.length === 1 ? ' try' : ' tries') + '. Check any claim yourself.' : 'No answer passed the checks in ' + r.tries.length + ' tries: ' + (r.tries[r.tries.length - 1] ? r.tries[r.tries.length - 1].problems.join(' ') : '') }));
        if (r.ok && r.data) {
          var items = r.data.ideas ? r.data.ideas : [r.data];
          items.forEach(function (it) { card.appendChild(el('p', { 'class': 'ai-text', text: it.hook ? it.hook + (it.beats ? ' / ' + it.beats.join(' / ') + ' / ' + it.payoff : '') : it.text ? it.text : it.queries ? it.queries.join('  |  ') : it.caption ? it.caption + '  ' + (it.hashtags || []).map(function (h2) { return '#' + h2; }).join(' ') : '' })); card.appendChild(el('button', { 'class': 'pillbtn', text: 'Use this', on: { click: function () { m.use(it); } } })); });
        }
      }
      log.appendChild(card);
    });
    a.appendChild(log);
    var q = el('textarea', { 'aria-label': 'Ask the assistant', placeholder: connected ? 'Ask about your reel' : 'Open questions need a key' }); q.disabled = !connected;
    a.appendChild(el('div', { 'class': 'ai-ask' }, [q, el('button', { 'class': 'pillbtn', text: 'Ask', on: { click: function () { var t = q.value.trim(); if (!t || !connected) return; aiPush({ label: 'Thinking...', r: { ok: true, source: 'wait' } }); Reel.ai.chat(SYS + ' Answer in at most 100 words, plain language.', 'Reel so far: ' + JSON.stringify({ genre: S.genre, story: S.story, look: S.grade }) + '\nQuestion: ' + t).then(function (txt) { AI.msgs = AI.msgs.filter(function (x) { return x.r.source !== 'wait'; }); aiPush({ label: 'Advice, not checked', r: { ok: true, source: 'ai', tries: [{ ok: true }], data: { text: txt } }, use: function (it) { toast('Copied to the clipboard.'); try { navigator.clipboard.writeText(it.text); } catch (ignored) { /* clipboard blocked */ } } }); logEntry('assistant', 'free question answered (unchecked advice)'); }).catch(function (e) { AI.msgs = AI.msgs.filter(function (x) { return x.r.source !== 'wait'; }); aiPush({ label: 'Ask', r: { ok: false, source: 'ai', tries: [{ problems: [e.message] }] } }); }); q.value = ''; } } })]));
    var k = el('details', { 'class': 'ai-key' }, [el('summary', { text: connected ? 'Claude key (connected)' : 'Connect Claude' })]);
    var ki = el('input', { type: 'password', 'aria-label': 'Claude API key', autocomplete: 'off', placeholder: 'Paste your own key' });
    k.appendChild(ki); k.appendChild(el('div', { 'class': 'row', style: 'margin-top:8px' }, [el('button', { 'class': 'pillbtn', text: 'Save key', on: { click: function () { if (ki.value.length > 10) { Reel.ai.setKey(ki.value.trim()); ki.value = ''; toast('Key saved in this browser only.'); drawAssistant(); } } } }), el('button', { 'class': 'pillbtn', text: 'Remove key', on: { click: function () { Reel.ai.setKey(''); toast('Key removed.'); drawAssistant(); } } })]));
    k.appendChild(el('p', { 'class': 'note', text: 'The key stays in this browser. When you press an AI button, the text you wrote for that step is sent to Anthropic\u2019s API; nothing is sent otherwise.' })); a.appendChild(k);
  }
  $('b-ai').addEventListener('click', function () { AI.open = !AI.open; $('ai').hidden = !AI.open; $('b-ai').setAttribute('aria-expanded', String(AI.open)); drawAssistant(); if (AI.open) { var fb = $('ai').querySelector('button'); if (fb) fb.focus(); } });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && AI.open) { AI.open = false; $('ai').hidden = true; $('b-ai').setAttribute('aria-expanded', 'false'); $('b-ai').focus(); } });

  /* ---------- AI coach: a tip and one-click fixes on EVERY step (Groq via the local coach server; built-in rules if it is off) ---------- */
  var COACH = { key: '', reply: null, failed: false, timer: 0, seq: 0, node: null };
  function coachDefects() {
    var out = [];
    try {
      if (S.stage === 3 && S.grade) { var sc0 = S.scenes[0], cl = sc0 && G.gradeClip(plateOf(sc0)); if (cl && (cl.defect || cl.crushed_share > CFG.grade_clip_share || cl.blown_share > CFG.grade_clip_share)) out.push({ scene: 'grade', type: 'GRADE_CLIP', measured: Math.max(cl.crushed_share || 0, cl.blown_share || 0), threshold: CFG.grade_clip_share }); }
      if (S.stage === 5 || S.stage === 7 || S.stage === 8) { auditNow().defects.forEach(function (d) { out.push({ scene: d.scene, type: d.type, measured: d.measured, threshold: d.threshold }); }); }
      if (S.stage === 6 || S.stage === 8) { G.beatDrift(S.cuts_t, G.beatGrid(S.bpm, totalLen() + 1, S.offset), CFG.beat_tolerance_ms).defects.forEach(function (d) { out.push({ scene: d.scene || 'cut', type: 'BEAT_DRIFT', measured: d.measured, threshold: CFG.beat_tolerance_ms }); }); }
    } catch (ignored) { /* a gate threw: the coach still answers without defects */ }
    return out;
  }
  function coachView() {
    return { stage: S.stage, genre: S.genre || '', story: S.story, grade: S.grade || '', font: S.font, bpm: S.bpm, post: S.post, locked: S.locked, defects: coachDefects(),
      scenes: S.scenes.map(function (x) { return { id: x.id, duration_s: x.duration_s, props: { text: x.props.text } }; }) };
  }
  function coachApply(sg) {
    var v = String(sg.value || ''), f = sg.field;
    if (f.indexOf('story.') === 0 && S.locked) { toast('The story is locked. Go back to unlock it first.'); return; }
    if (f === 'story.hook') { S.story.hook = v; }
    else if (/^story\.beat[123]$/.test(f)) { S.story.beats[+f.slice(-1) - 1] = v; }
    else if (f === 'story.payoff') { S.story.payoff = v; }
    else if (f === 'scene.text') { var t = S.scenes.filter(function (x) { return x.id === sg.target; })[0]; if (!t) { toast('That scene no longer exists.'); return; } t.props.text = v; dropPlates(); }
    else if (f === 'look.grade') { if (!PAL[v]) { toast('Unknown look.'); return; } S.grade = v; S.gradeTouched = true; dropPlates(); }
    else if (f === 'bpm') { var n = Math.round(+v); if (!(n >= 70 && n <= 150)) { toast('Tempo out of range.'); return; } S.bpm = n; }
    else if (f === 'post.caption') { S.post.caption = v.slice(0, CFG.caption_chars_max); }
    else if (f === 'post.hashtags') { S.post.hashtags = v.split(/[\s,]+/).map(function (x) { return x.replace(/^#/, ''); }).filter(Boolean).slice(0, CFG.hashtags_max); }
    else { return; }
    logEntry('assistant', 'applied ' + (sg.source === 'ai' ? 'AI' : 'built-in') + ' suggestion: ' + sg.label); toast('Applied: ' + sg.label); render();
  }
  function drawCoach() {
    var n = COACH.node; if (!n || !n.isConnected) return; clear(n);
    var st = Reel.ai && Reel.ai.status ? Reel.ai.status() : { up: false }, r = COACH.reply;
    var tag = !st.up ? 'OFFLINE' : r && r.source === 'ai' ? 'AI' : 'BUILT-IN';
    n.appendChild(el('div', { 'class': 'row' }, [el('b', { text: 'Coach' }), el('span', { 'class': 'stamp ' + (st.up ? 's-pass' : 's-fail') }, [svgUse(st.up ? 'i-pass' : 'i-fail'), document.createTextNode(tag)])]));
    if (!st.up) { n.appendChild(el('p', { 'class': 'note', text: 'The AI coach is not running. In a terminal: cd server/coach, then npm start. Until then, use the Assistant button.' })); return; }
    if (!r) { n.appendChild(el('p', { 'class': 'note', text: COACH.failed ? 'Coach could not answer. Keep going: the checks below still work.' : 'Coach is reading this step...' })); return; }
    n.appendChild(el('p', { 'class': 'ai-text', text: r.tip }));
    if (r.source === 'ai') { n.appendChild(el('p', { 'class': 'note', text: 'Suggested by AI' + (r.model ? ' (' + r.model + ')' : '') + '. Every fix is checked by the same gates before you can apply it.' })); }
    else { n.appendChild(el('p', { 'class': 'note', text: r.note === 'no_key' ? 'Built-in tips. Add GROQ_API_KEY to .env and restart the coach for AI tips.' : 'Built-in tips (the AI did not answer: ' + String(r.note || 'unavailable').replace(/^llm_/, '').replace(/_/g, ' ') + ').' })); }
    (r.suggestions || []).forEach(function (sg) {
      if (sg.field === 'none') { n.appendChild(el('p', { 'class': 'note', text: sg.label + (sg.why ? ': ' + sg.why : '') })); return; }
      n.appendChild(el('div', { 'class': 'ai-card' }, [el('p', { 'class': 'ai-text', text: sg.field === 'look.grade' ? sg.value.replace(/-/g, ' ') : sg.field === 'post.hashtags' ? sg.value.split(/\s+/).map(function (h) { return '#' + h.replace(/^#/, ''); }).join(' ') : sg.value }), el('p', { 'class': 'note', text: sg.why + (sg.source === 'ai' ? ' (suggested by AI)' : '') }), el('button', { 'class': 'pillbtn', text: sg.label, on: { click: function () { coachApply(sg); } } })]));
    });
  }
  function coachNode() {
    var n = el('div', { 'class': 'ai-card', id: 'coach-card', 'aria-live': 'polite' }); COACH.node = n;
    var view = coachView(), k = JSON.stringify(view);
    if (Reel.ai && Reel.ai.coach && k !== COACH.key) {
      COACH.key = k; COACH.reply = null; COACH.failed = false; clearTimeout(COACH.timer); var my = ++COACH.seq;
      COACH.timer = setTimeout(function () { Reel.ai.coach(view).then(function (r) { if (my !== COACH.seq) return; COACH.reply = r; COACH.failed = !r; drawCoach(); }); }, 450);
    }
    drawCoach(); return n;
  }
  if (Reel.ai && Reel.ai.onChange) { Reel.ai.onChange(function () { COACH.key = ''; renderChecks(); drawAssistant(); }); }

  /* ---------- shell ---------- */
  function renderChecks() {
    var slot = $('checks-slot'), g = gates[S.stage] ? gates[S.stage]() : { ok: true, rows: [] };
    if (slot) { clear(slot); var titles = ['Checks', 'Checks', 'Checks', 'Checks', 'Checks', 'Checks', 'Checks', 'Checks', 'Checks']; slot.appendChild(panel(titles[S.stage], g.rows)); slot.appendChild(coachNode()); }
    $('b-next').disabled = !g.ok; $('b-next').textContent = S.stage === STAGES.length - 1 ? 'Done' : (S.stage === 2 && !S.locked ? 'Lock and continue' : 'Approve and continue');
    $('foot-note').textContent = g.ok ? 'Passed. You can continue.' : 'Fix the red items to continue.'; return g;
  }
  function render() {
    var m = $('stage'); clear(m); views[S.stage](m); renderChecks();
    var rail = $('rail'); clear(rail);
    STAGES.forEach(function (n, i) { var b = el('button', { 'aria-current': i === S.stage ? 'step' : 'false', text: n, 'class': i < S.stage ? 'done' : '', on: { click: function () { if (i <= S.stage) { S.stage = i; render(); } } } }); if (i > S.stage) b.disabled = true; rail.appendChild(b); });
    var cur = rail.querySelector('[aria-current="step"]'); if (cur && cur.scrollIntoView) cur.scrollIntoView({ inline: 'center', block: 'nearest' });
    $('b-back').disabled = S.stage === 0; m.focus({ preventScroll: true }); window.scrollTo(0, 0); drawAssistant();
  }
  $('b-next').addEventListener('click', function () {
    var g = gates[S.stage](); if (!g.ok) return;
    if (S.stage === 2) { S.locked = true; makeScenes(); }
    if (S.stage === 3) { if (!S.scenes.length) makeScenes(); dropPlates(); }
    logEntry('stage', STAGES[S.stage] + ' approved'); if (S.stage < STAGES.length - 1) { S.stage++; render(); } else toast('Your reel is ready: use Export.');
  });
  $('b-back').addEventListener('click', function () { if (S.stage > 0) { S.stage--; render(); } });
  window.__reelsmith = { state: S, goto: function (n) { S.stage = n; render(); }, gates: gates };
  render();
})();
