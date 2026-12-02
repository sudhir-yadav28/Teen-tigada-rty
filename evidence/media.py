"""Pixels only: WCAG contrast, Pillow captions, ffmpeg encode, OpenCV decode.

Nothing here looks at people. Every function reads pixel values, box geometry or text length.
Captions are drawn with Pillow and the bundled font (never ffmpeg drawtext, which Homebrew ffmpeg lacks).
"""
from __future__ import annotations

import shutil
import subprocess
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
FONT_BOLD = ROOT / "assets" / "fonts" / "DejaVuSans-Bold.ttf"

# ---------------------------------------------------------------- WCAG


def srgb_to_linear(c: np.ndarray) -> np.ndarray:
    """c in [0,1] -> linear light, the exact WCAG 2.x formula."""
    c = np.asarray(c, dtype=np.float64)
    return np.where(c <= 0.03928, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def rel_luminance(rgb: np.ndarray) -> np.ndarray:
    """rgb uint8 (..., 3) -> relative luminance (...)."""
    lin = srgb_to_linear(np.asarray(rgb, dtype=np.float64) / 255.0)
    return 0.2126 * lin[..., 0] + 0.7152 * lin[..., 1] + 0.0722 * lin[..., 2]


def contrast_ratio(l1: float, l2: float) -> float:
    hi, lo = max(l1, l2), min(l1, l2)
    return (hi + 0.05) / (lo + 0.05)


def hex_to_rgb(color: str) -> tuple[int, int, int]:
    color = color.lstrip("#")
    return int(color[0:2], 16), int(color[2:4], 16), int(color[4:6], 16)


def rgb_to_hex(rgb) -> str:
    return "#{:02X}{:02X}{:02X}".format(*(int(v) for v in rgb))


def box_pixels(frame: np.ndarray, box: dict) -> np.ndarray:
    """Pixels of an RGB frame inside a fractional box, clamped to the frame."""
    h, w = frame.shape[:2]
    x0 = int(round(max(0.0, box["x"]) * w))
    y0 = int(round(max(0.0, box["y"]) * h))
    x1 = int(round(min(1.0, box["x"] + box["w"]) * w))
    y1 = int(round(min(1.0, box["y"] + box["h"]) * h))
    x1, y1 = max(x1, x0 + 1), max(y1, y0 + 1)
    return frame[y0:y1, x0:x1]


def caption_contrast(frame: np.ndarray, caption: dict, pct: float = 95.0) -> float:
    """WCAG ratio of the caption colour against the clean plate under the caption box.

    The worst-case background is the `pct` percentile of luminance (for light text) or the (100-pct)
    percentile (for dark text). A scrim of opacity s darkens the plate to plate*(1-s) in sRGB.
    """
    px = box_pixels(frame, caption).astype(np.float64)
    scrim = float(caption.get("scrim", 0.0) or 0.0)
    px = px * (1.0 - scrim)
    lum = rel_luminance(px).ravel()
    lt = float(rel_luminance(np.array(hex_to_rgb(caption["color"]), dtype=np.float64)))
    if lt >= float(np.median(lum)):
        bg = float(np.percentile(lum, pct))
    else:
        bg = float(np.percentile(lum, 100.0 - pct))
    return contrast_ratio(lt, bg)


# ---------------------------------------------------------------- video I/O


def ffmpeg_bin() -> str:
    exe = shutil.which("ffmpeg")
    if not exe:
        raise RuntimeError("ffmpeg not found on PATH (macOS: brew install ffmpeg)")
    return exe


def read_frames(path, max_frames: int | None = None) -> tuple[list[np.ndarray], float]:
    """Decode a video into RGB uint8 frames. Returns (frames, fps)."""
    cap = cv2.VideoCapture(str(path))
    if not cap.isOpened():
        raise RuntimeError(f"cannot open video: {path}")
    fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    frames = []
    while True:
        ok, bgr = cap.read()
        if not ok:
            break
        frames.append(cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB))
        if max_frames and len(frames) >= max_frames:
            break
    cap.release()
    if not frames:
        raise RuntimeError(f"no frames decoded from {path}")
    return frames, float(fps)


def sample_frames(frames: list[np.ndarray], n: int = 5) -> list[np.ndarray]:
    """n frames at 0, 25, 50, 75, 100 percent (for n=5)."""
    if len(frames) == 1:
        return [frames[0]] * n
    idx = [round(i * (len(frames) - 1) / (n - 1)) for i in range(n)]
    return [frames[i] for i in idx]


def write_video(frames: list[np.ndarray], path, fps: float, crf: int = 23) -> None:
    """Encode RGB frames to an H.264 mp4 (yuv420p, plays everywhere) through an ffmpeg pipe."""
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    h, w = frames[0].shape[:2]
    cmd = [ffmpeg_bin(), "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24",
           "-s", f"{w}x{h}", "-r", f"{fps:.6f}", "-i", "-", "-an", "-c:v", "libx264",
           "-preset", "veryfast", "-crf", str(crf), "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(path)]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE, stderr=subprocess.PIPE)
    try:
        for f in frames:
            proc.stdin.write(np.ascontiguousarray(f, dtype=np.uint8).tobytes())
        proc.stdin.close()
    except BrokenPipeError:
        pass
    err = proc.stderr.read().decode("utf-8", "replace")
    if proc.wait() != 0:
        raise RuntimeError(f"ffmpeg failed for {path}: {err}")


def normalise_clip(src, height: int = 360, max_s: float = 6.0, fps_cap: float = 30.0) -> tuple[list[np.ndarray], float]:
    """Decode, cap duration and fps, resize to `height` (even width). Same treatment for every clip."""
    frames, fps = read_frames(src)
    step = max(1, int(round(fps / fps_cap))) if fps > fps_cap + 0.5 else 1
    frames = frames[::step]
    fps = fps / step
    frames = frames[: max(1, int(max_s * fps))]
    h0, w0 = frames[0].shape[:2]
    w = int(round(w0 * height / h0 / 2)) * 2
    out = [cv2.resize(f, (w, height), interpolation=cv2.INTER_AREA) for f in frames]
    return out, fps


# ---------------------------------------------------------------- captions (Pillow)


def _wrap(draw, text, font, max_w):
    words, lines, cur = text.split(), [], ""
    for wd in words:
        trial = (cur + " " + wd).strip()
        if draw.textlength(trial, font=font) <= max_w or not cur:
            cur = trial
        else:
            lines.append(cur)
            cur = wd
    if cur:
        lines.append(cur)
    return lines


def draw_caption(frame: np.ndarray, caption: dict) -> np.ndarray:
    """Burn a caption into an RGB frame with Pillow: optional scrim, then centred wrapped text.

    The box may touch or cross the frame edge (that is what a MARGIN_CLIP fault looks like); text outside is clipped.
    """
    h, w = frame.shape[:2]
    img = Image.fromarray(frame).convert("RGBA")
    bx, by = caption["x"] * w, caption["y"] * h
    bw, bh = caption["w"] * w, caption["h"] * h
    scrim = float(caption.get("scrim", 0.0) or 0.0)
    if scrim > 0:
        overlay = Image.new("RGBA", img.size, (0, 0, 0, 0))
        ImageDraw.Draw(overlay).rectangle([bx, by, bx + bw, by + bh], fill=(0, 0, 0, int(round(255 * scrim))))
        img = Image.alpha_composite(img, overlay)
    draw = ImageDraw.Draw(img)
    size = max(8, int(round(caption["font_px"])))
    font = ImageFont.truetype(str(FONT_BOLD), size)
    lines = _wrap(draw, caption["text"], font, bw * 0.96)
    # shrink to fit the box height if needed (keeps every word inside the box)
    while size > 8 and len(lines) * size * 1.2 > bh:
        size -= 1
        font = ImageFont.truetype(str(FONT_BOLD), size)
        lines = _wrap(draw, caption["text"], font, bw * 0.96)
    color = hex_to_rgb(caption["color"]) + (255,)
    line_h = size * 1.2
    y = by + (bh - line_h * len(lines)) / 2
    for line in lines:
        tw = draw.textlength(line, font=font)
        draw.text((bx + (bw - tw) / 2, y), line, font=font, fill=color)
        y += line_h
    return np.asarray(img.convert("RGB"))
