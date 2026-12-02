(function () {
  'use strict';
  /* Top bar polish: step states, progress meter, AI status chip, restart dialog. Purely presentational: it reads the rail, never changes wizard state. */
  var DESC = [
    'Pick the kind of reel you want to make.',
    'Write the hook, the beats and the payoff.',
    'Freeze the story before you style it.',
    'Choose a colour grade and a font.',
    'Search for reference images that match the look.',
    'Arrange and caption each scene.',
    'Match the cuts to the beat of the music.',
    'Write the caption and the hashtags.',
    'Render the reel and download it.'
  ];
  var $ = function (id) { return document.getElementById(id); };
  var rail = $('rail');
  if (!rail) return;

  function decorate() {
    var btns = rail.querySelectorAll('button'), total = btns.length, cur = -1, done = 0, i, b, st, name;
    for (i = 0; i < total; i++) {
      b = btns[i]; name = b.getAttribute('data-name') || b.textContent;
      if (b.getAttribute('aria-current') === 'step') { cur = i; st = 'active'; }
      else if (b.className.indexOf('done') !== -1) { st = 'done'; done++; }
      else st = 'blocked';
      b.setAttribute('data-name', name); b.setAttribute('data-n', String(i + 1)); b.setAttribute('data-state', st);
      b.setAttribute('title', DESC[i] || '');
      b.setAttribute('aria-label', name + ', step ' + (i + 1) + ' of ' + total + ', ' + (st === 'done' ? 'approved' : st === 'active' ? 'current' : 'locked'));
    }
    var fill = $('progress-fill'), bar = $('progress');
    if (fill) fill.style.width = (total ? Math.round(done / total * 100) : 0) + '%';
    if (bar) { bar.setAttribute('aria-valuemax', String(total)); bar.setAttribute('aria-valuenow', String(done)); bar.setAttribute('aria-valuetext', done + ' of ' + total + ' steps approved'); }
    if ($('progress-text')) $('progress-text').textContent = done + ' of ' + total + ' approved';
    if ($('step-desc') && cur >= 0) $('step-desc').textContent = 'Step ' + (cur + 1) + ' of ' + total + ': ' + btns[cur].getAttribute('data-name') + '. ' + (DESC[cur] || '');
  }
  if (window.MutationObserver) new window.MutationObserver(decorate).observe(rail, { childList: true });
  decorate();

  /* AI status chip */
  function drawChip() {
    var chip = $('ai-chip'), txt = $('ai-chip-text'), s = { up: false, llm: false, model: '' };
    try { if (window.Reel && window.Reel.ai && window.Reel.ai.status) s = window.Reel.ai.status() || s; } catch (err) { s = { up: false, llm: false, model: String(err && err.message || "") }; }
    if (!chip || !txt) return;
    if (s.up && s.llm) { chip.setAttribute('data-state', 'on'); txt.textContent = 'AI: Groq' + (s.model ? ' ' + s.model : ''); }
    else if (s.up) { chip.setAttribute('data-state', 'tips'); txt.textContent = 'AI: built-in tips'; }
    else { chip.setAttribute('data-state', 'off'); txt.textContent = 'AI: offline'; }
    chip.setAttribute('title', txt.textContent);
  }
  drawChip();
  if (window.Reel && window.Reel.ai && window.Reel.ai.onChange) window.Reel.ai.onChange(drawChip);

  /* Restart with an in-page dialog */
  var dlg = $('restart-dlg'), open = $('b-restart');
  if (dlg && open) {
    open.addEventListener('click', function () { if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', ''); });
    $('restart-no').addEventListener('click', function () { if (dlg.close) dlg.close(); else dlg.removeAttribute('open'); open.focus(); });
    $('restart-yes').addEventListener('click', function () { window.location.reload(); });
    dlg.addEventListener('keydown', function (e) { if (e.key === 'Escape') e.stopPropagation(); });
    dlg.addEventListener('click', function (e) { if (e.target === dlg && dlg.close) dlg.close(); });
  }
})();
