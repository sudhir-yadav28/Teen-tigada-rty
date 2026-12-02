#!/usr/bin/env python3
"""Benchmark (B4): detector precision/recall/false alarms per split, severity curve, arms A, B, C1, C2,
the 2 labelled interaction cases, survey. Writes proof.json AND proof.js (contracts/proof.schema.json).

    python benchmark.py --engine real                       # dev split only (before FROZEN)
    python benchmark.py --engine real --frozen              # after the human says FROZEN: test split scored once
    python benchmark.py --engine stub --faults runs/_work/faults_synth --out runs/_work/bench_stub

Rules enforced here:
  - a stub-engine proof is never written under runs/ (validate_proof.py rejects it too)
  - test-split rows only with --frozen; the test split is scored ONCE per config hash (runs/benchmark/test_scored.json)
  - every number comes from an engine call on a labelled case; accepted defects count as shipped
The engine is reached only through evidence/engine_adapter.py.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import platform
import tempfile
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT))
from evidence.engine_adapter import load_engine  # noqa: E402

DETECTORS = ["LOW_CONTRAST", "MARGIN_CLIP", "DEAD_FRAME", "TEXT_TOO_LONG"]
ARMS = [
    {"arm": "A", "label": "Ship it (no checks)", "mode": "ship_unchecked", "ablate": []},
    {"arm": "B", "label": "Always-on scrim", "mode": "always_scrim", "ablate": []},
    {"arm": "C1", "label": "Repairs, no verify", "mode": "full", "ablate": ["no_verify"]},
    {"arm": "C2", "label": "Full harness", "mode": "full", "ablate": []},
]
REAL_DEFECTS = set(DETECTORS) | {"FLICKER", "GRADE_CLIP", "DRIFT", "ARTIFACT", "CONTINUITY"}


def rp(p) -> Path:
    p = Path(p)
    return p if p.is_absolute() else ROOT / p


def rel(p) -> str:
    try:
        return Path(p).resolve().relative_to(ROOT).as_posix()
    except ValueError:
        return Path(p).as_posix()


def ratio(a, b):
    return None if b == 0 else a / b


def config_hash(extra: dict) -> str:
    h = hashlib.sha256()
    cfg = ROOT / "config.yaml"
    h.update(cfg.read_bytes() if cfg.exists() else b"no-config")
    h.update(json.dumps(extra, sort_keys=True).encode())
    return h.hexdigest()[:12]


def abs_storyboard(sb: dict) -> dict:
    sb = json.loads(json.dumps(sb))
    for sc in sb["scenes"]:
        sc["clip"] = str(rp(sc["clip"]))
    return sb


# ---------------------------------------------------------------- detectors


def score_detectors(engine, labels, splits):
    per_case, rows, sev_rows = [], [], []
    for case in labels["cases"]:
        if case["split"] not in splits:
            continue
        sb = abs_storyboard(json.loads(rp(case["storyboard"]).read_text(encoding="utf-8")))
        t0 = time.time()
        audit = engine.audit_video(str(rp(case["video"])), sb)
        found = sorted({d["type"] for d in audit.get("defects", [])})
        per_case.append({"id": case["id"], "split": case["split"], "fault": case["fault"], "severity": case["severity"],
                         "expected": case["expected"], "found": found, "score": audit.get("score"),
                         "defects": audit.get("defects", []), "audit_s": round(time.time() - t0, 3)})
    for split in splits:
        cs = [c for c in per_case if c["split"] == split]
        if not cs:
            continue
        for det in DETECTORS:
            tp = sum(1 for c in cs if det in c["expected"] and det in c["found"])
            fn = sum(1 for c in cs if det in c["expected"] and det not in c["found"])
            fp = sum(1 for c in cs if det not in c["expected"] and det in c["found"])
            tn = sum(1 for c in cs if det not in c["expected"] and det not in c["found"])
            rows.append({"detector": det, "split": split, "n_pos": tp + fn, "n_neg": fp + tn, "tp": tp, "fp": fp,
                         "fn": fn, "tn": tn, "precision": ratio(tp, tp + fp), "recall": ratio(tp, tp + fn),
                         "false_alarm_rate": ratio(fp, fp + tn),
                         "false_alarms_on_clean_clips": sum(1 for c in cs if c["fault"] == "clean" and det in c["found"]),
                         "n_clean_clips": sum(1 for c in cs if c["fault"] == "clean")})
    for det in DETECTORS:
        for sev in (1, 2, 3):
            cs = [c for c in per_case if det in c["expected"] and c["severity"] == sev]
            caught = sum(1 for c in cs if det in c["found"])
            sev_rows.append({"detector": det, "severity": sev, "n": len(cs), "caught": caught,
                             "share_caught": ratio(caught, len(cs)), "splits": sorted(set(splits))})
    return per_case, rows, sev_rows


# ---------------------------------------------------------------- arms


def footage_sets(labels, size=3):
    """Groups of `size` clean clips (dev clips first). Every arm gets exactly the same sets."""
    clips = sorted(labels["clips"], key=lambda c: (c["split"] != "dev", c["name"]))
    paths = [c["clean"] for c in clips]
    sets = [paths[i:i + size] for i in range(0, len(paths), size)]
    if sets and len(sets[-1]) < size and len(paths) >= size:
        sets[-1] = paths[-size:]
    return sets


def _scene_defects(rnd):
    return {(d["scene"], d["type"]) for d in rnd.get("defects", []) if d["type"] in REAL_DEFECTS}


def arm_metrics(run: dict, v1_ref: set) -> dict:
    """Counts for one run. v1_ref = (scene, type) defects in the shared v1 (same footage, same storyboard)."""
    rounds = run.get("rounds", [])
    last = rounds[-1] if rounds else {"defects": []}
    traces = run.get("traces", [])
    patched = [t for t in traces if t.get("decide", {}).get("decision") in ("patch", "reroll")]
    shipped = _scene_defects(last) if len(rounds) > 1 or run["manifest"].get("mode") != "ship_unchecked" else v1_ref
    defect_scenes = {s for s, _ in v1_ref}
    changed = {t["scene"] for t in traces if t.get("outcome") in ("committed", "rerolled")}
    if run["manifest"].get("mode") == "always_scrim":
        changed |= {s["id"] for s in run.get("scenes", [])}
    return {"defects_injected": len(v1_ref), "shipped_defects": len(shipped),
            "accepted_defects": sum(1 for t in traces if t.get("outcome") == "accepted"),
            "wrongly_changed": len(changed - defect_scenes),
            "repairs_attempted": len(patched),
            "repairs_committed": sum(1 for t in patched if t.get("outcome") in ("committed", "rerolled")),
            "repairs_rolled_back": sum(1 for t in patched if t.get("outcome") == "rolled_back"),
            "escalated": sum(1 for t in traces if t.get("outcome") == "escalated"),
            "rounds": len(rounds), "cost_usd": float(run["manifest"].get("total_cost_usd", 0.0) or 0.0),
            "runtime_s": run["manifest"].get("runtime_s")}


def run_arms(engine, labels, arm_ids, work: Path, brief: str):
    sets = footage_sets(labels)
    order = sorted([a for a in ARMS if a["arm"] in arm_ids], key=lambda a: a["arm"] != "C2")   # C2 first: it fixes v1
    v1_refs, per_run, out = {}, [], []
    for arm in order:
        tot = None
        for si, fs in enumerate(sets):
            od = work / "arms" / arm["arm"] / f"set{si}"
            run = engine.run_harness(brief, [str(rp(p)) for p in fs], route="F", ablate=list(arm["ablate"]),
                                     mode=arm["mode"], out_dir=str(od), config_overlay=None)
            if si not in v1_refs:
                v1_refs[si] = _scene_defects(run["rounds"][0]) if run.get("rounds") else set()
            m = arm_metrics(run, v1_refs[si])
            per_run.append({"arm": arm["arm"], "set": si, "footage": fs, "final_status": run["final"]["status"], **m})
            if tot is None:
                tot = dict(m, runtime_s=m["runtime_s"] or 0.0)
            else:
                for k, v in m.items():
                    tot[k] = (tot[k] or 0) + (v or 0)
        tot = tot or {}
        out.append({"arm": arm["arm"], "label": arm["label"], "mode": arm["mode"], "ablate": arm["ablate"],
                    "n_runs": len(sets), **{k: tot.get(k, 0) for k in
                                            ("defects_injected", "shipped_defects", "accepted_defects", "wrongly_changed",
                                             "repairs_attempted", "repairs_committed", "repairs_rolled_back",
                                             "escalated", "rounds", "cost_usd", "runtime_s")}})
    out.sort(key=lambda a: ["A", "B", "C1", "C2"].index(a["arm"]) if a["arm"] in ("A", "B", "C1", "C2") else 9)
    for a in out:
        a["runtime_s"] = round(a["runtime_s"] or 0.0, 3)
    return out, per_run, sets


# ---------------------------------------------------------------- interaction cases, survey


def run_cases(engine, labels, out_root: Path, commit_runs: bool):
    results = []
    for spec in labels.get("interaction_cases", []):
        run_dir = rp(spec["run"]) if commit_runs else out_root / "cases" / spec["kind"]
        overlay = dict(spec["config_overlay"])
        if engine.kind == "real":
            overlay.pop("stub_scene_edits", None)
        run = engine.run_harness(spec["brief"], [str(rp(p)) for p in spec["footage"]], route="F",
                                 out_dir=str(run_dir), config_overlay=overlay)
        inj = [t for t in run.get("traces", []) if t.get("injected")]
        outcome = inj[0]["outcome"] if inj else None
        if outcome == "rerolled" or outcome is None:
            print(f"  case {spec['id']}: no injected trace found (outcome {outcome}); reported as escalated=missing")
        results.append({"id": spec["id"], "kind": spec["kind"], "injected": True,
                        "outcome": outcome if outcome in ("committed", "rolled_back", "accepted", "escalated") else "escalated",
                        "outcome_raw": outcome, "run": rel(run_dir)})
    return results


def load_survey():
    p = ROOT / "runs" / "survey" / "survey.json"
    if not p.exists():
        return None
    s = json.loads(p.read_text(encoding="utf-8"))
    s["quotes"] = [q for q in s.get("quotes", []) if q.get("consent") is True]
    return s


# ---------------------------------------------------------------- main


def write_proof(proof: dict, out: Path):
    out.mkdir(parents=True, exist_ok=True)
    text = json.dumps(proof, indent=2)
    (out / "proof.json").write_text(text + "\n", encoding="utf-8")
    (out / "proof.js").write_text(f"window.RESHOOT_PROOF = {text};\n", encoding="utf-8")


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--engine", choices=["auto", "real", "stub"], default="auto")
    ap.add_argument("--faults", default=str(Path("runs") / "faults"))
    ap.add_argument("--out", default=str(Path("runs") / "benchmark"), help="stub: use a temp folder, never runs/")
    ap.add_argument("--arms", default="A,B,C1,C2")
    ap.add_argument("--frozen", action="store_true", help="human said FROZEN (H6): score the test split, once")
    ap.add_argument("--skip-arms", action="store_true")
    ap.add_argument("--skip-cases", action="store_true")
    ap.add_argument("--brief", default="A 15-second launch teaser for a small product, three scenes")
    args = ap.parse_args(argv)

    os.environ.setdefault("RESHOOT_CACHE_DIR", str(Path("cache") / "evidence"))
    engine = load_engine(args.engine)
    out = rp(args.out)
    in_runs = rel(out).startswith("runs/") and not rel(out).startswith("runs/_work")
    if engine.kind == "stub" and rel(out).startswith("runs/"):
        raise SystemExit(f"refusing: a stub-engine proof may not be written under runs/ (not even runs/_work, which "
                         f"integration_check validates). Use e.g. --out {Path(tempfile.gettempdir()) / 'reshoot_bench_stub'}")
    faults = rp(args.faults)
    labels = json.loads((faults / "labels.json").read_text(encoding="utf-8"))
    if in_runs and labels.get("footage_source") == "synthetic":
        raise SystemExit("refusing: synthetic-clip labels may not produce a proof under runs/.")
    splits = ["dev", "test"] if args.frozen else ["dev"]
    chash = config_hash({"faults": labels.get("generated_at")})
    lock = out / "test_scored.json"
    if args.frozen and in_runs and lock.exists():
        prev = json.loads(lock.read_text(encoding="utf-8"))
        if prev.get("config_hash") != chash:
            raise SystemExit(f"refusing: the test split was already scored with config {prev.get('config_hash')} "
                             f"(now {chash}). The test split is scored once.")

    if engine.run_harness is None and not (args.skip_arms and args.skip_cases):
        print("[bench] this engine has no run_harness/decide yet: scoring detectors only (arms and cases skipped)")
        args.skip_arms = args.skip_cases = True
    t0 = time.time()
    print(f"[bench] engine={engine.kind} ({engine.engine_dir}) splits={splits}")
    per_case, det_rows, sev_rows = score_detectors(engine, labels, splits)
    print(f"[bench] scored {len(per_case)} cases")
    work = Path(tempfile.gettempdir()) / "reshoot_bench" / engine.kind   # scratch runs stay out of runs/
    arms, per_run, sets = ([], [], [])
    if not args.skip_arms:
        arms, per_run, sets = run_arms(engine, labels, args.arms.split(","), work, args.brief)
        print(f"[bench] arms {[a['arm'] for a in arms]} on {len(sets)} footage sets")
    cases = [] if args.skip_cases else run_cases(engine, labels, out, commit_runs=in_runs)
    n_clips = {s: sum(1 for c in labels["clips"] if c["split"] == s) for s in ("dev", "test")}
    proof = {"schema_version": 1, "fixture": False,
             "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
             "thresholds_frozen": bool(args.frozen),
             "source": {"engine": engine.kind, "n_clips": n_clips, "config_hash": chash, "engine_commit": engine.commit,
                        "seed": labels.get("seed"), "models": {"engine": engine.kind},
                        "inject_manifest": rel(faults / "labels.json"),
                        "machine": f"{platform.system()} {platform.machine()} ({platform.platform(terse=True)})",
                        "footage_source": labels.get("footage_source"), "runtime_s": None},
             "detectors": det_rows, "severity": sev_rows, "arms": arms, "cases": cases}
    survey = load_survey()
    if survey:
        proof["survey"] = survey
    proof["source"]["runtime_s"] = round(time.time() - t0, 2)
    write_proof(proof, out)
    (out / "details.json").write_text(json.dumps({"per_case": per_case, "arm_runs": per_run, "footage_sets": sets},
                                                 indent=2), encoding="utf-8")
    if args.frozen and in_runs:
        lock.write_text(json.dumps({"config_hash": chash, "scored_at": proof["generated_at"]}, indent=2), encoding="utf-8")
    print(f"[bench] wrote {rel(out / 'proof.json')} and proof.js in {proof['source']['runtime_s']} s")


if __name__ == "__main__":
    main()
