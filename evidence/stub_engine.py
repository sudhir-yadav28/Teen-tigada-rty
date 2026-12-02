"""EVIDENCE's placeholder engine. Same three functions as ENGINE's (PRD section 4), simple on purpose.

Used ONLY to build and test benchmark.py before ENGINE ships. A proof made with it has
source.engine = "stub" and may never be committed under runs/ (scripts/validate_proof.py rejects it).
It reads pixels, box geometry and word counts only; it never looks at people.
"""
from __future__ import annotations

import copy
import json
import time
from datetime import datetime, timezone
from pathlib import Path

import numpy as np

from evidence import media

NAME = "stub"
THRESH = {"contrast": 4.5, "margin": 0.05, "wps": 3.0, "dead_luma": 0.02, "dead_min_s": 0.15,
          "frozen_diff": 0.6, "frozen_min_s": 0.30, "crushed_share": 0.6}
MARGINAL_BAND = 0.10
RUNGS = {
    "LOW_CONTRAST": ["set_scrim", "flip_color", "shift_caption"],
    "MARGIN_CLIP": ["shrink_caption", "shift_caption"],
    "TEXT_TOO_LONG": ["trim_words"],
    "DEAD_FRAME": [],
}


def _resolve(p) -> Path:
    p = Path(p)
    return p if p.is_absolute() else media.ROOT / p


def _defect(scene, typ, measured, threshold, severity, unit=""):
    return {"scene": scene, "type": typ, "measured": round(float(measured), 4), "threshold": threshold,
            "severity": round(float(max(0.0, severity)), 4), "unit": unit}


def _dead_runs(frames, fps):
    """Longest run (seconds) of near-black frames and of frozen frames."""
    lum = [float(media.rel_luminance(f[::4, ::4]).mean()) for f in frames]
    diffs = [float(np.abs(frames[i].astype(np.int16) - frames[i - 1].astype(np.int16)).mean())
             for i in range(1, len(frames))]
    def longest(flags):
        best = cur = 0
        for fl in flags:
            cur = cur + 1 if fl else 0
            best = max(best, cur)
        return best
    black_s = longest([v < THRESH["dead_luma"] for v in lum]) / fps
    frozen_s = (longest([d < THRESH["frozen_diff"] for d in diffs]) + 1) / fps if diffs else 0.0
    if frozen_s <= 1.0 / fps + 1e-9:
        frozen_s = 0.0
    return black_s, frozen_s


def _audit_scene(scene, frames=None, fps=30.0):
    cap = scene["caption"]
    out = []
    plate, pfps = media.read_frames(_resolve(scene["clip"]))
    worst = min(media.caption_contrast(f, cap) for f in media.sample_frames(plate))
    if worst < THRESH["contrast"]:
        out.append(_defect(scene["id"], "LOW_CONTRAST", worst, THRESH["contrast"],
                           (THRESH["contrast"] - worst) / THRESH["contrast"], ":1"))
    edge = min(cap["x"], cap["y"], 1 - (cap["x"] + cap["w"]), 1 - (cap["y"] + cap["h"]))
    if edge < THRESH["margin"]:
        out.append(_defect(scene["id"], "MARGIN_CLIP", edge, THRESH["margin"],
                           (THRESH["margin"] - edge) / THRESH["margin"], "frac"))
    wps = len(cap["text"].split()) / float(scene["duration_s"])
    if wps > THRESH["wps"]:
        out.append(_defect(scene["id"], "TEXT_TOO_LONG", wps, THRESH["wps"], (wps - THRESH["wps"]) / THRESH["wps"], "w/s"))
    if cap.get("scrim", 0) > 0:  # guard-only check: did the scrim crush the blacks under the box?
        px = media.box_pixels(media.sample_frames(plate)[2], cap).astype(float) * (1 - cap["scrim"])
        share = float((media.rel_luminance(px) < 0.004).mean())
        if share > THRESH["crushed_share"]:
            out.append(_defect(scene["id"], "GRADE_CLIP", share, THRESH["crushed_share"],
                               (share - THRESH["crushed_share"]) / THRESH["crushed_share"], "share"))
    fr, f_fps = (frames, fps) if frames is not None else (plate, pfps)
    black_s, frozen_s = _dead_runs(fr, f_fps)
    for kind, val, lim in (("black", black_s, THRESH["dead_min_s"]), ("frozen", frozen_s, THRESH["frozen_min_s"])):
        if val >= lim:
            d = _defect(scene["id"], "DEAD_FRAME", val, lim, (val - lim) / lim, "s")
            d["kind"] = kind
            out.append(d)
            break
    return out


def audit_video(video_path: str, storyboard: dict) -> dict:
    """{"defects":[...], "score": float, "all_pass": bool}. Dead frames are read from the rendered video
    (single-scene storyboards) or from each clean plate (multi-scene)."""
    scenes = storyboard["scenes"]
    frames = fps = None
    if video_path and len(scenes) == 1 and _resolve(video_path).exists():
        frames, fps = media.read_frames(_resolve(video_path))
    defects = []
    for sc in scenes:
        defects += _audit_scene(sc, frames, fps or 30.0)
    n_checks = 4 * len(scenes)
    failed = len({(d["scene"], d["type"]) for d in defects if d["type"] != "GRADE_CLIP"})
    return {"defects": defects, "score": round(1 - failed / n_checks, 4), "all_pass": not defects}


def decide(defect: dict, policy: dict, budget: dict) -> dict:
    tried = set(budget.get("tried_rungs", {}).get(f"{defect['scene']}:{defect['type']}", []))
    band = policy.get("marginal_band", MARGINAL_BAND)
    if defect["severity"] <= band and defect["type"] != "DEAD_FRAME":
        return {"decision": "accept", "rung": "", "by": "policy",
                "reason": f"Marginal ({defect['measured']} vs {defect['threshold']}); fix risks damaging the shot"}
    if budget.get("rounds_left", 1) <= 0:
        return {"decision": "escalate", "rung": "", "by": "policy", "reason": "Needs human review; cap reached"}
    for rung in RUNGS.get(defect["type"], []):
        if rung not in tried:
            return {"decision": "patch", "rung": rung, "by": "policy",
                    "reason": f"{defect['type']} {defect['measured']} vs {defect['threshold']}; applying {rung}"}
    return {"decision": "escalate", "rung": "", "by": "policy", "reason": "Needs human review; no rung left"}


def _apply(rung, cap, scene):
    cap = dict(cap)
    if rung == "set_scrim":
        cap["scrim"] = 0.95 if scene.get("_crush") else 0.6
    elif rung == "flip_color":
        cap["color"] = "#000000" if cap["color"].upper() != "#000000" else "#FFFFFF"
    elif rung == "shift_caption":
        cap["y"] = min(1 - cap["h"], cap["y"] + 0.12)
    elif rung == "shrink_caption":
        cap["w"], cap["h"] = cap["w"] * 0.85, cap["h"] * 0.85
        cap["x"], cap["y"] = 0.5 - cap["w"] / 2, min(cap["y"], 0.95 - cap["h"])
    elif rung == "trim_words":
        n = max(1, int(3.0 * scene["duration_s"]))
        cap["text"] = " ".join(cap["text"].split()[:n])
    return cap


def _storyboard(brief, footage):
    scenes = []
    for i, clip in enumerate(footage[:3]):
        frames, fps = media.read_frames(_resolve(clip))
        scenes.append({"id": f"s{i + 1}", "duration_s": round(len(frames) / fps, 3), "script_line": brief,
                       "source": "footage", "clip": str(clip),
                       "caption": {"text": "Ship your launch video today", "x": 0.1, "y": 0.72, "w": 0.8, "h": 0.14,
                                   "font_px": 22, "color": "#FFFFFF", "scrim": 0.0}})
    return {"brief": brief, "aspect": "16:9", "scenes": scenes}


def run_harness(brief: str, footage: list, route: str = "F", ablate=(), mode: str = "full",
                out_dir: str = "runs/_work/last", config_overlay: dict | None = None) -> dict:
    t0 = time.time()
    ablate = list(ablate or [])
    inject = {i["scene"]: i["first_rung"] for i in (config_overlay or {}).get("inject", [])}
    sb = _storyboard(brief, footage)
    if (config_overlay or {}).get("stub_scene_edits"):
        for sc in sb["scenes"]:
            sc.update(config_overlay["stub_scene_edits"].get(sc["id"], {}))
            if "caption" in config_overlay["stub_scene_edits"].get(sc["id"], {}):
                sc["caption"] = {**_storyboard(brief, footage)["scenes"][0]["caption"], **sc["caption"]}
    if mode == "always_scrim":
        for sc in sb["scenes"]:
            sc["caption"]["scrim"] = 0.6
    a1 = audit_video("", sb)
    rounds = [{"n": 1, "video": "v1.mp4", "score": a1["score"], "all_pass": a1["all_pass"], "defects": a1["defects"]}]
    traces, accepted, escalated = [], 0, 0
    if mode == "full":
        tried, cur = {}, a1
        for d in [x for x in a1["defects"] if x["type"] != "GRADE_CLIP"]:
            key = f"{d['scene']}:{d['type']}"
            while True:
                dec = decide(d, {}, {"tried_rungs": tried})
                forced = d["scene"] in inject and not tried.get(key)
                if forced:
                    dec = {"decision": "patch", "rung": inject[d["scene"]], "by": "policy", "reason": "injected first rung"}
                tr = {"round": 1, "scene": d["scene"], "defect": d["type"], "observe": {"measured": d["measured"], "severity": d["severity"]},
                      "decide": dec, "act": {}, "verify": {}, "outcome": "accepted", "injected": bool(forced), "cost": 0.0}
                if dec["decision"] != "patch":
                    tr["outcome"] = "accepted" if dec["decision"] == "accept" else "escalated"
                    accepted += dec["decision"] == "accept"
                    escalated += dec["decision"] == "escalate"
                    traces.append(tr)
                    break
                tried.setdefault(key, []).append(dec["rung"])
                sc = next(s for s in sb["scenes"] if s["id"] == d["scene"])
                before = dict(sc["caption"])
                trial = copy.deepcopy(sb)
                tsc = next(s for s in trial["scenes"] if s["id"] == d["scene"])
                tsc["caption"] = _apply(dec["rung"], before, sc)
                tr["act"] = {"before": before, "after": tsc["caption"]}
                after = audit_video("", trial)
                old = {(x["scene"], x["type"]) for x in cur["defects"]}
                new = [x for x in after["defects"] if (x["scene"], x["type"]) not in old]
                fixed = not any(x["scene"] == d["scene"] and x["type"] == d["type"] for x in after["defects"])
                tr["verify"] = {"target_improved": fixed, "new_defects": new, "score_before": cur["score"], "score_after": after["score"]}
                if "no_verify" in ablate or (fixed and not new):
                    sb, cur, tr["outcome"] = trial, after, "committed"
                    traces.append(tr)
                    break
                tr["outcome"] = "rolled_back"
                traces.append(tr)
        final = audit_video("", sb)
        rounds.append({"n": 2, "video": "v2.mp4", "score": final["score"], "all_pass": final["all_pass"], "defects": final["defects"]})
    last = rounds[-1]
    shipped = len(last["defects"])
    status = "all_pass" if last["all_pass"] else ("escalated" if escalated else ("accepted_marginal" if accepted else "cap_reached"))
    run = {"schema_version": 1, "fixture": False,
           "manifest": {"run_id": Path(out_dir).name, "brief": brief, "route": route, "config_hash": "stub",
                        "started_at": datetime.now(timezone.utc).isoformat(timespec="seconds"), "total_cost_usd": 0.0,
                        "runtime_s": round(time.time() - t0, 3), "ablate": ablate, "mode": mode, "models": {"engine": "stub"}},
           "scenes": [{"id": s["id"], "script_line": s["script_line"], "caption": s["caption"]["text"], "source": "footage",
                       "duration_s": s["duration_s"]} for s in sb["scenes"]],
           "rounds": rounds, "traces": traces,
           "final": {"status": status, "video": last["video"], "shipped_defects": shipped, "accepted": accepted, "escalated": escalated}}
    out = _resolve(out_dir)
    out.mkdir(parents=True, exist_ok=True)
    text = json.dumps(run, indent=2)
    (out / "run.json").write_text(text, encoding="utf-8")
    (out / "run.js").write_text(f"window.RESHOOT_RUN = {text};\n", encoding="utf-8")
    return run
