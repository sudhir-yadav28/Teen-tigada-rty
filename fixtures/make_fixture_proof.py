#!/usr/bin/env python3
"""Writes fixtures/fixture_proof/proof.json and proof.js. FAKE numbers, only for building the Proof tab.

Usage: python fixtures/make_fixture_proof.py
Every row is derived from counts, so scripts/validate_proof.py passes. fixture=true makes the dashboard show the FIXTURE ribbon.
"""
import json
from pathlib import Path

OUT = Path(__file__).resolve().parent / "fixture_proof"


def det(name, split, tp, fp, fn, tn):
    n_pos, n_neg = tp + fn, fp + tn
    return {
        "detector": name, "split": split, "n_pos": n_pos, "n_neg": n_neg, "tp": tp, "fp": fp, "fn": fn, "tn": tn,
        "precision": tp / (tp + fp) if tp + fp else None,
        "recall": tp / (tp + fn) if tp + fn else None,
        "false_alarm_rate": fp / (fp + tn) if fp + tn else None,
    }


def sev(name, level, n, caught):
    return {"detector": name, "severity": level, "n": n, "caught": caught, "share_caught": caught / n if n else None}


def arm(arm_id, label, mode, ablate, **kw):
    base = {"arm": arm_id, "label": label, "mode": mode, "ablate": ablate, "n_runs": 12, "defects_injected": 24,
            "accepted_defects": 0, "wrongly_changed": 0, "repairs_attempted": 0, "repairs_committed": 0,
            "repairs_rolled_back": 0, "escalated": 0, "rounds": 0, "cost_usd": 0.0, "runtime_s": 0.0}
    base.update(kw)
    return base


proof = {
    "schema_version": 1,
    "fixture": True,
    "generated_at": "2000-01-01T00:00:00Z",
    "thresholds_frozen": True,
    "source": {"engine": "stub", "n_clips": {"dev": 8, "test": 8}, "config_hash": "fixture", "seed": 0,
               "machine": "FIXTURE (fake numbers)", "inject_manifest": "fixtures/fixture_proof/labels.json"},
    "detectors": [
        det("LOW_CONTRAST", "dev", 11, 1, 1, 29), det("LOW_CONTRAST", "test", 10, 2, 2, 28),
        det("MARGIN_CLIP", "dev", 9, 0, 1, 30), det("MARGIN_CLIP", "test", 8, 1, 2, 29),
        det("DEAD_FRAME", "dev", 6, 0, 0, 34), det("DEAD_FRAME", "test", 6, 0, 0, 34),
        det("TEXT_TOO_LONG", "dev", 7, 2, 1, 30), det("TEXT_TOO_LONG", "test", 6, 1, 2, 31),
    ],
    "severity": [sev(d, lvl, 8, c) for d, cs in
                 (("LOW_CONTRAST", (4, 7, 8)), ("MARGIN_CLIP", (5, 7, 8)), ("DEAD_FRAME", (8, 8, 8)), ("TEXT_TOO_LONG", (3, 6, 8)))
                 for lvl, c in zip((1, 2, 3), cs)],
    "arms": [
        arm("A", "Ship it (no checks)", "ship_unchecked", [], shipped_defects=24),
        arm("B", "Always-on scrim", "always_scrim", [], shipped_defects=17, wrongly_changed=18),
        arm("C1", "Repairs, no verify", "full", ["no_verify"], shipped_defects=9, wrongly_changed=4,
            repairs_attempted=20, repairs_committed=20, rounds=14, cost_usd=0.0, runtime_s=310.0),
        arm("C2", "Full harness", "full", [], shipped_defects=3, accepted_defects=2, wrongly_changed=1,
            repairs_attempted=22, repairs_committed=17, repairs_rolled_back=5, escalated=2, rounds=18,
            cost_usd=0.0, runtime_s=402.0),
    ],
    "cases": [
        {"id": "case_scrim", "kind": "scrim_crushes_blacks", "injected": True, "outcome": "rolled_back",
         "run": "fixtures/fixture_proof/case_scrim"},
        {"id": "case_margin", "kind": "caption_move_clips_margin", "injected": True, "outcome": "rolled_back",
         "run": "fixtures/fixture_proof/case_margin"},
    ],
    "survey": {"n_asked": 5, "n_replied": 3,
               "quotes": [{"who": "FIXTURE person, FIXTURE role", "text": "FIXTURE quote, not a real answer.", "consent": True}]},
}

OUT.mkdir(parents=True, exist_ok=True)
(OUT / "proof.json").write_text(json.dumps(proof, indent=2) + "\n", encoding="utf-8")
(OUT / "proof.js").write_text("window.RESHOOT_PROOF = " + json.dumps(proof, indent=2) + ";\n", encoding="utf-8")
(OUT / "README.txt").write_text(
    "FAKE numbers for building the Proof tab. fixture=true. Never copy anything from here into the README, video or runs/.\n"
    "Regenerate: python fixtures/make_fixture_proof.py   Check: python scripts/validate_proof.py fixtures/fixture_proof\n",
    encoding="utf-8")
print("wrote", OUT)
