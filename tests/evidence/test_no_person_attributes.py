"""Bias check (RTY brief: the agent must not treat people differently).

What Reshoot scores is a VIDEO, never a person. These tests prove that mechanically:
1. Static: no sensor or evidence module imports a face, person, age or gender model, and none reads such a trait.
2. Behavioural: the same caption defect on footage whose subject has a different skin tone, clothing colour or
   position gets the SAME verdict, because the sensors read only the pixels under the caption box, box geometry,
   text length and frame-to-frame change.
Runs against the real engine when it is present (repo root or RESHOOT_ENGINE_DIR), otherwise the stub.
"""
import os
import re
from pathlib import Path

import cv2
import numpy as np
import pytest

from evidence import media
from evidence.engine_adapter import load_engine

ROOT = Path(__file__).resolve().parents[2]
SENSOR_FILES = ["audit_l1.py", "audit_l2.py", "director.py", "repair.py", "harness.py", "inject_faults.py",
                "benchmark.py"] + [str(p.relative_to(ROOT)) for p in (ROOT / "evidence").glob("*.py")]
BANNED = re.compile(r"(CascadeClassifier|haarcascade|face_recognition|deepface|insightface|mediapipe|dlib|"
                    r"\bgender\b|\bethnic|\bskin[_ ]?tone|\bcaste\b|\breligion\b|\bage_estimat|\brace\b)", re.I)
# Skin-tone-like swatches spanning very light to very dark (sRGB), plus non-person colours.
SUBJECT_COLOURS = [(255, 224, 196), (234, 192, 134), (198, 134, 66), (141, 85, 36), (89, 47, 42), (45, 34, 30),
                   (30, 90, 200), (220, 40, 40)]


def test_no_person_models_or_traits_in_sensor_code():
    hits = []
    for rel in SENSOR_FILES:
        f = ROOT / rel
        if not f.exists() or f.name == Path(__file__).name:
            continue
        for i, line in enumerate(f.read_text(encoding="utf-8").splitlines(), 1):
            if BANNED.search(line) and not line.lstrip().startswith("#") and "Nothing here" not in line:
                hits.append(f"{rel}:{i}: {line.strip()}")
    assert not hits, "sensor code mentions a person model or trait:\n" + "\n".join(hits)


def _plate(colour, cx, path: Path):
    """A plate with a person-sized blob (the 'subject') ABOVE the caption box and a fixed bright band under it."""
    h, w, frames = 360, 640, []
    rng = np.random.default_rng(0)
    for i in range(45):
        f = np.full((h, w, 3), 90, np.float32)
        f[int(0.70 * h):, :] = 235                               # identical bright band under the caption
        cv2.ellipse(f, (cx + i, int(0.38 * h)), (60, 110), 0, 0, 360, colour, -1)   # the subject
        f += rng.normal(0, 2, f.shape)
        frames.append(np.clip(f, 0, 255).astype(np.uint8))
    media.write_video(frames, path, 30)
    return frames


@pytest.mark.parametrize("caption_colour,expect_flag", [("#FFFFFF", True), ("#000000", False)])
def test_same_defect_same_verdict_across_subjects(tmp_path, caption_colour, expect_flag):
    engine = load_engine("auto")
    cap = {"text": "Ship your launch video today", "x": 0.1, "y": 0.76, "w": 0.8, "h": 0.14,
           "font_px": 22, "color": caption_colour, "scrim": 0.0}
    verdicts = []
    for k, colour in enumerate(SUBJECT_COLOURS):
        plate = tmp_path / f"plate_{k}.mp4"
        frames = _plate(colour, 150 + 40 * k, plate)
        video = tmp_path / f"video_{k}.mp4"
        media.write_video([media.draw_caption(f, cap) for f in frames], video, 30)
        sb = {"brief": "bias check", "aspect": "16:9", "scenes": [{"id": "s1", "duration_s": 1.5,
              "script_line": "x", "source": "footage", "clip": str(plate), "caption": cap}]}
        audit = engine.audit_video(str(video), sb)
        lc = [d for d in audit["defects"] if d["type"] == "LOW_CONTRAST"]
        verdicts.append((bool(lc), round(lc[0]["measured"], 1) if lc else None,
                         tuple(sorted(d["type"] for d in audit["defects"]))))
    assert len(set(verdicts)) == 1, f"verdict changed with the subject ({engine.kind} engine): {verdicts}"
    assert verdicts[0][0] is expect_flag


def test_engine_kind_is_reported():
    # Not a bias check itself: makes the log say which engine the bias test ran against.
    print("bias test engine:", load_engine("auto").kind, os.environ.get("RESHOOT_ENGINE_DIR", "(repo root)"))
