#!/usr/bin/env python3
"""Regenerate the PLACEHOLDER frames, thumbs and videos for fixtures/fixture_run from run.json.

    python fixtures/make_fixture_assets.py

Every frame carries a big diagonal FIXTURE watermark so none of it can pass for a real run.
Needs Pillow and ffmpeg. Fake data: never ship these files in runs/demo, the README or the video.
"""
import json
import subprocess
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).resolve().parent / "fixture_run"
W, H = 1920, 1080
BACKGROUNDS = {"s1": (244, 233, 201), "s2": (248, 248, 242), "s3": (214, 228, 240)}  # bright on purpose


def font(px):
    for name in ("arial.ttf", "DejaVuSans.ttf", "Arial.ttf"):
        try:
            return ImageFont.truetype(name, int(px))
        except OSError:
            continue
    return ImageFont.load_default(size=int(px))


def wrap(draw, text, fnt, max_w):
    lines, cur = [], ""
    for word in text.split():
        trial = f"{cur} {word}".strip()
        if draw.textlength(trial, font=fnt) <= max_w or not cur:
            cur = trial
        else:
            lines.append(cur)
            cur = word
    return lines + [cur]


def make_frame(scene_id, state, out):
    bg = BACKGROUNDS[scene_id]
    img = Image.new("RGB", (W, H), bg)
    d = ImageDraw.Draw(img, "RGBA")
    for i in range(H):  # soft vertical gradient so frames are not flat
        shade = int(18 * i / H)
        d.line([(0, i), (W, i)], fill=(max(bg[0] - shade, 0), max(bg[1] - shade, 0), max(bg[2] - shade, 0), 255))
    box = state["caption_box"]
    x, y, w, h = box["x"] * W, box["y"] * H, box["w"] * W, box["h"] * H
    if state.get("scrim", 0) > 0:
        d.rectangle([x, y, x + w, y + h], fill=(0, 0, 0, int(255 * state["scrim"])))
    fnt = font(state["font_px"])
    ty = y + 8
    for line in wrap(d, state["caption"], fnt, w - 24):
        d.text((x + 12, ty), line, font=fnt, fill=state.get("text_color", "#FFFFFF"))
        ty += state["font_px"] * 1.15
    # FIXTURE watermark
    mark = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(mark).text((W // 2 - 520, H // 2 - 120), "FIXTURE", font=font(240), fill=(200, 40, 40, 70))
    img = Image.alpha_composite(img.convert("RGBA"), mark.rotate(25, resample=Image.BICUBIC)).convert("RGB")
    out.parent.mkdir(parents=True, exist_ok=True)
    img.save(out)
    return img


def main():
    run = json.loads((HERE / "run.json").read_text(encoding="utf-8"))
    for rnd in run["rounds"]:
        for st in rnd["scene_states"]:
            img = make_frame(st["scene"], st, HERE / st["frame"])
            if rnd["n"] == 1:
                (HERE / "thumbs").mkdir(exist_ok=True)
                img.resize((480, 270)).save(HERE / "thumbs" / f"{st['scene']}.png")
    for rnd in run["rounds"]:
        ins, fc = [], ""
        for i, st in enumerate(rnd["scene_states"]):
            ins += ["-loop", "1", "-t", "3", "-framerate", "24", "-i", str(HERE / st["frame"])]
            fc += f"[{i}:v]scale=960:540,format=yuv420p[v{i}];"
        n = len(rnd["scene_states"])
        fc += "".join(f"[v{i}]" for i in range(n)) + f"concat=n={n}:v=1:a=0[out]"
        subprocess.run(
            ["ffmpeg", "-y", "-loglevel", "error", *ins, "-filter_complex", fc, "-map", "[out]",
             "-c:v", "libx264", "-crf", "30", "-pix_fmt", "yuv420p", str(HERE / rnd["video"])],
            check=True,
        )
    print("fixture assets written to", HERE)


if __name__ == "__main__":
    main()
