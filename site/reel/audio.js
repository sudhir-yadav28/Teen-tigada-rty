/* Reelsmith audio: BPM + beats via vendored music-tempo (global MusicTempo). */
(function (global) {
  'use strict';
  var Reel = global.Reel = global.Reel || {};
  async function detectBpm(file) {
    var AC = global.AudioContext || global.webkitAudioContext;
    var ctx = new AC({ sampleRate: 44100 }); // music-tempo assumes 44.1 kHz
    try {
      var buf = await ctx.decodeAudioData(await file.arrayBuffer());
      var ch = buf.getChannelData(0);
      if (buf.numberOfChannels > 1) { // mono mixdown
        var b = buf.getChannelData(1), m = new Float32Array(ch.length);
        for (var i = 0; i < m.length; i++) m[i] = (ch[i] + b[i]) / 2;
        ch = m;
      }
      var mt = new MusicTempo(ch);
      return { bpm: parseFloat(mt.tempo), beats: Array.prototype.slice.call(mt.beats) };
    } finally { if (ctx.close) ctx.close(); }
  }
  Reel.audio = { detectBpm: detectBpm };
})(typeof window !== 'undefined' ? window : this);
