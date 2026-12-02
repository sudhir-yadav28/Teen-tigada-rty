/* Reelsmith AI helper. The model proposes typed JSON; the CALLER's validator (plain code) disposes.
   Bounded loop: propose, validate, send the failures back, at most 3 tries.
   Route 1 (default): the local coach server (server/coach, Groq). The key lives only in that server's .env, never in the page.
   Route 2 (fallback): the creator's own Anthropic key kept in this browser's localStorage. */
(function (global) {
  'use strict';
  var Reel = global.Reel = global.Reel || {};
  var MODEL = 'claude-sonnet-5-5', URL_API = 'https://api.anthropic.com/v1/messages', KEY = 'reelsmith_api_key';

  function key() { try { return global.localStorage.getItem(KEY) || ''; } catch (ignored) { return ''; } }
  function setKey(k) { try { if (k) { global.localStorage.setItem(KEY, k); } else { global.localStorage.removeItem(KEY); } } catch (ignored) { /* storage blocked */ } }
  var LOCAL = (global.REELSMITH_COACH_URL || 'http://127.0.0.1:8787'), state = { up: false, llm: false, model: '' }, listeners = [];
  function hasKey() { return (state.up && state.llm) || key().length > 10; }
  function notify() { listeners.forEach(function (f) { try { f(); } catch (ignored) { /* listener failed */ } }); }
  // probe(): is the local coach server running, and does it hold a key? Never throws.
  function probe() {
    var ctl = typeof AbortController === 'function' ? new AbortController() : null, t = ctl ? setTimeout(function () { ctl.abort(); }, 1500) : 0;
    return global.fetch(LOCAL + '/api/health', ctl ? { signal: ctl.signal } : {}).then(function (r) { return r.json(); }).then(function (j) {
      var was = state.up + '|' + state.llm; state.up = !!(j && j.ok); state.llm = !!(j && j.llm); state.model = (j && j.models && j.models[0]) || '';
      if (was !== state.up + '|' + state.llm) { notify(); } return state;
    }, function () { var was = state.up; state.up = false; state.llm = false; if (was) { notify(); } return state; }).then(function (x) { clearTimeout(t); return x; });
  }
  // coach(view) -> Promise<reply|null>. reply = {tip, suggestions[{id,label,why,field,target,value,source}], source:'ai'|'built-in', model?, note?}
  function coach(view) {
    return global.fetch(LOCAL + '/api/coach', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(view) })
      .then(function (r) { return r.ok ? r.json() : null; }, function () { state.up = false; return null; });
  }

  function callLocal(system, user, maxTokens) {
    return global.fetch(LOCAL + '/api/complete', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ system: system, user: user, maxTokens: maxTokens || 700 }) })
      .then(function (r) {
        if (r.status === 429) { throw new Error('The AI service answered 429 (too many requests, wait a moment).'); }
        if (r.status === 503) { throw new Error('The key was rejected (AI is off on the server).'); }
        if (!r.ok) { throw new Error('The AI service answered ' + r.status + '.'); }
        return r.json();
      }).then(function (j) { return String(j.text || ''); });
  }
  function call(system, user, maxTokens) {
    if (state.up && state.llm) { return callLocal(system, user, maxTokens); }
    return global.fetch(URL_API, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': key(), 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
      body: JSON.stringify({ model: MODEL, max_tokens: maxTokens || 700, system: system, messages: [{ role: 'user', content: user }] })
    }).then(function (r) {
      if (!r.ok) { throw new Error(r.status === 401 ? 'The key was rejected (401).' : 'The AI service answered ' + r.status + '.'); }
      return r.json();
    }).then(function (j) { return (j.content || []).map(function (c) { return c.text || ''; }).join(''); });
  }
  function parseJson(text) { var m = String(text).match(/\{[\s\S]*\}/); if (!m) { throw new Error('The answer had no JSON.'); } return JSON.parse(m[0]); }

  // propose({system,user,validate(data)->{ok,problems[]},maxTries}) -> Promise<{ok,data,tries[],source:'ai'}>
  function propose(o) {
    var max = o.maxTries || 3, tries = [], feedback = '';
    function attempt(i) {
      if (i >= max) { return Promise.resolve({ ok: false, tries: tries, source: 'ai' }); }
      var ask = o.user + (feedback ? '\n\nYour last answer failed these checks. Fix them and answer again with JSON only:\n' + feedback : '');
      return call(o.system, ask, o.maxTokens).then(function (text) {
        var data = parseJson(text), v = o.validate(data);
        tries.push({ ok: v.ok, problems: v.problems || [] });
        if (v.ok) { return { ok: true, data: data, tries: tries, source: 'ai' }; }
        feedback = (v.problems || []).join('\n'); return attempt(i + 1);
      }, function (e) {
        tries.push({ ok: false, problems: [String(e.message || e)] });
        if (/rejected|answered 4|answered 5|Failed to fetch/i.test(String(e.message || e)) && !/JSON/.test(String(e.message))) { return { ok: false, tries: tries, source: 'ai', error: String(e.message || e) }; }
        feedback = 'Answer with valid JSON only.'; return attempt(i + 1);
      });
    }
    return attempt(0);
  }
  // chat(system,user) -> Promise<string>: free text, no gate (labelled as advice in the UI)
  function chat(system, user) { return call(system, user, 400); }

  // Runs the repo's real harness loop (gate, patch, re-gate, commit or roll back) on the server. No AI key needed.
  function harness(reel) {
    return global.fetch(LOCAL + '/api/harness', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(reel) })
      .then(function (r) { return r.json().then(function (j) { return r.ok ? j : { ok: false, error: j.error || ('answered ' + r.status) }; }); })
      .catch(function () { return { ok: false, error: 'Local server is not running. Start it with: npm run reelsmith' }; });
  }

  Reel.ai = { MODEL: MODEL, harness: harness, hasKey: hasKey, setKey: setKey, propose: propose, chat: chat, probe: probe, coach: coach, status: function () { return state; }, onChange: function (f) { listeners.push(f); } };
  probe();
})(window);
