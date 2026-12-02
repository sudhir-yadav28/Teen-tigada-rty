import json
from pathlib import Path

import numpy as np
from jsonschema import Draft202012Validator

from evidence import media

ROOT = Path(__file__).resolve().parents[2]


def p(rel_or_abs):
    q = Path(rel_or_abs)
    return q if q.is_absolute() else ROOT / q


def test_wcag_reference_values():
    black, white = media.rel_luminance(np.array([0, 0, 0])), media.rel_luminance(np.array([255, 255, 255]))
    assert abs(media.contrast_ratio(black, white) - 21.0) < 1e-9
    assert abs(media.contrast_ratio(white, white) - 1.0) < 1e-9


def test_split_is_by_clip(synth_faults):
    _, labels = synth_faults
    split_of = {}
    for c in labels["cases"]:
        assert split_of.setdefault(c["clip"], c["split"]) == c["split"], "a clip appears in both splits"
    assert {c["split"] for c in labels["clips"]} == {"dev", "test"}


def test_every_fault_has_three_severities_and_a_clean_control(synth_faults):
    _, labels = synth_faults
    for clip in labels["clips"]:
        cs = [c for c in labels["cases"] if c["clip"] == clip["name"]]
        assert sum(1 for c in cs if c["fault"] == "clean" and c["expected"] == []) == 1
        for fault in labels["faults"]:
            assert sorted(c["severity"] for c in cs if c["fault"] == fault) == [1, 2, 3]


def test_cases_are_labelled_and_files_exist(synth_faults):
    _, labels = synth_faults
    schema = json.loads((ROOT / "contracts" / "storyboard.schema.json").read_text(encoding="utf-8"))
    for c in labels["cases"]:
        assert c["injected"] == (c["fault"] != "clean")
        assert c["synthetic"] is True
        assert p(c["video"]).exists()
        sb = json.loads(p(c["storyboard"]).read_text(encoding="utf-8"))
        assert not list(Draft202012Validator(schema).iter_errors(sb))
        assert p(sb["scenes"][0]["clip"]).exists()


def test_low_contrast_patch_hits_its_target_ratio(synth_faults):
    _, labels = synth_faults
    for c in labels["cases"]:
        if c["fault"] != "low_contrast_bright":
            continue
        sb = json.loads(p(c["storyboard"]).read_text(encoding="utf-8"))
        frames, _ = media.read_frames(p(sb["scenes"][0]["clip"]))
        r = min(media.caption_contrast(f, sb["scenes"][0]["caption"]) for f in media.sample_frames(frames))
        assert r < 4.5
        assert abs(r - c["params"]["level_value"]) < 0.6, (c["id"], r)


def test_interaction_cases_are_injected_with_overlay(synth_faults):
    _, labels = synth_faults
    kinds = {s["kind"] for s in labels["interaction_cases"]}
    assert kinds == {"scrim_crushes_blacks", "caption_move_clips_margin"}
    for s in labels["interaction_cases"]:
        assert s["injected"] is True
        assert s["config_overlay"]["inject"][0]["scene"] == "s1"
        assert all(p(f).exists() for f in s["footage"])
