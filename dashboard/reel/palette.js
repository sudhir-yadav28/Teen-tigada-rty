/* Reelsmith palette: dominant colours via vendored colorthief (global ColorThief). */
(function (global) {
  'use strict';
  var Reel = global.Reel = global.Reel || {};
  function hex(c) {
    var a = Array.isArray(c) ? c : (typeof c.rgb === 'function' ? (function (o) { return [o.r, o.g, o.b]; })(c.rgb()) : [c._r, c._g, c._b]);
    return '#' + a.map(function (v) { return ('0' + Math.round(v).toString(16)).slice(-2); }).join('');
  }
  function fromImage(src, n) {
    n = n || 5;
    if (typeof ImageBitmap !== 'undefined' && src instanceof ImageBitmap || (typeof OffscreenCanvas !== 'undefined' && src instanceof OffscreenCanvas)) {
      var c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
      c.getContext('2d').drawImage(src, 0, 0); src = c;
    }
    var p = ColorThief.getPaletteSync(src, { colorCount: Math.max(2, n) });
    p = (p || []).slice();
    p.sort(function (a, b) { return (b.population || 0) - (a.population || 0); });
    return p.slice(0, n).map(hex);
  }
  Reel.palette = { fromImage: fromImage };
})(typeof window !== 'undefined' ? window : this);
