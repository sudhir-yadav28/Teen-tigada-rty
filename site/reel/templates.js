/* Reelsmith templates: clean plates (no caption) + drawCaption. Logical stage 1080x1920. */
(function (global) {
  'use strict';
  var Reel = global.Reel = global.Reel || {};
  var W = 1080, H = 1920;
  var FALLBACK_PALETTE = ['#1c2333', '#3b4a6b', '#9fb4d6'];

  function seedFrom(str) {
    var h = 1779033703 ^ String(str).length;
    for (var i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
    return function () { // mulberry32 seeded from hash
      h = (h + 0x6D2B79F5) | 0; var t = Math.imul(h ^ (h >>> 15), 1 | h);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function pal(props, vibe) {
    var p = (props && props.palette) || (vibe && vibe.palette) || FALLBACK_PALETTE;
    return p.length >= 3 ? p : p.concat(FALLBACK_PALETTE).slice(0, 3);
  }
  function fontFam(vibe) { return (vibe && vibe.font ? vibe.font + ', ' : '') + 'system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif'; }

  function gradientBg(ctx, c0, c1, angle) {
    var a = angle || 0.35, cx = W / 2, cy = H / 2, L = H * 0.6;
    var g = ctx.createLinearGradient(cx - Math.sin(a) * L, cy - Math.cos(a) * L, cx + Math.sin(a) * L, cy + Math.cos(a) * L);
    g.addColorStop(0, c0); g.addColorStop(1, c1);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  function softShape(ctx, x, y, r, color, alpha) {
    var g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = alpha; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
  }
  function srcSize(img) {
    return { w: img.videoWidth || img.naturalWidth || img.displayWidth || img.width, h: img.videoHeight || img.naturalHeight || img.displayHeight || img.height };
  }
  function drawCover(ctx, img, zoom, panX, panY) {
    var s = srcSize(img); if (!s.w || !s.h) return false;
    var sc = Math.max(W / s.w, H / s.h) * (zoom || 1), dw = s.w * sc, dh = s.h * sc;
    var ox = (W - dw) / 2 + (panX || 0), oy = (H - dh) / 2 + (panY || 0);
    ctx.drawImage(img, ox, oy, dw, dh); return true;
  }
  function seedOf(props) { return String(props.seed != null ? props.seed : props.id != null ? props.id : 'scene'); }

  var templates = {
    gradient_shapes: {
      draw: function (ctx, props, vibe, t) {
        var P = pal(props, vibe), rnd = seedFrom(seedOf(props));
        gradientBg(ctx, P[0], P[1], 0.2 + rnd() * 0.5);
        var drift = (t || 0);
        for (var i = 0; i < 5; i++) {
          var x = rnd() * W, y = rnd() * H, r = 260 + rnd() * 420, c = P[(i % 2) + 1], a = 0.25 + rnd() * 0.3;
          softShape(ctx, x + Math.sin(drift * 2 + i) * 20, y + Math.cos(drift * 2 + i) * 20, r, c, a);
        }
        softShape(ctx, W * (0.2 + rnd() * 0.6), H * (0.15 + rnd() * 0.2), 420, P[2], 0.35);
      }
    },
    image_zoom: {
      draw: function (ctx, props, vibe, t) {
        var P = pal(props, vibe); ctx.fillStyle = P[0]; ctx.fillRect(0, 0, W, H);
        var img = props.image || props.src;
        if (img) drawCover(ctx, img, 1 + 0.15 * Math.max(0, Math.min(1, t || 0)), 0, 0);
        else templates.gradient_shapes.draw(ctx, props, vibe, t);
      }
    },
    footage_frame: {
      draw: function (ctx, props, vibe, t) {
        var P = pal(props, vibe); ctx.fillStyle = P[0]; ctx.fillRect(0, 0, W, H);
        var f = props.frame || props.image || props.video;
        if (!(f && drawCover(ctx, f, 1, 0, 0))) templates.gradient_shapes.draw(ctx, props, vibe, t);
      }
    },
    big_number: {
      draw: function (ctx, props, vibe, t) {
        var P = pal(props, vibe); templates.gradient_shapes.draw(ctx, props, vibe, t);
        var txt = props.number != null ? String(props.number) : '';
        if (!txt) return;
        var px = props.number_px || 420, fam = fontFam(vibe);
        ctx.font = '800 ' + px + 'px ' + fam;
        var w = ctx.measureText(txt).width; if (w > W * 0.9) { px = Math.floor(px * W * 0.9 / w); ctx.font = '800 ' + px + 'px ' + fam; }
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = props.number_color || '#ffffff'; ctx.shadowColor = 'rgba(0,0,0,0.3)'; ctx.shadowBlur = 40;
        ctx.fillText(txt, W / 2, H * 0.4); ctx.shadowBlur = 0; ctx.shadowColor = 'transparent';
        if (props.label) {
          ctx.font = '600 ' + Math.round(px * 0.18) + 'px ' + fam; ctx.fillStyle = props.label_color || 'rgba(255,255,255,0.85)';
          ctx.fillText(String(props.label), W / 2, H * 0.4 + px * 0.62);
        }
      }
    },
    split_text: {
      draw: function (ctx, props, vibe, t) {
        var P = pal(props, vibe), fam = fontFam(vibe);
        ctx.fillStyle = P[0]; ctx.fillRect(0, 0, W, H / 2);
        ctx.fillStyle = P[1]; ctx.fillRect(0, H / 2, W, H / 2);
        ctx.fillStyle = P[2]; ctx.fillRect(0, H / 2 - 6, W, 12);
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = props.split_color || '#ffffff';
        var parts = [[props.top, H * 0.25], [props.bottom, H * 0.75]];
        for (var i = 0; i < 2; i++) if (parts[i][0]) {
          var px = props.split_px || 110; ctx.font = '800 ' + px + 'px ' + fam;
          wrapLines(ctx, String(parts[i][0]), W * 0.8).forEach(function (ln, k, arr) {
            ctx.fillText(ln, W / 2, parts[i][1] + (k - (arr.length - 1) / 2) * px * 1.15);
          });
        }
      }
    }
  };

  function wrapLines(ctx, text, maxW) {
    var out = [];
    String(text).split('\n').forEach(function (para) {
      var words = para.split(/\s+/).filter(Boolean), line = '';
      if (!words.length) { out.push(''); return; }
      words.forEach(function (w) {
        var test = line ? line + ' ' + w : w;
        if (line && ctx.measureText(test).width > maxW) { out.push(line); line = w; } else line = test;
      });
      out.push(line);
    });
    return out;
  }

  // props: {text,x,y,w,h (0..1),font_px,color,scrim(alpha),align,weight}
  function drawCaption(ctx, props, vibe, t) {
    if (!props || !props.text) return;
    var bx = (props.x != null ? props.x : 0.08) * W, by = (props.y != null ? props.y : 0.7) * H,
      bw = (props.w != null ? props.w : 0.84) * W, bh = (props.h != null ? props.h : 0.2) * H;
    var px = props.font_px || 64, fam = fontFam(vibe), wt = props.weight || (vibe && vibe.weight) || 700;
    var lines, lh, pad = 28;
    ctx.save();
    for (var tries = 0; tries < 24; tries++) {
      ctx.font = wt + ' ' + px + 'px ' + fam; lh = px * 1.22;
      lines = wrapLines(ctx, props.text, bw - pad * 2);
      if (lines.length * lh <= bh - pad * 2 || px <= 18) break;
      px = Math.floor(px * 0.93);
    }
    if (props.scrim > 0) { ctx.fillStyle = 'rgba(0,0,0,' + Math.min(1, props.scrim) + ')'; ctx.fillRect(bx, by, bw, bh); }
    var align = props.align || 'center';
    ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillStyle = props.color || '#ffffff';
    if (!(props.scrim > 0)) { ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 3; }
    var tx = align === 'left' ? bx + pad : align === 'right' ? bx + bw - pad : bx + bw / 2;
    var y0 = by + bh / 2 - (lines.length - 1) * lh / 2;
    lines.forEach(function (ln, i) { ctx.fillText(ln, tx, y0 + i * lh); });
    ctx.restore();
  }

  Reel.templates = {
    STAGE_W: W, STAGE_H: H, list: Object.keys(templates), byName: templates,
    gradient_shapes: templates.gradient_shapes, image_zoom: templates.image_zoom,
    footage_frame: templates.footage_frame, big_number: templates.big_number, split_text: templates.split_text,
    drawCaption: drawCaption, seedFrom: seedFrom
  };
})(window);
