# Vendored libraries (no build step, no CDN)

| Package | Version | Licence | File | Used for |
|---|---|---|---|---|
| mp4-muxer (Vanilagy) | 5.2.2 | MIT | mp4-muxer.js | Muxes WebCodecs H.264 chunks into an MP4 (global `Mp4Muxer`). |
| music-tempo (killercrush) | 1.0.3 | MIT | music-tempo.min.js | BPM and beat times from an AudioBuffer (global `MusicTempo`). |
| colorthief (Lokesh Dhakar) | 3.5.0 | MIT | color-thief.global.js | Dominant-colour palette from an image (global `ColorThief`). |

All files are unmodified from the npm tarballs (`npm pack`, extracted, install scripts never run), except that the trailing `sourceMappingURL` comment was removed from color-thief.global.js. No esbuild bundling was needed: mp4-muxer ships an IIFE build, the other two ship browser/UMD builds. Licence texts: `<name>.LICENSE.txt` beside each file.
