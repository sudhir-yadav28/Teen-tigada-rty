(function () {
  'use strict';
  /* Reshoot replay dashboard. Offline: reads run.js / proof.js by script tag, makes no network request. */
  var Q = new URLSearchParams(location.search);
  var RECORD = Q.get('record') === '1';
  var REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches && !RECORD;
  var ANIM = !REDUCED;
  var DETAILS = Q.get('details') === '1';
  var CS = getComputedStyle(document.documentElement);
  function ms(n) { return parseFloat(CS.getPropertyValue(n)) || 0; }
  var TM = { micro: ms('--dur-micro'), short: ms('--dur-short'), long: ms('--dur-long'), ease: CS.getPropertyValue('--ease-out').trim() || 'ease-out' };
  function pop(n, delay) { if (!ANIM || !n.animate) return; n.animate([{ opacity: 0, transform: 'scale(.92)' }, { opacity: 1, transform: 'scale(1)' }], { duration: TM.short, delay: delay || 0, easing: TM.ease, fill: 'backwards' }); }
  function swapImg(n, src) { var old = n.getAttribute('src'); if (old === src) return; n.src = src; if (ANIM && old && old.indexOf('data:') !== 0 && n.animate) n.animate([{ opacity: 0 }, { opacity: 1 }], { duration: TM.short, easing: TM.ease }); }
  var RUN_DIR = Q.get('run');
  var PROOF_DIR = Q.has('proof') ? Q.get('proof') : 'runs/benchmark';
  var NS = 'http://www.w3.org/2000/svg';
  var $ = function (id) { return document.getElementById(id); };
  var scale = 1;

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
    var s = $('state'); s.hidden = false; clear(s); $('tabs').hidden = true;
    $('bar').style.visibility = 'hidden';
    if (kind === 'empty') {
      var art = new DOMParser().parseFromString('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 120" fill="none" stroke="currentColor" role="img" aria-label="An empty film strip with a playhead at the start"> <g stroke-width="1.25" opacity=".55"> <rect x="8" y="30" width="344" height="60" rx="2"/> <g id="h"><rect x="18" y="35" width="7" height="5" rx="1"/><rect x="18" y="80" width="7" height="5" rx="1"/></g> <use href="#h" x="30"/><use href="#h" x="60"/><use href="#h" x="90"/><use href="#h" x="120"/><use href="#h" x="150"/><use href="#h" x="180"/><use href="#h" x="210"/><use href="#h" x="240"/><use href="#h" x="270"/><use href="#h" x="300"/> </g> <g stroke-width="1" stroke-dasharray="3 4" opacity=".6"><rect x="40" y="46" width="84" height="28" rx="1"/><rect x="138" y="46" width="84" height="28" rx="1"/><rect x="236" y="46" width="84" height="28" rx="1"/></g> <g stroke-width="1" opacity=".5" stroke-linecap="round"><path d="M8 108h344"/><path d="M8 104v4M48 105v3M88 105v3M128 105v3M168 105v3M208 105v3M248 105v3M288 105v3M328 105v3M352 104v4"/></g> <path class="ph-move" d="M40 14v88" stroke-width="1.5" stroke-linecap="round" style="color:var(--color-accent)"/> <path class="ph-move" d="M35 10h10l-5 7z" fill="currentColor" stroke="none" style="color:var(--color-accent)"/></svg>', 'image/svg+xml').documentElement;
      art.setAttribute('class', 'empty-art'); s.appendChild(document.importNode(art, true));
      s.appendChild(el('h2', { 'class': 'tagline', text: 'Generate. Inspect. Reshoot.' }));
      s.appendChild(el('p', { text: 'No run is loaded yet.' }));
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
    function cap(x) { return x.charAt(0).toUpperCase() + x.slice(1); }
    function readable(type) { return type.toLowerCase().replace(/_/g, ' '); }

    /* ---- report card ---- */
    (function card() {
      var m = R.manifest, f = R.final, c = $('card'); clear(c);
      var sh = f.shipped_defects != null ? f.shipped_defects : lastRound.defects.length;
      var route = 'Route ' + m.route + (m.generated_clip_count ? ', ' + m.generated_clip_count + ' generated clips' : ', your footage') + (m.ablate && m.ablate.length ? ', ablated: ' + m.ablate.join(' ') : '') + (m.mode && m.mode !== 'full' ? ', mode ' + m.mode : '');
      c.appendChild(el('div', { 'class': 'brief' }, [el('b', { text: m.brief }), el('small', { 'class': 'sum', text: summaryText() }), el('small', { 'class': 'tech', text: route })]));
      function fig(label, valueNodes, note) { return el('div', { 'class': 'fig' }, [el('div', { 'class': 'fv' }, valueNodes), el('div', { 'class': 'fl', text: label + (note ? ', ' + note : '') })]); }
      c.appendChild(el('div', { 'class': 'figs tech' }, [
        fig('Score', [document.createTextNode(fmt(rounds[0].score, 2)), icon('i-arrow', 'ic ar'), document.createTextNode(fmt(lastRound.score, 2))]),
        fig('Defects shipped', [document.createTextNode(String(sh))], f.accepted ? f.accepted + ' accepted' : ''),
        fig('Cost', [document.createTextNode('$' + (m.total_cost_usd || 0).toFixed(2))], m.runtime_s ? Math.round(m.runtime_s) + ' s' : '')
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
      var sc = (v.score_before != null && v.score_after != null) ? '. Score ' + fmt(v.score_before, 2) + ' to ' + fmt(v.score_after, 2) + '.' : '.';
      return 'All scenes re-checked. Target ' + (v.target_improved ? 'improved' : 'not improved') + ', new defects: ' + nd + sc;
    }
    function decideText(t) { var d = t.decide; return d.decision + (d.rung ? ' ' + d.rung : '') + '. ' + d.reason; }
    var RUNG_PLAIN = { set_scrim: 'add a dark backing behind the text', flip_color: 'flip the text colour', shift_caption: 'move the caption inward', shrink_caption: 'make the caption smaller', trim_caption: 'shorten the caption', trim_segment: 'trim the bad section', reflow_caption: 'reflow the caption' };
    var DEFECT_PLAIN = { LOW_CONTRAST: 'The caption is hard to read against the footage.', MARGIN_CLIP: 'The caption sits too close to the edge.', TEXT_TOO_LONG: 'The caption is too long to read in time.', DEAD_FRAME: 'The footage looks frozen or black.' };
    function plainLines(t) {
      var d = t.decide, nd = (t.verify && t.verify.new_defects) || [];
      var look = DEFECT_PLAIN[t.defect] || ('Found a problem: ' + readable(t.defect) + '.');
      var plan = d.decision === 'accept' ? 'Leave it. The problem is marginal and a fix could hurt the shot.' : d.decision === 'escalate' ? 'Stop and ask a person.' : d.decision === 'reroll' ? 'Shoot this scene again.' : cap(RUNG_PLAIN[d.rung] || (d.rung || 'repair').replace(/_/g, ' ')) + '.';
      var fix = d.decision === 'accept' ? 'Nothing changed.' : d.decision === 'escalate' ? 'Nothing tried.' : 'Done.';
      var check = t.outcome === 'accepted' ? 'Counts as shipped.' : t.outcome === 'escalated' ? 'Needs human review.' : t.outcome === 'rolled_back' ? 'Re-checked every scene. It broke something else' + (nd.length ? ' (' + nd.join(', ') + ')' : '') + '.' : 'Re-checked every scene. Nothing else broke.';
      return [['Look', look], ['Plan', plan], ['Fix', fix], ['Check', check]];
    }
    function lineTexts(t) {
      if (!DETAILS) return plainLines(t);
      var d = defectFor(t);
      return [['observe', observeText(t, d)], ['decide', decideText(t)], ['act', actText(t)], ['verify', verifyText(t)]];
    }
    function outcomeNote(t) {
      if (t.outcome === 'rolled_back') return 'Reverted: ' + (RUNG_PLAIN[t.decide.rung] || (t.decide.rung || 'the repair').replace(/_/g, ' ')) + ' caused ' + ((t.verify && t.verify.new_defects || []).map(function (x) { var q = String(x).split('@'); return readable(q[0]) + (q[1] ? ' in ' + q[1] : ''); }).join(', ') || 'a new problem') + '.';
      if (t.outcome === 'committed') return 'Kept. Every scene was re-audited.';
      if (t.outcome === 'accepted') return 'Accepted. It counts as shipped.';
      if (t.outcome === 'escalated') return t.decide.reason;
      if (t.outcome === 'rerolled') return 'Scene rerolled.';
      return '';
    }

    /* ---- trace panel ---- */
    function renderTrace(animateLast) {
      var body = $('trace-body'); clear(body);
      if (typeTimer) { cancelAnimationFrame(typeTimer); typeTimer = null; }
      $('trace-sub').textContent = DETAILS ? traces.length + ' repair attempts, ' + (R.manifest.ablate && R.manifest.ablate.length ? 'ablated: ' + R.manifest.ablate.join(', ') : 'full harness') : '';
      if (pos === 0) { body.appendChild(el('p', { 'class': 'idle', text: 'Press Next step to start. Each press shows one step.' })); return; }
      var typedEl = null, typedText = '';
      traces.forEach(function (t, i) {
        var n = lines(i); if (n === 0) return;
        var chipCls = 'chip' + (t.decide.decision === 'accept' ? ' d-accept' : t.decide.decision === 'escalate' ? ' d-escalate' : '');
        var head = el('div', { 'class': 'tr-h' }, [
          el('span', { 'class': 'where' }, [el('span', { text: DETAILS ? 'Round ' + t.round : 'Step ' + (i + 1) + ' of ' + traces.length }), el('b', { text: DETAILS ? t.scene : t.scene.replace(/^s(\d+)$/i, 'Scene $1') }), el('span', { text: cap(readable(t.defect)) })]),
          el('span', { 'class': chipCls + ' tech', text: t.decide.decision })
        ]);
        if (t.injected) head.appendChild(el('span', { 'class': 'tag', text: 'injected' }));
        if (i < activeTrace() && n === 4 && OUTCOME_KIND[t.outcome]) head.appendChild(stamp(OUTCOME_KIND[t.outcome]));
        var compact = i < activeTrace() && n === 4;
        var blk = el('div', { 'class': 'tr' + (compact ? ' compact' : '') }, [head]);
        if (compact) { blk.setAttribute('tabindex', '0'); blk.setAttribute('role', 'button'); blk.setAttribute('aria-label', 'Show round ' + t.round + ' ' + t.scene + ' ' + t.defect); (function (ti2) { function jump() { stopPlay(); go(ti2 * 4 + 4, true); } blk.addEventListener('click', jump); blk.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); jump(); } }); })(i); }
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
          if (kind) { var sn = stamp(kind); out.appendChild(sn); if (animateLast && i === activeTrace()) pop(sn, TM.short); }
          out.appendChild(el('span', { 'class': 'note', text: outcomeNote(t) }));
          blk.appendChild(out);
        }
        body.appendChild(blk);
      });
      if (typedEl) {
        var L = typedText.length, dur = Math.min(TM.long, L * 7), t0 = null; typedEl.ty.textContent = ''; typedEl.rs.textContent = typedText;
        (function step(now) {
          if (t0 == null) t0 = now;
          var cc = Math.min(L, Math.round(L * Math.min(1, (now - t0) / dur)));
          typedEl.ty.textContent = typedText.slice(0, cc); typedEl.rs.textContent = typedText.slice(cc);
          typeTimer = cc < L ? requestAnimationFrame(step) : null;
        })(performance.now());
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
      if (!box) { var bst = stateOf(t.round, t.scene); box = bst && bst.caption_box ? bst.caption_box : { x: .06, y: .06, w: .88, h: .88 }; }
      var kind = 'fail', big, sub;
      if (n >= 4) kind = OUTCOME_KIND[t.outcome] || 'fail';
      if (kind === 'pass') { var aft = stateOf(lastRound.n, t.scene); if (aft && aft.caption_box) box = aft.caption_box; }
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

      var path = sv('path', { d: ringPath(box, t.scene + t.defect + t.round), 'class': 'mk-ring k-' + kind });
      g.appendChild(path);
      var len = path.getTotalLength();
      var lab = sv('g', {});
      var by = box.y * 1080, above = by > 190;
      var txt1 = sv('text', { x: 24, y: 78, 'class': 'mk-big', text: big });
      var txt2 = sv('text', { x: 24, y: 120, 'class': 'mk-sub', text: sub });
      var stm = STAMPS[kind];
      var stg = sv('g', { 'class': 'mk-pop c-' + kind });
      var ic = kind === 'pass' ? sv('path', { d: 'M30 152 L41 163 L60 140', 'class': 'mk-tick k-pass' }) : sv('use', { href: '#' + stm.icon, x: 24, y: 134, width: 34, height: 34 });
      var st = sv('text', { x: 70, y: 161, 'class': 'mk-word', text: stm.word });
      stg.appendChild(ic); stg.appendChild(st);
      var rect = sv('rect', { x: 0, y: 0, width: 300, height: 184, rx: 22, 'class': 'mk-box k-' + kind });
      lab.appendChild(rect); lab.appendChild(txt1); lab.appendChild(txt2); lab.appendChild(stg);
      g.appendChild(lab);
      var bb = txt1.getBBox(), w = Math.max(bb.width, txt2.getBBox().width, 220) + 48;
      rect.setAttribute('width', w);
      var lx = Math.max(24, Math.min(box.x * 1920, 1920 - w - 24));
      var ly = above ? by - 26 - 184 - 14 : (box.y + box.h) * 1080 + 40;
      ly = Math.max(16, Math.min(ly, 1080 - 184 - 16));
      lab.setAttribute('transform', 'translate(' + lx.toFixed(0) + ',' + ly.toFixed(0) + ')');

      if (animate && ANIM) {
        if (n === 1) {
          var sweep = 600, delay = Math.max(0, box.x * sweep);
          path.style.strokeDasharray = len; path.style.strokeDashoffset = len;
          var head = sv('rect', { x: 0, y: 0, width: 6, height: 1080, 'class': 'mk-head' }); g.appendChild(head);
          head.animate([{ transform: 'translateX(0px)', opacity: .9 }, { transform: 'translateX(1920px)', opacity: 0 }], { duration: sweep, easing: 'linear' }).onfinish = function () { if (head.parentNode) head.parentNode.removeChild(head); };
          var ra = path.animate([{ strokeDashoffset: len }, { strokeDashoffset: 0 }], { duration: TM.long, delay: delay, easing: TM.ease, fill: 'backwards' });
          ra.onfinish = function () { path.style.strokeDasharray = ''; path.style.strokeDashoffset = ''; };
          lab.animate([{ opacity: 0 }, { opacity: 1 }], { duration: TM.short, delay: delay + TM.long - TM.micro, easing: TM.ease, fill: 'backwards' });
          pop(stg, delay + TM.long);
        } else {
          path.animate([{ opacity: .3 }, { opacity: 1 }], { duration: TM.short, easing: TM.ease });
          lab.animate([{ opacity: 0 }, { opacity: 1 }], { duration: TM.short, easing: TM.ease, fill: 'backwards' });
          pop(stg, TM.micro);
          if (kind === 'pass') {
            var tl = ic.getTotalLength(); ic.style.strokeDasharray = tl;
            ic.animate([{ strokeDashoffset: tl }, { strokeDashoffset: 0 }], { duration: TM.short, delay: TM.short, easing: TM.ease, fill: 'backwards' }).onfinish = function () { ic.style.strokeDasharray = ''; };
          }
        }
      }
    }

    /* ---- timeline ruler ---- */
    (function buildTicks() {
      var t = $('ticks'); clear(t);
      for (var n = 0; n < N; n++) {
        (function (i) {
          var b = el('button', { 'class': 'tk' + (i % 4 === 0 ? ' major' : '') + (i % 4 === 3 ? ' end' : ''), 'aria-label': 'Go to line ' + (i + 1) }, [el('i')]);
          b.addEventListener('click', function () { stopPlay(); go(i + 1, true); });
          t.appendChild(b);
        })(n);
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
      var capText = fr.sa && fr.sa.caption;
      $('scene-title').innerHTML = ''; $('scene-title').appendChild(document.createTextNode('Scene ' + sid)); if (sc) $('scene-title').appendChild(el('span', { text: sc.script_line }));
      swapImg($('img-a'), img(fr.a)); swapImg($('img-b'), img(fr.b));
      var same = !fr.b || fr.a === fr.b;
      $('frame').classList.toggle('nosplit', same);
      $('lab-a').textContent = 'v' + fr.an + ' before'; $('lab-b').textContent = same ? '' : 'v' + fr.bn + ' after';
      $('frame').setAttribute('aria-label', 'Scene ' + sid + (capText ? ', caption: ' + capText : ''));
      var healed = false;
      traces.forEach(function (x, i) { if (x.scene === sid && x.outcome === 'committed' && lines(i) === 4 && i <= (ti < 0 ? -1 : ti)) healed = true; });
      var target = (!same && healed) ? 0 : 100;
      var justHealed = healed && forward && ti >= 0 && lines(ti) === 4 && traces[ti].outcome === 'committed';
      if (justHealed && ANIM) { setSplit(100); wipeTo(target); } else if (!(wipeAnim)) setSplit(target);
      drawMarks(t, t ? lines(ti) : 0, forward && t && (lines(ti) === 1 || lines(ti) === 4));
      renderStrip();
      renderTicks();
      renderTrace(forward);
      $('pos').textContent = 'line ' + pos + ' of ' + N;
      $('b-back').disabled = pos <= 0; $('b-next').disabled = pos >= N;
      $('b-play').lastChild.textContent = playTimer ? 'Pause' : 'Play';
    }
    function go(p, jump) {
      p = Math.max(0, Math.min(N, p)); var fwd = !jump && p === pos + 1;
      if (jump) { if (wipeAnim) { cancelAnimationFrame(wipeAnim); wipeAnim = null; } }
      pos = p; render(fwd);
    }
    function stopPlay() { if (playTimer) { clearInterval(playTimer); playTimer = null; document.body.classList.remove('playing'); $('b-play').lastChild.textContent = 'Play'; } }
    function togglePlay() {
      if (playTimer) { stopPlay(); return; }
      if (pos >= N) go(0, true);
      document.body.classList.add('playing');
      playTimer = setInterval(function () { if (pos >= N) { stopPlay(); return; } go(pos + 1); }, 1700);
      $('b-play').lastChild.textContent = 'Pause';
    }

    $('b-next').addEventListener('click', function () { stopPlay(); go(pos + 1); });
    $('b-back').addEventListener('click', function () { stopPlay(); go(pos - 1); });
    $('b-play').addEventListener('click', togglePlay);
    function setDetails(v) {
      DETAILS = v; document.body.classList.toggle('details', v); $('b-detail').setAttribute('aria-pressed', String(v)); render(false);
      try { var u = new URL(location.href); if (v) u.searchParams.set('details', '1'); else u.searchParams.delete('details'); history.replaceState(null, '', u); } catch (ignored) { /* file:// may refuse */ }
    }
    $('b-detail').addEventListener('click', function () { setDetails(!DETAILS); });
    if (DETAILS) { document.body.classList.add('details'); $('b-detail').setAttribute('aria-pressed', 'true'); }

    /* split dragging and keyboard on the slider */
    var drag = false;
    function splitFromEvent(e) { var r = $('frame').getBoundingClientRect(); setSplit((e.clientX - r.left) / r.width * 100); }
    $('divider').addEventListener('pointerdown', function (e) { e.preventDefault(); drag = true; });
    window.addEventListener('pointermove', function (e) { if (drag) splitFromEvent(e); });
    window.addEventListener('pointerup', function () { drag = false; });
    window.addEventListener('pointercancel', function () { drag = false; });
    $('divider').addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.stopPropagation(); e.preventDefault(); setSplit(split + (e.key === 'ArrowLeft' ? -5 : 5)); }
    });

    /* tabs */
    function summaryText() {
      var found = rounds[0].defects.length, kept = 0, asis = 0, esc = 0, undone = 0;
      traces.forEach(function (t) { if (t.outcome === 'committed') kept++; else if (t.outcome === 'accepted') asis++; else if (t.outcome === 'escalated') esc++; else if (t.outcome === 'rolled_back') undone++; });
      if (!found) return 'Nothing needed fixing.';
      var parts = ['Found ' + found + (found === 1 ? ' problem' : ' problems') + '.'];
      if (kept) parts.push('Fixed ' + kept + '.');
      if (asis) parts.push('Left ' + asis + ' as is.');
      if (esc) parts.push(esc + ' needs a person.');
      if (undone) parts.push(undone + (undone === 1 ? ' fix was undone' : ' fixes were undone') + ' because it broke something else.');
      return parts.join(' ');
    }
    function buildHome() {
      var hm = $('home'); clear(hm);
      var m = R.manifest;
      var found = rounds[0].defects.length;
      var kept = 0, reverted = 0, accepted = 0, escalated = 0, injected = 0;
      traces.forEach(function (t) { if (t.outcome === 'committed') kept++; else if (t.outcome === 'rolled_back') reverted++; else if (t.outcome === 'accepted') accepted++; else if (t.outcome === 'escalated') escalated++; if (t.injected) injected++; });
      /* floating before and after frames from this run: first scene that was repaired and kept */
      var hero = null; traces.forEach(function (t) { if (!hero && t.outcome === 'committed') hero = t; });
      function card(cls, src, label, kind) {
        if (!src) return null;
        var c = el('div', { 'class': 'float ' + cls, 'aria-hidden': 'true' }, [el('img', { src: img(src), alt: '' })]);
        var tag = el('span', { 'class': 'ft' }, [el('span', { text: label })]); if (kind) tag.appendChild(stamp(kind)); c.appendChild(tag);
        return c;
      }
      if (hero) {
        var fr = framesFor(hero.scene, hero.round);
        [card('f1', fr.a, 'Before', 'fail'), card('f2', fr.b, 'After', 'pass')].forEach(function (c) { if (c) hm.appendChild(c); });
        var other = scenes.filter(function (sc) { return sc.id !== hero.scene && sc.thumb; });
        var o1 = other[0] && card('f3', other[0].thumb, other[0].id, null), o2 = other[1] && card('f4', other[1].thumb, other[1].id, null);
        [o1, o2].forEach(function (c) { if (c) hm.appendChild(c); });
      } else {
        scenes.slice(0, 4).forEach(function (sc, i) { var c = card('f' + (i + 1), sc.thumb, sc.id, null); if (c) hm.appendChild(c); });
      }
      var mid = el('div', { 'class': 'mid' });
      mid.appendChild(el('h1', { text: 'Reshoot checks and fixes your video.' }));
      mid.appendChild(el('p', { 'class': 'lead2', text: 'It measures every scene, repairs only what is broken, and keeps a fix only if everything else still passes.' }));
      var box = el('div', { 'class': 'promptbox' }, [el('div', { 'class': 'pl2', text: 'This run' }), el('div', { 'class': 'pt', text: m.brief })]);
      var go1 = el('button', { 'class': 'cta', id: 'b-watch' }, [icon('i-play', 'ic'), document.createTextNode('Watch it work')]);
      var row = el('div', { 'class': 'prow' }, [el('span', { 'class': 'pmeta', text: m.route === 'G' ? 'Using generated clips' : 'Using your footage' }), go1]);
      box.appendChild(row); mid.appendChild(box);
      mid.appendChild(el('div', { 'class': 'steps' }, ['1 Look at every scene', '2 Decide what to do', '3 Fix one thing', '4 Check everything again'].map(function (x) { return el('span', { 'class': 'step', text: x }); })));
      mid.appendChild(el('p', { 'class': 'sumline', text: summaryText() }));
      if (injected) mid.appendChild(el('p', { 'class': 'inj tech', text: injected + ' of the steps are labelled injected test cases, built on purpose to exercise the safety check.' }));
      if (P) { var pl = el('button', { 'class': 'link', id: 'b-proofgo', text: 'See the results' }); mid.appendChild(pl); }
      hm.appendChild(mid);
      go1.addEventListener('click', function () { showTab('run'); go(0, true); if (ANIM && !RECORD) togglePlay(); });
      if (P) $('b-proofgo').addEventListener('click', function () { showTab('proof'); });
    }
    function showTab(name) {
      var isProof = name === 'proof' && !!P, isHome = name === 'home';
      $('home').hidden = !isHome; $('run').hidden = isHome || isProof; $('proof').hidden = !isProof; $('card').hidden = isHome || isProof;
      $('tab-home').setAttribute('aria-selected', String(isHome)); $('tab-run').setAttribute('aria-selected', String(!isHome && !isProof)); $('tab-proof').setAttribute('aria-selected', String(isProof));
      $('bar').style.visibility = ((isProof || isHome) && !RECORD) ? 'hidden' : '';
      hideTip();
      if (isHome) stopPlay();
      try { var u = new URL(location.href); if (isProof) u.searchParams.set('tab', 'proof'); else if (isHome) u.searchParams.delete('tab'); else u.searchParams.set('tab', 'run'); history.replaceState(null, '', u); } catch (ignored) { /* file:// may refuse */ }
    }
    $('tab-home').addEventListener('click', function () { showTab('home'); });
    $('tab-run').addEventListener('click', function () { showTab('run'); });
    $('tab-proof').addEventListener('click', function () { showTab('proof'); });

    document.addEventListener('keydown', function (e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      var tag = (e.target && e.target.tagName) || '';
      if (e.key === '1') { showTab('home'); return; }
      if (e.key === '2') { showTab('run'); return; }
      if (e.key === '3') { showTab('proof'); return; }
      if (e.key === 'd' || e.key === 'D') { setDetails(!DETAILS); return; }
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
    buildHome();
    var wantTab = Q.get('tab') || ((RECORD || Q.get('step')) ? 'run' : 'home');
    showTab(wantTab);
    window.__reshoot = { go: go, N: N };
    /* live: the story replays itself on open, unless recording, reduced motion, a fixed step, or play=0 */
    if (!RECORD && ANIM && Q.get('play') === '1' && wantTab === 'run' && N > 0) { setTimeout(function () { if (pos === 0 && !playTimer) togglePlay(); }, 1200); }
  }

  /* =====================================================================
     PROOF VIEW
     ===================================================================== */
  function buildProof(P) {
    var root = $('proof'); clear(root);
    var left = el('div', { 'class': 'left' }), right = el('div', { 'class': 'col charts' });
    root.appendChild(left); root.appendChild(right);

    var c1h = (P.arms || []).filter(function (a) { return a.arm === 'C1'; })[0], c2h = (P.arms || []).filter(function (a) { return a.arm === 'C2'; })[0];
    if (c1h && c2h) left.appendChild(el('p', { 'class': 'headline', text: 'Checking each repair before keeping it: ' + c1h.shipped_defects + ' defects shipped without the check, ' + c2h.shipped_defects + ' with it.' }));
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
      cs.p.classList.add('tech'); left.appendChild(cs.p);
    }
    if (P.survey) {
      var sv0 = panel('Who is hurt', P.survey.n_replied + ' of ' + P.survey.n_asked + ' people asked replied.');
      (P.survey.quotes || []).slice(0, 2).forEach(function (q) { sv0.body.appendChild(el('p', { 'class': 'quote', text: '"' + q.text + '" (' + q.who + ')' })); });
      sv0.p.classList.add('tech'); left.appendChild(sv0.p);
    }
    left.appendChild(el('p', { 'class': 'note tech', text: (P.fixture ? 'Placeholder numbers, not results. ' : '') + P.source.engine + ' engine, ' + P.source.n_clips.dev + ' dev and ' + P.source.n_clips.test + ' test clips' + (P.thresholds_frozen ? ', thresholds frozen.' : ', thresholds not frozen.') }));

    /* severity chart */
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
      var lg = el('div', { 'class': 'legend' }); dets.forEach(function (d, i) { lg.appendChild(el('span', {}, [el('i', { 'class': 'bg' + (i % 4 + 1) }), d])); }); b.appendChild(lg);
      var W = 940, H = 270, L = 56, Rr = 170, T = 14, B = 40, pw = W - L - Rr, ph = H - T - B;
      var s = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'Severity curve: share of faults caught per detector' });
      var xs = function (l) { return L + (levels.length === 1 ? pw / 2 : (levels.indexOf(l)) / (levels.length - 1) * pw); }, ys = function (v) { return T + (1 - v) * ph; };
      [0, .25, .5, .75, 1].forEach(function (v) {
        s.appendChild(sv('line', { x1: L, x2: L + pw, y1: ys(v), y2: ys(v), 'class': 'grid-line' }));
        s.appendChild(sv('text', { x: L - 10, y: ys(v) + 5, 'text-anchor': 'end', 'class': 'dim mono', text: pct(v) }));
      });
      levels.forEach(function (l) { s.appendChild(sv('text', { x: xs(l), y: H - 12, 'text-anchor': 'middle', 'class': 'dim', text: 'Severity ' + l })); });
      var labelYs = [];
      dets.forEach(function (d, i) {
        var pts = levels.map(function (l) { var r = sevRow(d, l); return r && r.share_caught != null ? [xs(l), ys(r.share_caught), r] : null; }).filter(Boolean);
        if (!pts.length) return; var n4 = i % 4 + 1;
        s.appendChild(sv('path', { d: 'M' + pts.map(function (p) { return p[0] + ' ' + p[1]; }).join(' L'), fill: 'none', 'class': 'sv' + n4, 'stroke-width': 2.5, 'stroke-linejoin': 'round' }));
        pts.forEach(function (p) { s.appendChild(sv('circle', { cx: p[0], cy: p[1], r: 5, 'class': 'pt fv' + n4 })); });
        var lp = pts[pts.length - 1];
        var ly = lp[1] + 5; for (var q = 0; q < 12; q++) { var clash = labelYs.some(function (v) { return Math.abs(v - ly) < 22; }); if (!clash) break; ly += 22; }
        labelYs.push(ly);
        s.appendChild(sv('text', { x: lp[0] + 14, y: ly, text: d }));
      });
      var cross = sv('line', { y1: T, y2: T + ph, 'class': 'cross', opacity: 0 }); s.appendChild(cross);
      levels.forEach(function (l, li) {
        var x0 = li === 0 ? L - 20 : (xs(levels[li - 1]) + xs(l)) / 2, x1 = li === levels.length - 1 ? L + pw + 20 : (xs(l) + xs(levels[li + 1])) / 2;
        var hit = sv('rect', { x: x0, y: T, width: x1 - x0, height: ph, fill: 'transparent', tabindex: 0, 'aria-label': 'Severity ' + l });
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
        var y = T + i * rowH, emph = a.arm === 'C1' || a.arm === 'C2', fcls = emph ? 'fv1' : 'bar-base';
        var w = a.shipped_defects / max * pw, wa = a.accepted_defects / max * pw;
        s.appendChild(sv('text', { x: 0, y: y + 26, 'font-weight': emph ? 700 : 400, text: a.arm + ' ' + a.label }));
        s.appendChild(sv('text', { x: 0, y: y + 48, 'class': 'dim', text: 'n = ' + a.n_runs + ' runs, wrongly changed ' + a.wrongly_changed }));
        var g = sv('g', {});
        if (w - wa > 0) g.appendChild(sv('path', { d: 'M' + L + ' ' + (y + 8) + 'H' + (L + w - wa - (wa > 0 ? 2 : 0)) + 'V' + (y + 40) + 'H' + L + 'Z', 'class': fcls }));
        if (wa > 0) g.appendChild(sv('rect', { x: L + w - wa, y: y + 8, width: wa, height: 32, 'class': 'accepted-bar' }));
        if (w === 0) g.appendChild(sv('rect', { x: L, y: y + 8, width: 3, height: 32, 'class': fcls }));
        s.appendChild(g);
        s.appendChild(sv('text', { x: L + Math.max(w, 3) + 12, y: y + 31, 'font-size': 22, 'font-weight': 700, 'class': 'dim', text: String(a.shipped_defects) }));
        var tip = a.arm + ' ' + a.label + '\nshipped ' + a.shipped_defects + ' (accepted ' + a.accepted_defects + ')\nn = ' + a.n_runs + ' runs\nwrongly changed ' + a.wrongly_changed + '\nrepairs: ' + a.repairs_attempted + ' tried, ' + a.repairs_committed + ' kept, ' + a.repairs_rolled_back + ' rolled back, ' + a.escalated + ' escalated';
        var hit = sv('rect', { x: 0, y: y, width: W, height: rowH - 4, fill: 'transparent', tabindex: 0, 'aria-label': tip.replace(/\n/g, '. ') });
        hit.addEventListener('pointermove', function (e) { showTip(e, tip); }); hit.addEventListener('pointerleave', hideTip);
        s.appendChild(hit);
      });
      var c1 = arms.filter(function (a) { return a.arm === 'C1'; })[0], c2 = arms.filter(function (a) { return a.arm === 'C2'; })[0];
      if (c1 && c2) s.appendChild(sv('text', { x: 0, y: H - 6, 'class': 'dim', text: 'Same harness, verification on or off: C1 shipped ' + c1.shipped_defects + ', C2 shipped ' + c2.shipped_defects + '.' }));
      b.appendChild(s);
      b.insertBefore(el('div', { 'class': 'legend' }, [el('span', {}, [el('i', { 'class': 'bg1' }), 'Ablation pair (C1, C2)']), el('span', {}, [el('i', { 'class': 'bg-base' }), 'Baselines (A, B)']), el('span', {}, [el('i', { 'class': 'bg-hatch' }), 'Accepted, still shipped'])]), s);
    }
    drawArms('chart');
  }
})();
