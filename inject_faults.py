#!/usr/bin/env python3
"""Fault injection (B3): clean clips -> corrupted copies with labels, dev/test split BY CLIP, 3 severity levels.

    python inject_faults.py --all                         # footage/ -> runs/faults/
    python inject_faults.py --all --synth 8 --out runs/_work/faults_synth   # synthetic clips (dev and tests only)

For every clean clip it writes a clean control (good caption) and 5 faults x 3 severities:
  low_contrast_bright  white caption on a bright patch under the caption box      -> LOW_CONTRAST
  caption_near_edge    caption box within the 5 % safe margin                       -> MARGIN_CLIP
  too_many_words       caption words per second above 3                             -> TEXT_TOO_LONG
  black_frames         a run of black frames in the middle                          -> DEAD_FRAME
  frozen_segment       a run of repeated frames in the middle                       -> DEAD_FRAME
Each case is a single-scene storyboard (contracts/storyboard.schema.json) whose `clip` is the CLEAN PLATE
(no caption burned in) plus the rendered video with the caption burned in by Pillow.
It also writes the 2 labelled interaction cases (scrim_crushes_blacks, caption_move_clips_margin) as case specs
with a `config_overlay: {inject: [...]}`; benchmark.py runs them through the engine. All are tagged injected.

Nothing here reads or infers anything about people: only pixels, box geometry and word counts.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import math
import random
import shutil
import sys
from datetime import datetime, timezone
from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT))
from evidence import media  # noqa: E402

VIDEO_EXT = {".mp4", ".mov", ".m4v", ".mkv", ".webm", ".avi"}
FAULTS = {
    "low_contrast_bright": "LOW_CONTRAST",
    "caption_near_edge": "MARGIN_CLIP",
    "too_many_words": "TEXT_TOO_LONG",
    "black_frames": "DEAD_FRAME",
    "frozen_segment": "DEAD_FRAME",
}
# Severity levels (1 = mild, 3 = severe). Physical units, chosen before seeing any detector output.
SEVERITY = {
    "low_contrast_bright": {1: 3.6, 2: 2.2, 3: 1.3},     # target WCAG ratio of white text on the patch
    "caption_near_edge": {1: 0.035, 2: 0.02, 3: 0.005},  # distance of the box edge from the frame edge
    "too_many_words": {1: 4.0, 2: 5.5, 3: 8.0},          # words per second
    "black_frames": {1: 0.3, 2: 0.6, 3: 1.2},            # seconds of black
    "frozen_segment": {1: 0.5, 2: 1.0, 3: 2.0},          # seconds frozen
}
WORDS = ("launch your product with a clear short video that shows what it does and why people "
         "should care about it today every scene keeps the message simple honest and easy to read").split()
GOOD = {"x": 0.1, "y": 0.74, "w": 0.8, "h": 0.16, "color": "#FFFFFF", "scrim": 0.6}


def rel(p: Path) -> str:
    try:
        return p.resolve().relative_to(ROOT).as_posix()
    except ValueError:
        return p.resolve().as_posix()


def caption(text, h_px, **kw):
    c = dict(GOOD)
    c.update(kw)
    c["text"] = text
    c["font_px"] = c.get("font_px", round(h_px * 0.06))
    return c


def words(n, offset=0):
    return " ".join(WORDS[(offset + i) % len(WORDS)] for i in range(n))


# ---------------------------------------------------------------- faults


def bright_patch(frames, cap, target_ratio):
    """Blend a feathered bright patch under the caption box so white text lands near `target_ratio`."""
    h, w = frames[0].shape[:2]
    mask = np.zeros((h, w), np.float32)
    pad = 0.04
    x0, y0 = int(max(0, cap["x"] - pad) * w), int(max(0, cap["y"] - pad) * h)
    x1, y1 = int(min(1, cap["x"] + cap["w"] + pad) * w), int(min(1, cap["y"] + cap["h"] + pad) * h)
    mask[y0:y1, x0:x1] = 0.88
    mask = cv2.GaussianBlur(mask, (0, 0), sigmaX=w * 0.01)[..., None]
    samples = media.sample_frames(frames)
    probe = dict(cap, color="#FFFFFF", scrim=0.0)

    def blend(f, g):
        return np.clip(f.astype(np.float32) * (1 - mask) + g * mask, 0, 255).astype(np.uint8)

    lo, hi = 0.0, 255.0
    for _ in range(18):   # brighter grey -> lower ratio; bisection on the minimum over the 5 sample frames
        g = (lo + hi) / 2
        r = min(media.caption_contrast(blend(f, g), probe) for f in samples)
        if r > target_ratio:
            lo = g
        else:
            hi = g
    g = (lo + hi) / 2
    return [blend(f, g) for f in frames], g


def build_case(fault, sev, plate, fps, h_px, clip_i):
    """Returns (plate_frames, caption, params). Video = plate (+ caption)."""
    dur = len(plate) / fps
    base_text = words(5, clip_i)
    params = {"level_value": SEVERITY[fault][sev] if fault else None}
    if fault is None:
        return plate, caption(base_text, h_px), params
    v = SEVERITY[fault][sev]
    if fault == "low_contrast_bright":
        cap = caption(base_text, h_px, scrim=0.0, color="#FFFFFF")
        out, g = bright_patch(plate, cap, v)
        params["patch_grey"] = round(g, 2)
        return out, cap, params
    if fault == "caption_near_edge":
        side = ("bottom", "left", "right", "top")[clip_i % 4]
        cap = caption(base_text, h_px)
        if side == "bottom":
            cap["y"] = 1 - cap["h"] - v
        elif side == "top":
            cap["y"] = v
        elif side == "left":
            cap["x"], cap["w"] = v, 0.6
        else:
            cap["w"] = 0.6
            cap["x"] = 1 - cap["w"] - v
        params["edge"] = side
        return plate, cap, params
    if fault == "too_many_words":
        n = max(int(math.ceil(v * dur)), int(3 * dur) + 1)
        cap = caption(words(n, clip_i), h_px, y=0.62, h=0.3, font_px=round(h_px * 0.045))
        params["n_words"] = n
        return plate, cap, params
    n = max(2, int(round(v * fps)))
    n = min(n, len(plate) - 2)
    start = max(1, (len(plate) - n) // 2)
    out = list(plate)
    if fault == "black_frames":
        black = np.zeros_like(plate[0])
        for i in range(start, start + n):
            out[i] = black
    else:
        for i in range(start, start + n):
            out[i] = plate[start - 1]
    params.update({"start_frame": start, "n_frames": n})
    return out, caption(base_text, h_px), params


# ---------------------------------------------------------------- synthetic clips (dev and tests only)


def synth_clips(n, out_dir: Path, seed: int):
    """Procedural clean clips (gradients, moving shapes, sensor noise). Labelled `synthetic` everywhere."""
    out_dir.mkdir(parents=True, exist_ok=True)
    rng = np.random.default_rng(seed)
    paths = []
    for k in range(n):
        h, w, fps, secs = 360, 640, 30, 4
        bright = k % 3 == 0
        top = rng.integers(170, 256, 3) if bright else rng.integers(20, 140, 3)
        bot = rng.integers(150, 256, 3) if bright else rng.integers(10, 120, 3)
        t = np.linspace(0, 1, h)[:, None, None]
        bg = (top * (1 - t) + bot * t) * np.ones((1, w, 1))
        frames = []
        for i in range(fps * secs):
            f = bg.copy()
            cx = int((0.2 + 0.6 * i / (fps * secs)) * w)
            cv2.circle(f, (cx, int(h * 0.4)), int(h * 0.12), tuple(int(c) for c in rng.integers(0, 256, 3)), -1)
            f += rng.normal(0, 3, f.shape)
            frames.append(np.clip(f, 0, 255).astype(np.uint8))
        p = out_dir / f"synth_{k:02d}.mp4"
        media.write_video(frames, p, fps)
        paths.append(p)
    return paths


# ---------------------------------------------------------------- interaction cases


def interaction_cases(clean_paths, out: Path, h_px):
    """Two labelled interaction cases. Their plates are injected (labelled) so the guard has something to catch."""
    cases = []
    src = clean_paths[0]
    plate, fps = media.read_frames(src)
    # 1) scrim_crushes_blacks: deep shadows plus a bright highlight band under the caption area.
    cap = caption("Ship your launch video today", h_px, x=0.1, y=0.72, w=0.8, h=0.14, scrim=0.0)
    hh, ww = plate[0].shape[:2]
    shadow = []
    for f in plate:
        g = f.copy()
        y0, y1 = int(0.66 * hh), hh
        g[y0:y1] = (g[y0:y1].astype(np.float32) * 0.03).astype(np.uint8)              # crushed-shadow floor
        band = slice(int(0.74 * hh), int(0.79 * hh))
        g[band] = np.clip(g[band].astype(np.float32) * 0.2 + 225, 0, 255).astype(np.uint8)  # bright highlight
        shadow.append(g)
    p1 = out / "cases" / "scrim_crushes_blacks" / "plate_s1.mp4"
    media.write_video(shadow, p1, fps)
    # 2) caption_move_clips_margin: bright patch under a low caption; moving it down clips the bottom margin.
    cap2 = caption("Ship your launch video today", h_px, x=0.1, y=0.72, w=0.8, h=0.14, scrim=0.0)
    bright, _ = bright_patch(plate, cap2, 1.6)
    p2 = out / "cases" / "caption_move_clips_margin" / "plate_s1.mp4"
    media.write_video(bright, p2, fps)
    others = [rel(p) for p in clean_paths[1:3]]
    for cid, kind, plate_path, rung, stub_edit in (
        ("case_scrim_crushes_blacks", "scrim_crushes_blacks", p1, "set_scrim", {"s1": {"_crush": True}}),
        ("case_caption_move_clips_margin", "caption_move_clips_margin", p2, "shift_caption", {}),
    ):
        spec = {"id": cid, "kind": kind, "injected": True,
                "brief": "A short launch teaser for a small product, three scenes",
                "footage": [rel(plate_path)] + others,
                "config_overlay": {"inject": [{"scene": "s1", "first_rung": rung}], "stub_scene_edits": stub_edit},
                "why": ("forced first rung on scene s1 so the regression guard is exercised on purpose; "
                        "the plate was edited on purpose (labelled injected)"),
                "run": rel(out / "cases" / kind / "run")}
        (out / "cases" / kind).mkdir(parents=True, exist_ok=True)
        (out / "cases" / kind / "case.json").write_text(json.dumps(spec, indent=2), encoding="utf-8")
        cases.append(spec)
    return cases


# ---------------------------------------------------------------- main


def find_clips(folder: Path):
    if not folder.exists():
        return []
    return sorted(p for p in folder.iterdir() if p.suffix.lower() in VIDEO_EXT and not p.name.startswith("."))


def split_by_clip(names, seed):
    order = sorted(names)
    random.Random(seed).shuffle(order)
    half = (len(order) + 1) // 2
    return {n: ("dev" if i < half else "test") for i, n in enumerate(order)}


def run(args) -> dict:
    out = Path(args.out)
    if not out.is_absolute():
        out = ROOT / out
    if args.synth:
        clips = synth_clips(args.synth, Path(args.synth_dir) if args.synth_dir else ROOT / "runs" / "_work" / "synth_footage", args.seed)
        source = "synthetic"
    else:
        clips = find_clips(Path(args.footage) if Path(args.footage).is_absolute() else ROOT / args.footage)
        source = "footage"
    if len(clips) < 2:
        raise SystemExit(f"need at least 2 clean clips in {args.footage} (found {len(clips)}). "
                         "Ask your human to add 8 to 12 clips to footage/ (HUMAN path), or use --synth N for dev.")
    for sub in ("clean", "dev", "test", "cases"):
        shutil.rmtree(out / sub, ignore_errors=True)
    split = split_by_clip([c.stem for c in clips], args.seed)
    labels = {"generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"), "seed": args.seed,
              "footage_source": source, "footage_dir": rel(clips[0].parent), "height_px": args.height,
              "severity_levels": SEVERITY, "faults": FAULTS, "clips": [], "cases": [], "interaction_cases": []}
    clean_paths = []
    for ci, clip in enumerate(clips):
        plate, fps = media.normalise_clip(clip, height=args.height, max_s=args.max_s)
        h_px = plate[0].shape[0]
        clean = out / "clean" / f"{clip.stem}.mp4"
        media.write_video(plate, clean, fps)
        plate, fps = media.read_frames(clean)      # measure what was really encoded
        clean_paths.append(clean)
        lum = media.rel_luminance(np.stack(media.sample_frames(plate))[:, ::4, ::4])
        sp = split[clip.stem]
        labels["clips"].append({"name": clip.stem, "split": sp, "source": rel(clip), "clean": rel(clean),
                                "sha256": hashlib.sha256(clip.read_bytes()).hexdigest()[:16],
                                "n_frames": len(plate), "fps": round(fps, 3),
                                "bright_share": round(float((lum > 0.5).mean()), 3)})
        jobs = [(None, 0)] + [(f, s) for f in FAULTS for s in (1, 2, 3)]
        for fault, sev in jobs:
            cid = f"{clip.stem}__{fault or 'clean'}__s{sev}"
            folder = out / sp / cid
            pf, cap, params = build_case(fault, sev, plate, fps, h_px, ci)
            plate_path = clean
            if pf is not plate:
                plate_path = folder / "plate.mp4"
                media.write_video(pf, plate_path, fps)
            video = [media.draw_caption(f, cap) for f in pf]
            media.write_video(video, folder / "video.mp4", fps)
            sb = {"brief": "fault injection case", "aspect": "16:9",
                  "scenes": [{"id": "s1", "duration_s": round(len(pf) / fps, 3), "script_line": cap["text"],
                              "source": "footage", "clip": rel(plate_path), "caption": cap}]}
            (folder / "storyboard.json").write_text(json.dumps(sb, indent=2), encoding="utf-8")
            labels["cases"].append({"id": cid, "clip": clip.stem, "split": sp, "fault": fault or "clean",
                                    "severity": sev, "expected": [FAULTS[fault]] if fault else [],
                                    "injected": fault is not None, "synthetic": source == "synthetic",
                                    "video": rel(folder / "video.mp4"), "storyboard": rel(folder / "storyboard.json"),
                                    "params": params})
        print(f"  {clip.stem}: {sp}, {len(jobs)} cases")
    labels["interaction_cases"] = interaction_cases(clean_paths, out, args.height)
    (out / "labels.json").write_text(json.dumps(labels, indent=2), encoding="utf-8")
    n = len(labels["cases"])
    print(f"wrote {n} cases from {len(clips)} {source} clips "
          f"({sum(1 for c in labels['clips'] if c['split'] == 'dev')} dev / "
          f"{sum(1 for c in labels['clips'] if c['split'] == 'test')} test) + 2 interaction cases -> {rel(out / 'labels.json')}")
    return labels


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--all", action="store_true", help="build every fault, severity and interaction case")
    ap.add_argument("--footage", default="footage", help="folder of clean clips (default footage/)")
    ap.add_argument("--synth", type=int, default=0, help="use N procedural clips instead of footage/ (dev only)")
    ap.add_argument("--out", default=str(Path("runs") / "faults"))
    ap.add_argument("--synth-dir", default="", help="where synthetic clips go (default runs/_work/synth_footage)")
    ap.add_argument("--seed", type=int, default=7)
    ap.add_argument("--height", type=int, default=360)
    ap.add_argument("--max-s", type=float, default=5.0)
    args = ap.parse_args(argv)
    if not args.all:
        ap.error("pass --all (the only mode)")
    if args.synth and Path(args.out).resolve() == (ROOT / "runs" / "faults").resolve():
        ap.error("synthetic clips never go to runs/faults; pass --out runs/_work/<name>")
    run(args)


if __name__ == "__main__":
    main()
