/* Reelsmith MP4 export: WebCodecs VideoEncoder + vendored mp4-muxer (global Mp4Muxer). */
(function (global) {
  'use strict';
  var Reel = global.Reel = global.Reel || {};
  var MSG = 'MP4 export needs a Chromium browser with WebCodecs';
  var CODECS = ['avc1.640033', 'avc1.64002A', 'avc1.4D0033', 'avc1.42001F']; // high 5.1/4.2, main, baseline

  function supported() {
    return typeof global.VideoEncoder === 'function' && typeof global.VideoFrame === 'function' && !!global.Mp4Muxer;
  }
  async function pickConfig(w, h, fps, bitrate) {
    for (var i = 0; i < CODECS.length; i++) {
      var cfg = { codec: CODECS[i], width: w, height: h, bitrate: bitrate, framerate: fps, avc: { format: 'avc' } };
      try { var r = await VideoEncoder.isConfigSupported(cfg); if (r && r.supported) return cfg; } catch (e) {}
    }
    return null;
  }
  async function exportMp4(o) {
    if (!supported()) throw new Error(MSG);
    var w = o.width, h = o.height, fps = o.fps || 30, dur = o.durationS;
    if (w % 2 || h % 2) throw new Error('width and height must be even');
    var bitrate = o.bitrate || 6e6;
    var cfg = await pickConfig(w, h, fps, bitrate);
    if (!cfg) throw new Error(MSG);
    var n = Math.max(1, Math.round(dur * fps));
    var muxer = new Mp4Muxer.Muxer({
      target: new Mp4Muxer.ArrayBufferTarget(),
      video: { codec: 'avc', width: w, height: h },
      fastStart: 'in-memory'
    });
    var err = null;
    var enc = new VideoEncoder({
      output: function (chunk, meta) { muxer.addVideoChunk(chunk, meta); },
      error: function (e) { err = e; }
    });
    enc.configure(cfg);
    var us = 1e6 / fps;
    for (var i = 0; i < n; i++) {
      if (err) throw err;
      var canvas = await o.drawFrame(i / fps);
      var frame = new VideoFrame(canvas, { timestamp: Math.round(i * us), duration: Math.round(us) });
      enc.encode(frame, { keyFrame: i % Math.round(fps) === 0 });
      frame.close();
      while (enc.encodeQueueSize > 8) await new Promise(function (r) { setTimeout(r, 0); });
      if (o.onProgress) o.onProgress((i + 1) / n);
    }
    await enc.flush();
    if (err) throw err;
    enc.close();
    muxer.finalize();
    return new Blob([muxer.target.buffer], { type: 'video/mp4' });
  }
  Reel.mp4 = { exportMp4: exportMp4, supported: supported };
})(typeof window !== 'undefined' ? window : this);
