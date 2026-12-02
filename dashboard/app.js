(function () {
  'use strict';
  /* Reshoot replay dashboard. Offline: reads run.js / proof.js by script tag, makes no network request. */
  var Q = new URLSearchParams(location.search);
  var RECORD = Q.get('record') === '1';
  var REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches && !RECORD;
  var ANIM = !REDUCED;
  var RUN_DIR = Q.get('run');
  var PROOF_DIR = Q.has('proof') ? Q.get('proof') : 'runs/benchmark';
  var NS = 'http://www.w3.org/2000/svg';
  var $ = function (id) { return document.getElementById(id); };
  var scale = 1;

  var COLORS = { fail: '#FF5D5D', pass: '#4FD1A1', accept: '#F2B84B', escalate: '#7AA2FF' };
  var STAMPS = {
    fail: { word: 'FAIL', icon: 'i-fail', cls: 's-fail' },
    pass: { word: 'VERIFIED', icon: 'i-pass', cls: 's-pass' },
    accept: { word: 'ACCEPTED', icon: 'i-accept', cls: 's-accept' },
    escalate: { word: 'ESCALATED', icon: 'i-escalate', cls: 's-escalate' }
  };
  var OUTCOME_KIND = { committed: 'pass', rolled_back: 'fail', accepted: 'accept', escalated: 'escalate' };

  /* ---------- tiny helpers ---------- */
  function el(tag, attrs, kids) {
    var e = document.createElement(tag);
    if (attrs) for (var k in attrs) { if (k === 'class') e.className = attrs[k]; else if (k === 'text') e.textContent = attrs[k]; else e.setAttribute(k, attrs[k]); }
    (kids || []).forEach(function (c) { if (c != null) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  }
  function sv(tag, attrs, kids) {
    var e = document.createElementNS(NS, tag);
    if (attrs) for (var k in attrs) { if (k === 'text') e.textContent = attrs[k]; else if (k === 'href') e.setAttributeNS('http://www.w3.org/1999/xlink', 'href', attrs[k]), e.setAttribute('href', attrs[k]); else e.setAttribute(k, attrs[k]); }
    (kids || []).forEach(function (c) { e.appendChild(c); });
    return e;
  }
  function icon(id, cls) { var s = sv('svg', { 'class': cls || 'ic', 'aria-hidden': 'true' }); s.appendChild(sv('use', { href: '#' + id })); return s; }
  function stamp(kind, big) {
    var s = STAMPS[kind]; var e = el('span', { 'class': 'stamp ' + s.cls + (big ? ' big' : '') });
    e.appendChild(icon(s.icon)); e.appendChild(document.createTextNode(s.word)); return e;
  }
  function fmt(n, d) { return (typeof n === 'number') ? n.toFixed(d == null ? 1 : d) : String(n); }
  function pct(x, d) { return x == null ? 'n/a' : (x * 100).toFixed(d == null ? 0 : d) + '%'; }
  function clear(n) { while (n.firstChild) n.removeChild(n.firstChild); }
  function rng(seedStr) { var h = 2166136261; for (var i = 0; i < seedStr.length; i++) { h ^= seedStr.charCodeAt(i); h = Math.imul(h, 16777619); } return function () { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 10000) / 10000; }; }
  function fit() { scale = Math.min(innerWidth / 1920, innerHeight / 1080); $('stage').style.transform = 'translate(-50%,-50%) scale(' + scale + ')'; }
  function stagePoint(e) { var r = $('stage').getBoundingClientRect(); return { x: (e.clientX - r.left) / scale, y: (e.clientY - r.top) / scale }; }

  /* ---------- tooltip ---------- */
  function showTip(e, text) { var t = $('tip'); t.textContent = text; t.hidden = false; var p = stagePoint(e); var w = t.offsetWidth; t.style.left = Math.min(p.x + 18, 1920 - w - 16) + 'px'; t.style.top = Math.max(p.y - 12 - t.offsetHeight, 8) + 'px'; }
  function hideTip() { $('tip').hidden = true; }

  /* ---------- state screens ---------- */
  function showState(kind, detail) {
    ['run', 'proof'].forEach(function (v) { $(v).hidden = true; });
    var s = $('state'); s.hidden = false; clear(s);
    $('bar').style.visibility = 'hidden';
    if (kind === 'empty') {
      s.appendChild(el('h2', { text: 'No run loaded' }));
      s.appendChild(el('p', {}, ['Open a run folder: add ', el('code', { text: '?run=runs/demo' }), ' to the address, or run ', el('code', { text: 'python run.py replay runs/demo' }), '.']));
    } else {
      s.appendChild(el('h2', { text: 'This run could not be shown' }));
      s.appendChild(el('p', { text: detail }));
    }
  }

  /* ---------- load ---------- */
  function loadScript(src) {
    return new Promise(function (res, rej) {
      var s = document.createElement('script'); s.src = src; s.onload = res;
      s.onerror = function () { rej(new Error('Could not load ' + src.replace('../', '') + '. Check that the file exists, or run the harness to create it.')); };
      document.head.appendChild(s);
    });
  }
  function safeDir(d) { return d && !/^[a-z][a-z0-9+.-]*:/i.test(d) && d.indexOf('//') !== 0 && d.indexOf('..') < 0 && d.charAt(0) !== '/' && d.charAt(0) !== '\\'; }

  if (RECORD) document.body.classList.add('record');
  fit(); window.addEventListener('resize', fit);

  if (!RUN_DIR) { showState('empty'); return; }
  if (!safeDir(RUN_DIR)) { showState('error', 'The run path must be a folder inside this repo, for example runs/demo.'); return; }
  var proofDir = (PROOF_DIR && PROOF_DIR !== 'none' && safeDir(PROOF_DIR)) ? PROOF_DIR : null;

  loadScript('../' + RUN_DIR + '/run.js')
    .then(function () {
      var R = window.RESHOOT_RUN;
      if (!R || !R.manifest || !R.traces || !R.rounds) throw new Error('run.js loaded but does not hold a valid run. Check it with: python scripts/validate_run.py ' + RUN_DIR);
      return proofDir ? loadScript('../' + proofDir + '/proof.js').catch(function () { return null; }) : null;
    })
    .then(function () { init(window.RESHOOT_RUN, window.RESHOOT_PROOF || null); })
    .catch(function (err) { showState('error', err.message); });

  /* =====================================================================
     RUN VIEW
     ===================================================================== */
  function init(R, P) {
    var base = '../' + RUN_DIR + '/';
    var traces = R.traces, rounds = R.rounds, scenes = R.scenes;
    var lastRound = rounds[rounds.length - 1];
    var N = traces.length * 4;
    var pos = 0, split = 100, focusScene = null, playTimer = null, typeTimer = null, wipeAnim = null;

    if (R.fixture) { $('ribbon').hidden = false; }
    document.title = 'Reshoot: ' + R.manifest.brief;
    if (P) $('tab-proof').hidden = false;

    /* ---- data helpers ---- */
    function roundBy(n) { for (var i = 0; i < rounds.length; i++) if (rounds[i].n === n) return rounds[i]; return rounds[Math.max(0, Math.min(n - 1, rounds.length - 1))]; }
    function stateOf(round, scene) { var r = roundBy(round); var ss = r.scene_states || []; for (var i = 0; i < ss.length; i++) if (ss[i].scene === scene) return ss[i]; return null; }
    function sceneById(id) { for (var i = 0; i < scenes.length; i++) if (scenes[i].id === id) return scenes[i]; return null; }
    function defectFor(t) { var ds = roundBy(t.round).defects; for (var i = 0; i < ds.length; i++) if (ds[i].scene === t.scene && ds[i].type === t.defect) return ds[i]; return null; }
    function lines(ti) { return Math.max(0, Math.min(4, pos - ti * 4)); }
    function img(path) { return path ? base + path : ''; }
    function framesFor(sceneId, round) {
      var a = stateOf(round, sceneId), b = stateOf(lastRound.n, sceneId), sc = sceneById(sceneId);
      var th = sc && sc.thumb ? sc.thumb : null;
      return { a: a ? a.frame : th, b: b ? b.frame : th, an: roundBy(round).n, bn: lastRound.n, sa: a, sb: b };
    }
    function readable(type) { return type.toLowerCase().replace(/_/g, ' '); }

    /* ---- report card ---- */
    (function card() {
      var m = R.manifest, f = R.final, c = $('card'); clear(c);
      c.appendChild(el('div', { 'class': 'brief' }, [el('b', { text: m.brief })]));
      function pill(label, value, extra) { var p = el('span', { 'class': 'pill' }, [el('span', { 'class': 'pl', text: label }), el('span', { 'class': 'pv' }, [value])]); if (extra) p.appendChild(extra); return p; }
      var sh = f.shipped_defects != null ? f.shipped_defects : lastRound.defects.length;
      var route = 'Route ' + m.route + (m.generated_clip_count ? ', ' + m.generated_clip_count + ' generated clips' : ', your footage') + (m.ablate && m.ablate.length ? ', ablated: ' + m.ablate.join(' ') : '') + (m.mode && m.mode !== 'full' ? ', mode ' + m.mode : '');
      var scoreV = el('span', {}, [document.createTextNode(fmt(rounds[0].score, 2)), icon('i-arrow', 'ic ar'), document.createTextNode(fmt(lastRound.score, 2))]);
      c.appendChild(el('div', { 'class': 'pills' }, [
        el('span', { 'class': 'pill' }, [el('span', { 'class': 'pv', text: route })]),
        pill('Score', scoreV),
        pill('Defects shipped', document.createTextNode(String(sh)), f.accepted ? el('span', { 'class': 'pl', text: f.accepted + ' accepted' }) : null),
        pill('Cost', document.createTextNode('$' + (m.total_cost_usd || 0).toFixed(2) + (m.runtime_s != null ? ' in ' + Math.round(m.runtime_s) + ' s' : '')))
      ]));
      var kind = f.status === 'all_pass' ? 'pass' : f.status === 'accepted_marginal' ? 'accept' : 'escalate';
      var word = { all_pass: 'All checks pass', accepted_marginal: 'Shipped with accepted defects', escalated: 'Needs human review', cap_reached: 'Cap reached, needs human review' }[f.status] || f.status;
      var nr = $('nav-right'); clear(nr); nr.appendChild(el('span', { text: word })); nr.appendChild(stamp(kind, true));
    })();

    /* ---- filmstrip ---- */
    function sceneKind(sid) {
      var best = null, any = false;
      traces.forEach(function (t, i) {
        if (t.scene !== sid || lines(i) < 4) return; any = true;
        var k = OUTCOME_KIND[t.outcome]; if (!k) return;
        if (k === 'escalate' || (k === 'accept' && best !== 'escalate') || (k === 'pass' && !best)) best = k;
      });
      if (best) return best;
      if (!any && rounds[0].defects.some(function (d) { return d.scene === sid; })) return 'fail';
      return 'pass';
    }
    function renderStrip() {
      var s = $('strip'); clear(s);
      scenes.forEach(function (sc) {
        var b = el('button', { 'class': 'cell', role: 'tab', 'aria-selected': String(sc.id === currentScene()), 'aria-label': 'Scene ' + sc.id });
        b.appendChild(el('img', { src: img(sc.thumb), alt: '' }));
        b.appendChild(el('span', { 'class': 'meta' }, [el('span', { 'class': 'id', text: sc.id }), stamp(sceneKind(sc.id))]));
        b.addEventListener('click', function () {
          for (var i = 0; i < traces.length; i++) if (traces[i].scene === sc.id) { go(i * 4 + 1, true); return; }
          focusScene = sc.id; render(false);
        });
        s.appendChild(b);
      });
    }
    function activeTrace() { if (pos <= 0) return -1; return Math.min(Math.floor((pos - 1) / 4), traces.length - 1); }
    function currentScene() {
      var ti = activeTrace();
      if (ti >= 0) return traces[ti].scene;
      return focusScene || (traces.length ? traces[0].scene : (scenes[0] && scenes[0].id));
    }

    /* ---- text for trace lines ---- */
    function observeText(t, d) {
      if (d) {
        if (d.type === 'LOW_CONTRAST') return 'Caption is hard to read here: ' + fmt(d.measured) + ':1, needs ' + fmt(d.threshold) + ':1.';
        if (d.type === 'MARGIN_CLIP') return 'Caption sits ' + pct(d.measured) + ' from the edge, needs ' + pct(d.threshold) + '.';
        if (d.type === 'TEXT_TOO_LONG') return 'Caption reads at ' + fmt(d.measured) + ' words/s, limit ' + fmt(d.threshold) + '.';
        return readable(d.type) + ': measured ' + fmt(d.measured, 2) + (d.unit ? ' ' + d.unit : '') + ', limit ' + fmt(d.threshold, 2) + '.';
      }
      return Object.keys(t.observe || {}).map(function (k) { return k + ' ' + t.observe[k]; }).join(', ');
    }
    function actText(t) {
      var a = t.act || {}, b = a.before || {}, f = a.after || {}, ks = Object.keys(f);
      if (!ks.length) return t.decide.decision === 'accept' ? 'No repair. The defect stays in the video.' : 'No repair tried.';
      return ks.map(function (k) { return k + ' ' + b[k] + ' to ' + f[k]; }).join(', ');
    }
    function verifyText(t) {
      var v = t.verify || {};
      if (t.outcome === 'accepted') return 'Not repaired. Counts as shipped.';
      if (t.outcome === 'escalated') return 'Needs human review.';
      var nd = v.new_defects && v.new_defects.length ? v.new_defects.join(', ') : 'none';
      var sc = (v.score_before != null && v.score_after != null) ? ' · score ' + fmt(v.score_before, 2) + ' to ' + fmt(v.score_after, 2) : '';
      return 'All scenes re-checked · target ' + (v.target_improved ? 'improved' : 'not improved') + ' · new defects: ' + nd + sc;
    }
    function decideText(t) { var d = t.decide; return d.decision + (d.rung ? ' ' + d.rung : '') + ' · ' + d.reason; }
    function lineTexts(t) {
      var d = defectFor(t);
      return [['observe', observeText(t, d)], ['decide', decideText(t)], ['act', actText(t)], ['verify', verifyText(t)]];
    }
    function outcomeNote(t) {
      if (t.outcome === 'rolled_back') return 'Reverted: ' + (t.decide.rung || 'the repair').replace(/_/g, ' ') + ' caused ' + ((t.verify && t.verify.new_defects || []).join(', ') || 'a new defect') + '.';
      if (t.outcome === 'committed') return 'Kept. Every scene was re-audited.';
      if (t.outcome === 'accepted') return 'Accepted. It counts as shipped.';
      if (t.outcome === 'escalated') return t.decide.reason;
      if (t.outcome === 'rerolled') return 'Scene rerolled.';
      return '';
    }

    /* ---- trace panel ---- */
    function renderTrace(animateLast) {
      var body = $('trace-body'); clear(body);
      if (typeTimer) { clearInterval(typeTimer); typeTimer = null; }
      $('trace-sub').textContent = traces.length + ' repair attempts, ' + (R.manifest.ablate && R.manifest.ablate.length ? 'ablated: ' + R.manifest.ablate.join(', ') : 'full harness');
      if (pos === 0) { body.appendChild(el('p', { 'class': 'idle', text: 'Press the right arrow to start. Each press adds one line: observe, decide, act, verify.' })); return; }
      var typedEl = null, typedText = '';
      traces.forEach(function (t, i) {
        var n = lines(i); if (n === 0) return;
        var chipCls = 'chip' + (t.decide.decision === 'accept' ? ' d-accept' : t.decide.decision === 'escalate' ? ' d-escalate' : '');
        var head = el('div', { 'class': 'tr-h' }, [
          el('span', { 'class': 'where', text: 'round ' + t.round + ' · ' + t.scene + ' · ' + t.defect }),
          el('span', { 'class': chipCls, text: t.decide.decision })
        ]);
        if (t.injected) head.appendChild(el('span', { 'class': 'tag', text: 'injected' }));
        var compact = i < activeTrace() && n === 4;
        var blk = el('div', { 'class': 'tr' + (compact ? ' compact' : '') }, [head]);
        if (compact) { blk.setAttribute('tabindex', '0'); blk.setAttribute('role', 'button'); blk.setAttribute('aria-label', 'Show round ' + t.round + ' ' + t.scene + ' ' + t.defect); (function (i) { function jump() { stopPlay(); go(i * 4 + 4, true); } blk.addEventListener('click', jump); blk.addEventListener('keydown', function (e) { if (e.key === 'Enter') jump(); }); })(i); }
        var lt = lineTexts(t);
        for (var k = 0; k < (compact ? 0 : n); k++) {
          var row = el('div', { 'class': 'ln' }, [el('span', { 'class': 'lb', text: lt[k][0] })]);
          var txt = el('span', { 'class': 'tx' });
          if (animateLast && i === activeTrace() && k === n - 1 && ANIM) {
            var ty = el('span', { 'class': 'typed' }), rs = el('span', { 'class': 'rest', text: lt[k][1] });
            txt.appendChild(ty); txt.appendChild(rs); typedEl = { ty: ty, rs: rs }; typedText = lt[k][1];
          } else txt.textContent = lt[k][1];
          row.appendChild(txt); blk.appendChild(row);
        }
        if (n === 4) {
          var kind = OUTCOME_KIND[t.outcome];
          var out = el('div', { 'class': 'out' });
          if (kind) out.appendChild(stamp(kind));
          out.appendChild(el('span', { 'class': 'note', text: outcomeNote(t) }));
          blk.appendChild(out);
        }
        body.appendChild(blk);
      });
      if (typedEl) {
        var c = 0; typedEl.ty.textContent = ''; typedEl.rs.textContent = typedText;
        typeTimer = setInterval(function () {
          c += 2; typedEl.ty.textContent = typedText.slice(0, c); typedEl.rs.textContent = typedText.slice(c);
          if (c >= typedText.length) { clearInterval(typeTimer); typeTimer = null; }
        }, 16);
      }
      body.scrollTop = body.scrollHeight;
    }

    /* ---- frame, split, marks ---- */
    function setSplit(v) {
      split = Math.max(0, Math.min(100, v));
      $('img-b').style.clipPath = 'inset(0 0 0 ' + split + '%)';
      $('divider').style.left = Math.max(1.4, Math.min(98.6, split)) + '%';
      $('frame').classList.toggle('mid', split > 3 && split < 97);
      $('divider').setAttribute('aria-valuenow', String(Math.round(split)));
    }
    function wipeTo(target) {
      if (wipeAnim) { cancelAnimationFrame(wipeAnim); wipeAnim = null; }
      if (!ANIM) { setSplit(target); return; }
      var from = split, t0 = performance.now(), dur = 900;
      (function step(now) {
        var p = Math.min(1, (now - t0) / dur), e = p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
        setSplit(from + (target - from) * e);
        if (p < 1) wipeAnim = requestAnimationFrame(step); else wipeAnim = null;
      })(t0);
    }
    function ringPath(box, seed) {
      var r = rng(seed), W = 1920, H = 1080;
      var cx = (box.x + box.w / 2) * W, cy = (box.y + box.h / 2) * H;
      var a = box.w * W / 2 + 34, b = box.h * H / 2 + 26, pts = [], steps = 72, start = r() * 6.28, sweep = 6.28 * 1.07;
      for (var i = 0; i <= steps; i++) {
        var th = start + sweep * i / steps, c = Math.cos(th), s = Math.sin(th);
        var n = 4, rx = Math.sign(c) * Math.pow(Math.abs(c), 2 / n), ry = Math.sign(s) * Math.pow(Math.abs(s), 2 / n);
        var wob = 1 + (r() - .5) * .035 + 0.012 * (i / steps);
        pts.push([cx + a * rx * wob, cy + b * ry * wob]);
      }
      return 'M' + pts.map(function (p) { return p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(' L');
    }
    function drawMarks(t, n, animate) {
      var g = $('marks'); clear(g);
      if (!t || n < 1) return;
      var d = defectFor(t), box = d && d.bbox;
      if (!box) { var st = stateOf(t.round, t.scene); box = st && st.caption_box ? st.caption_box : { x: .06, y: .06, w: .88, h: .88 }; }
      var kind = 'fail', big, sub;
      if (n >= 4) kind = OUTCOME_KIND[t.outcome] || 'fail';
      if (kind === 'pass') { var aft = stateOf(lastRound.n, t.scene); if (aft && aft.caption_box) box = aft.caption_box; }
      var col = COLORS[kind];
      if (d && n < 4 || (d && kind === 'fail')) {
        if (d.type === 'LOW_CONTRAST') { big = fmt(d.measured) + ':1'; sub = 'needs ' + fmt(d.threshold) + ':1'; }
        else if (d.type === 'MARGIN_CLIP') { big = pct(d.measured) + ' margin'; sub = 'needs ' + pct(d.threshold); }
        else if (d.type === 'TEXT_TOO_LONG') { big = fmt(d.measured) + ' words/s'; sub = 'limit ' + fmt(d.threshold); }
        else { big = fmt(d.measured, 2) + (d.unit ? ' ' + d.unit : ''); sub = 'limit ' + fmt(d.threshold, 2); }
      } else if (kind === 'pass') {
        var after = stateOf(lastRound.n, t.scene), f = (t.act && t.act.after) || {}, fk = Object.keys(f)[0];
        if (d && d.type === 'LOW_CONTRAST' && after && after.contrast != null) { big = fmt(after.contrast) + ':1'; sub = 'was ' + fmt(d.measured) + ':1'; }
        else if (fk) { big = fk.replace(/_/g, ' ') + ' ' + f[fk]; sub = 'was ' + (t.act.before || {})[fk]; }
        else { big = 'Fixed'; sub = readable(t.defect); }
      } else if (kind === 'accept') { big = d ? fmt(d.measured) + ':1' : 'Accepted'; sub = d ? 'marginal, needs ' + fmt(d.threshold) + ':1' : 'marginal'; }
      else { big = 'Review'; sub = readable(t.defect); }

      var path = sv('path', { d: ringPath(box, t.scene + t.defect + t.round), fill: 'none', stroke: col, 'stroke-width': '7', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: '.95', style: 'transition:stroke .4s' });
      g.appendChild(path);
      var len = path.getTotalLength();
      var lab = sv('g', {});
      var by = box.y * 1080, above = by > 190;
      var txt1 = sv('text', { x: 24, y: 78, 'font-size': 84, 'font-weight': 600, fill: '#F1F2F4', style: 'font-family:Geist,Segoe UI,sans-serif;letter-spacing:-0.04em', text: big });
      var txt2 = sv('text', { x: 24, y: 120, 'font-size': 30, fill: '#C9CFD6', style: 'font-family:Geist,Segoe UI,sans-serif', text: sub });
      var stm = STAMPS[kind];
      var stg = sv('g', { color: col });
      var ic = sv('use', { href: '#' + stm.icon, x: 24, y: 134, width: 34, height: 34 });
      var st = sv('text', { x: 66, y: 161, 'font-size': 28, 'font-weight': 800, fill: col, style: 'font-family:Geist,Segoe UI,sans-serif;letter-spacing:.07em', text: stm.word });
      stg.appendChild(ic); stg.appendChild(st);
      var rect = sv('rect', { x: 0, y: 0, width: 300, height: 184, rx: 22, fill: '#0a0a0d', 'fill-opacity': .9, stroke: col, 'stroke-width': 3 });
      lab.appendChild(rect); lab.appendChild(txt1); lab.appendChild(txt2); lab.appendChild(stg);
      g.appendChild(lab);
      var bb = txt1.getBBox(), w = Math.max(bb.width, txt2.getBBox().width, 220) + 48;
      rect.setAttribute('width', w);
      var lx = Math.max(24, Math.min(box.x * 1920, 1920 - w - 24));
      var ly = above ? by - 26 - 184 - 14 : (box.y + box.h) * 1080 + 40;
      ly = Math.max(16, Math.min(ly, 1080 - 184 - 16));
      lab.setAttribute('transform', 'translate(' + lx.toFixed(0) + ',' + ly.toFixed(0) + ')');

      if (animate && ANIM) {
        path.style.strokeDasharray = len; path.style.strokeDashoffset = len;
        var sweep = 900, delay = Math.max(0, box.x * sweep);
        var head = sv('rect', { x: 0, y: 0, width: 6, height: 1080, fill: '#E8EAED', opacity: '.85' });
        g.appendChild(head);
        head.animate([{ transform: 'translateX(0px)', opacity: .9 }, { transform: 'translateX(1920px)', opacity: .0 }], { duration: sweep, easing: 'linear', fill: 'forwards' });
        path.animate([{ strokeDashoffset: len }, { strokeDashoffset: 0 }], { duration: 650, delay: delay, easing: 'ease-out', fill: 'forwards' });
        lab.animate([{ opacity: 0 }, { opacity: 0, offset: .01 }, { opacity: 1 }], { duration: 400, delay: delay + 500, fill: 'backwards' });
        setTimeout(function () { path.style.strokeDasharray = ''; path.style.strokeDashoffset = ''; if (head.parentNode) head.parentNode.removeChild(head); }, delay + 1200);
      }
    }

    /* ---- timeline ruler ---- */
    (function buildTicks() {
      var t = $('ticks'); clear(t);
      for (var i = 0; i < N; i++) {
        (function (i) {
          var b = el('button', { 'class': 'tk' + (i % 4 === 0 ? ' major' : '') + (i % 4 === 3 ? ' end' : ''), 'aria-label': 'Go to line ' + (i + 1) }, [el('i')]);
          b.addEventListener('click', function () { stopPlay(); go(i + 1, true); });
          t.appendChild(b);
        })(i);
      }
    })();
    function renderTicks() {
      var ks = $('ticks').children;
      for (var i = 0; i < ks.length; i++) {
        var on = i < pos, cur = i === pos - 1, cls = 'tk' + (i % 4 === 0 ? ' major' : '') + (i % 4 === 3 ? ' end' : '') + (on ? ' on' : '') + (cur ? ' cur' : '');
        if (on && i % 4 === 3) { var k = OUTCOME_KIND[traces[Math.floor(i / 4)].outcome]; if (k) cls += ' k-' + k; }
        ks[i].className = cls;
      }
    }

    /* ---- main render ---- */
    function render(forward) {
      var ti = activeTrace(), sid = currentScene(), t = ti >= 0 ? traces[ti] : null;
      var round = t ? t.round : rounds[0].n;
      var fr = framesFor(sid, round);
      var sc = sceneById(sid);
      var cap = fr.sa && fr.sa.caption;
      $('scene-title').innerHTML = ''; $('scene-title').appendChild(document.createTextNode('Scene ' + sid)); if (sc) $('scene-title').appendChild(el('span', { text: sc.script_line }));
      $('img-a').src = img(fr.a); $('img-b').src = img(fr.b);
      var same = !fr.b || fr.a === fr.b;
      $('frame').classList.toggle('nosplit', same);
      $('lab-a').textContent = 'v' + fr.an + ' before'; $('lab-b').textContent = same ? '' : 'v' + fr.bn + ' after';
      $('frame').setAttribute('aria-label', 'Scene ' + sid + (cap ? ', caption: ' + cap : ''));
      var healed = false;
      traces.forEach(function (x, i) { if (x.scene === sid && x.outcome === 'committed' && lines(i) === 4 && i <= (ti < 0 ? -1 : ti)) healed = true; });
      var target = (!same && healed) ? 0 : 100;
      var justHealed = healed && forward && ti >= 0 && lines(ti) === 4 && traces[ti].outcome === 'committed';
      if (justHealed && ANIM) { setSplit(100); wipeTo(target); } else if (!(wipeAnim)) setSplit(target);
      drawMarks(t, t ? lines(ti) : 0, forward && t && (lines(ti) === 1));
      renderStrip();
      renderTicks();
      renderTrace(forward);
      $('pos').textContent = 'line ' + pos + ' of ' + N;
      $('b-back').disabled = pos <= 0; $('b-next').disabled = pos >= N;
      $('b-play').textContent = playTimer ? 'Pause' : 'Play';
    }
    function go(p, jump) {
      p = Math.max(0, Math.min(N, p)); var fwd = !jump && p === pos + 1;
      if (jump) { if (wipeAnim) { cancelAnimationFrame(wipeAnim); wipeAnim = null; } }
      pos = p; render(fwd);
    }
    function stopPlay() { if (playTimer) { clearInterval(playTimer); playTimer = null; $('b-play').textContent = 'Play'; } }
    function togglePlay() {
      if (playTimer) { stopPlay(); return; }
      if (pos >= N) go(0, true);
      playTimer = setInterval(function () { if (pos >= N) { stopPlay(); return; } go(pos + 1); }, 1700);
      $('b-play').textContent = 'Pause';
    }

    $('b-next').addEventListener('click', function () { stopPlay(); go(pos + 1); });
    $('b-back').addEventListener('click', function () { stopPlay(); go(pos - 1); });
    $('b-play').addEventListener('click', togglePlay);

    /* split dragging and keyboard on the slider */
    var drag = false;
    function splitFromEvent(e) { var r = $('frame').getBoundingClientRect(); setSplit((e.clientX - r.left) / r.width * 100); }
    $('divider').addEventListener('pointerdown', function (e) { drag = true; e.target.setPointerCapture && $('divider').setPointerCapture(e.pointerId); });
    $('frame').addEventListener('pointermove', function (e) { if (drag) splitFromEvent(e); });
    window.addEventListener('pointerup', function () { drag = false; });
    $('divider').addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.stopPropagation(); e.preventDefault(); setSplit(split + (e.key === 'ArrowLeft' ? -5 : 5)); }
    });

    /* tabs */
    function showTab(name) {
      var isProof = name === 'proof' && !!P;
      $('run').hidden = isProof; $('proof').hidden = !isProof; $('card').hidden = isProof;
      $('tab-run').setAttribute('aria-selected', String(!isProof)); $('tab-proof').setAttribute('aria-selected', String(isProof));
      $('bar').style.visibility = (isProof && !RECORD) ? 'hidden' : '';
      hideTip();
    }
    $('tab-run').addEventListener('click', function () { showTab('run'); });
    $('tab-proof').addEventListener('click', function () { showTab('proof'); });

    document.addEventListener('keydown', function (e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      var tag = (e.target && e.target.tagName) || '';
      if (e.key === '1') { showTab('run'); return; }
      if (e.key === '2') { showTab('proof'); return; }
      if ($('run').hidden) return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); stopPlay(); go(pos + 1); }
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); stopPlay(); go(pos - 1); }
      else if (e.key === 'Home') { e.preventDefault(); stopPlay(); go(0, true); }
      else if (e.key === 'End') { e.preventDefault(); stopPlay(); go(N, true); }
      else if (e.key === ' ' && tag !== 'BUTTON') { e.preventDefault(); togglePlay(); }
    });

    if (P) buildProof(P);
    setSplit(100);
    go(0, true);
    if (Q.get('step')) go(parseInt(Q.get('step'), 10) || 0, true);
    window.__reshoot = { go: go, N: N };
  }

  /* =====================================================================
     PROOF VIEW
     ===================================================================== */
  function buildProof(P) {
    var root = $('proof'); clear(root);
    var left = el('div', { 'class': 'left' }), right = el('div', { 'class': 'col charts' });
    root.appendChild(left); root.appendChild(right);
    if (P.fixture) left.appendChild(el('p', { 'class': 'sub', text: 'Fixture proof: placeholder numbers, not results.' }));

    function panel(title, sub, onToggle) {
      var p = el('section', { 'class': 'panel' });
      var h = el('div', { 'class': 'ph' }, [el('div', {}, [el('h3', { text: title }), el('p', { 'class': 'sub', text: sub })])]);
      var body = el('div', { 'class': 'body' });
      if (onToggle) {
        var b1 = el('button', { 'aria-pressed': 'true', text: 'Chart' }), b2 = el('button', { 'aria-pressed': 'false', text: 'Table' });
        b1.addEventListener('click', function () { b1.setAttribute('aria-pressed', 'true'); b2.setAttribute('aria-pressed', 'false'); onToggle('chart'); hideTip(); });
        b2.addEventListener('click', function () { b2.setAttribute('aria-pressed', 'true'); b1.setAttribute('aria-pressed', 'false'); onToggle('table'); hideTip(); });
        h.appendChild(el('div', { 'class': 'tog' }, [b1, b2]));
      }
      p.appendChild(h); p.appendChild(body); return { p: p, body: body };
    }

    /* scoreboard */
    var sb = panel('Detector scoreboard', 'Dev and test are separate clips. Every cell shows the count it comes from.');
    var tbl = el('table'), thead = el('thead'), hr = el('tr');
    ['Detector', 'Split', 'n (pos / neg)', 'Precision', 'Recall', 'False alarms'].forEach(function (h, i) { hr.appendChild(el('th', { 'class': i > 1 ? 'n' : '', text: h })); });
    thead.appendChild(hr); tbl.appendChild(thead);
    var tb = el('tbody'), prev = null;
    P.detectors.slice().sort(function (a, b) { return a.detector === b.detector ? (a.split < b.split ? -1 : 1) : (a.detector < b.detector ? -1 : 1); })
      .forEach(function (d) {
        var tr = el('tr', { 'class': d.detector !== prev ? 'grp' : '' });
        tr.appendChild(el('td', { text: d.detector !== prev ? d.detector : '' }));
        tr.appendChild(el('td', { text: d.split }));
        tr.appendChild(el('td', { 'class': 'n', text: d.n_pos + ' / ' + d.n_neg }));
        var den1 = d.tp + d.fp, den2 = d.tp + d.fn;
        [[d.precision, d.tp + '/' + den1], [d.recall, d.tp + '/' + den2], [d.false_alarm_rate, d.fp + '/' + d.n_neg]].forEach(function (c) {
          var td = el('td', { 'class': 'n' }); td.appendChild(document.createTextNode(pct(c[0]) + ' ')); td.appendChild(el('span', { 'class': 'fr', text: c[1] })); tr.appendChild(td);
        });
        prev = d.detector; tb.appendChild(tr);
      });
    tbl.appendChild(tb); sb.body.appendChild(tbl); left.appendChild(sb.p);

    /* cases and survey */
    if (P.cases && P.cases.length) {
      var cs = panel('Labelled interaction cases', 'Built on purpose with an inject overlay, so the guard and rollback are exercised.');
      P.cases.forEach(function (c) {
        var k = OUTCOME_KIND[c.outcome] || 'fail';
        cs.body.appendChild(el('div', { 'class': 'case' }, [el('span', { 'class': 'kind', text: c.kind.replace(/_/g, ' ') }), el('span', { 'class': 'tag', text: 'injected' }), stamp(k), el('span', { 'class': 'sub', style: 'margin:0', text: c.outcome.replace(/_/g, ' ') })]));
      });
      left.appendChild(cs.p);
    }
    if (P.survey) {
      var sv0 = panel('Who is hurt', P.survey.n_replied + ' of ' + P.survey.n_asked + ' people asked replied.');
      (P.survey.quotes || []).slice(0, 2).forEach(function (q) { sv0.body.appendChild(el('p', { 'class': 'quote', text: '"' + q.text + '" (' + q.who + ')' })); });
      left.appendChild(sv0.p);
    }
    left.appendChild(el('p', { 'class': 'sub', text: 'Computed ' + P.generated_at + ' on ' + (P.source.machine || 'unknown machine') + ' with the ' + P.source.engine + ' engine. Clips: ' + P.source.n_clips.dev + ' dev, ' + P.source.n_clips.test + ' test.' + (P.thresholds_frozen ? ' Thresholds frozen.' : ' Thresholds not frozen yet.') }));

    /* severity chart */
    var DET_COL = ['#338ced', '#e76624', '#00a888', '#9887ef'];
    var dets = []; (P.severity || []).forEach(function (r) { if (dets.indexOf(r.detector) < 0) dets.push(r.detector); });
    var levels = []; (P.severity || []).forEach(function (r) { if (levels.indexOf(r.severity) < 0) levels.push(r.severity); }); levels.sort();
    var sev = panel('Severity curve', 'Share of injected faults caught, by how strong the fault is.', function (m) { drawSev(m); });
    right.appendChild(sev.p);
    function sevRow(d, l) { for (var i = 0; i < P.severity.length; i++) if (P.severity[i].detector === d && P.severity[i].severity === l) return P.severity[i]; return null; }
    function drawSev(mode) {
      var b = sev.body; clear(b);
      if (mode === 'table') {
        var t = el('table'), h = el('tr', {}, [el('th', { text: 'Detector' })]);
        levels.forEach(function (l) { h.appendChild(el('th', { 'class': 'n', text: 'Severity ' + l })); }); t.appendChild(h);
        dets.forEach(function (d) { var r = el('tr', {}, [el('td', { text: d })]); levels.forEach(function (l) { var s = sevRow(d, l); r.appendChild(el('td', { 'class': 'n', text: s ? pct(s.share_caught) + ' (' + s.caught + '/' + s.n + ')' : 'n/a' })); }); t.appendChild(r); });
        b.appendChild(t); return;
      }
      var lg = el('div', { 'class': 'legend' }); dets.forEach(function (d, i) { lg.appendChild(el('span', {}, [el('i', { style: 'background:' + DET_COL[i % 4] }), d])); }); b.appendChild(lg);
      var W = 940, H = 270, L = 56, Rr = 170, T = 14, B = 40, pw = W - L - Rr, ph = H - T - B;
      var s = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'Severity curve: share of faults caught per detector' });
      var xs = function (l) { return L + (levels.length === 1 ? pw / 2 : (levels.indexOf(l)) / (levels.length - 1) * pw); }, ys = function (v) { return T + (1 - v) * ph; };
      [0, .25, .5, .75, 1].forEach(function (v) {
        s.appendChild(sv('line', { x1: L, x2: L + pw, y1: ys(v), y2: ys(v), stroke: '#2A313B', 'stroke-width': 1 }));
        s.appendChild(sv('text', { x: L - 10, y: ys(v) + 5, 'text-anchor': 'end', 'class': 'dim mono', text: pct(v) }));
      });
      levels.forEach(function (l) { s.appendChild(sv('text', { x: xs(l), y: H - 12, 'text-anchor': 'middle', 'class': 'dim', text: 'Severity ' + l })); });
      var labelYs = [];
      dets.forEach(function (d, i) {
        var pts = levels.map(function (l) { var r = sevRow(d, l); return r && r.share_caught != null ? [xs(l), ys(r.share_caught), r] : null; }).filter(Boolean);
        if (!pts.length) return; var col = DET_COL[i % 4];
        s.appendChild(sv('path', { d: 'M' + pts.map(function (p) { return p[0] + ' ' + p[1]; }).join(' L'), fill: 'none', stroke: col, 'stroke-width': 2.5, 'stroke-linejoin': 'round' }));
        pts.forEach(function (p) { s.appendChild(sv('circle', { cx: p[0], cy: p[1], r: 5, fill: col, stroke: '#14171c', 'stroke-width': 2 })); });
        var lp = pts[pts.length - 1];
        var ly = lp[1] + 5; for (var q = 0; q < 12; q++) { var clash = labelYs.some(function (v) { return Math.abs(v - ly) < 22; }); if (!clash) break; ly += 22; }
        labelYs.push(ly);
        s.appendChild(sv('text', { x: lp[0] + 14, y: ly, text: d }));
      });
      var cross = sv('line', { y1: T, y2: T + ph, stroke: '#9AA3AE', 'stroke-width': 1, opacity: 0, 'stroke-dasharray': '3 3' }); s.appendChild(cross);
      levels.forEach(function (l, li) {
        var x0 = li === 0 ? L - 20 : (xs(levels[li - 1]) + xs(l)) / 2, x1 = li === levels.length - 1 ? L + pw + 20 : (xs(l) + xs(levels[li + 1])) / 2;
        var hit = sv('rect', { x: x0, y: T, width: x1 - x0, height: ph, fill: 'transparent', tabindex: 0 });
        var txt = 'Severity ' + l + '\n' + dets.map(function (d) { var r = sevRow(d, l); return d + ': ' + (r ? pct(r.share_caught) + ', ' + r.caught + ' of ' + r.n : 'n/a'); }).join('\n');
        hit.addEventListener('pointermove', function (e) { cross.setAttribute('x1', xs(l)); cross.setAttribute('x2', xs(l)); cross.setAttribute('opacity', 1); showTip(e, txt); });
        hit.addEventListener('pointerleave', function () { cross.setAttribute('opacity', 0); hideTip(); });
        hit.addEventListener('focus', function () { cross.setAttribute('x1', xs(l)); cross.setAttribute('x2', xs(l)); cross.setAttribute('opacity', 1); });
        hit.addEventListener('blur', function () { cross.setAttribute('opacity', 0); });
        s.appendChild(hit);
      });
      b.appendChild(s);
    }
    drawSev('chart');

    /* arms chart */
    var arms = P.arms || [];
    var ar = panel('Arms and ablation', 'Defects left in the shipped video, accepted ones included. Same cached footage in every arm.', function (m) { drawArms(m); });
    right.appendChild(ar.p);
    function drawArms(mode) {
      var b = ar.body; clear(b);
      if (mode === 'table') {
        var t = el('table'), h = el('tr');
        ['Arm', 'Runs', 'Shipped', 'Accepted', 'Wrongly changed', 'Attempted', 'Committed', 'Rolled back', 'Escalated'].forEach(function (x, i) { h.appendChild(el('th', { 'class': i ? 'n' : '', text: x })); }); t.appendChild(h);
        arms.forEach(function (a) { var r = el('tr', {}, [el('td', { text: a.arm + ' ' + a.label })]); [a.n_runs, a.shipped_defects, a.accepted_defects, a.wrongly_changed, a.repairs_attempted, a.repairs_committed, a.repairs_rolled_back, a.escalated].forEach(function (v) { r.appendChild(el('td', { 'class': 'n', text: String(v) })); }); t.appendChild(r); });
        b.appendChild(t); return;
      }
      var W = 940, rowH = 62, T = 8, L = 250, R2 = 150, H = T + rowH * arms.length + 36, pw = W - L - R2;
      var max = Math.max.apply(null, arms.map(function (a) { return a.shipped_defects; }).concat([1]));
      var s = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'Defects shipped per arm' });
      arms.forEach(function (a, i) {
        var y = T + i * rowH, emph = a.arm === 'C1' || a.arm === 'C2', col = emph ? '#338ced' : '#7C8794';
        var w = a.shipped_defects / max * pw, wa = a.accepted_defects / max * pw;
        s.appendChild(sv('text', { x: 0, y: y + 26, 'font-weight': emph ? 700 : 400, text: a.arm + ' ' + a.label }));
        s.appendChild(sv('text', { x: 0, y: y + 48, 'class': 'dim', text: 'n = ' + a.n_runs + ' runs · wrongly changed ' + a.wrongly_changed }));
        var g = sv('g', {});
        if (w - wa > 0) g.appendChild(sv('path', { d: 'M' + L + ' ' + (y + 8) + 'H' + (L + w - wa - (wa > 0 ? 2 : 0)) + 'V' + (y + 40) + 'H' + L + 'Z', fill: col }));
        if (wa > 0) g.appendChild(sv('rect', { x: L + w - wa, y: y + 8, width: wa, height: 32, fill: 'url(#hatch)', stroke: '#F2B84B', 'stroke-width': 1 }));
        if (w === 0) g.appendChild(sv('rect', { x: L, y: y + 8, width: 3, height: 32, fill: col }));
        s.appendChild(g);
        s.appendChild(sv('text', { x: L + Math.max(w, 3) + 12, y: y + 31, 'font-size': 22, 'font-weight': 700, 'class': 'mono', text: String(a.shipped_defects) }));
        var tip = a.arm + ' ' + a.label + '\nshipped ' + a.shipped_defects + ' (accepted ' + a.accepted_defects + ')\nn = ' + a.n_runs + ' runs\nwrongly changed ' + a.wrongly_changed + '\nrepairs: ' + a.repairs_attempted + ' tried, ' + a.repairs_committed + ' kept, ' + a.repairs_rolled_back + ' rolled back, ' + a.escalated + ' escalated';
        var hit = sv('rect', { x: 0, y: y, width: W, height: rowH - 4, fill: 'transparent', tabindex: 0 });
        hit.addEventListener('pointermove', function (e) { showTip(e, tip); }); hit.addEventListener('pointerleave', hideTip);
        s.appendChild(hit);
      });
      var c1 = arms.filter(function (a) { return a.arm === 'C1'; })[0], c2 = arms.filter(function (a) { return a.arm === 'C2'; })[0];
      if (c1 && c2) s.appendChild(sv('text', { x: 0, y: H - 6, 'class': 'dim', text: 'Same harness, verification on or off: C1 shipped ' + c1.shipped_defects + ', C2 shipped ' + c2.shipped_defects + '.' }));
      b.appendChild(s);
      b.insertBefore(el('div', { 'class': 'legend' }, [el('span', {}, [el('i', { style: 'background:#338ced' }), 'Ablation pair (C1, C2)']), el('span', {}, [el('i', { style: 'background:#7C8794' }), 'Baselines (A, B)']), el('span', {}, [el('i', { style: 'background:repeating-linear-gradient(45deg,#F2B84B 0 3px,#14171c 3px 8px)' }), 'Accepted, still shipped'])]), s);
    }
    drawArms('chart');
  }
})();
