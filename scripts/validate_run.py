#!/usr/bin/env python3
"""Validate a run folder against contracts/run.schema.json.

Usage:  python scripts/validate_run.py runs/demo
        python scripts/validate_run.py fixtures/fixture_run

Checks (errors fail, warnings print):
  - run.json and run.js both exist and hold the same data (the dashboard reads run.js, tools read run.json)
  - schema-valid (JSON Schema draft 2020-12)
  - every relative path (thumb, video, scene_states[].frame, final.video) exists inside the run folder
  - fixture=true is only allowed under fixtures/, never under runs/
  - accepted-counts-as-shipped: final.shipped_defects equals the defects left in the last round (warning)
"""
import json
import sys
from pathlib import Path

from jsonschema import Draft202012Validator

ROOT = Path(__file__).resolve().parent.parent


def load_js(path: Path):
    text = path.read_text(encoding="utf-8")
    body = text.split("=", 1)[1].rsplit(";", 1)[0]
    return json.loads(body)


def main(argv):
    if len(argv) != 2:
        print(__doc__)
        return 2
    run_dir = Path(argv[1]).resolve()
    errors, warnings = [], []
    jpath, spath = run_dir / "run.json", run_dir / "run.js"
    for p in (jpath, spath):
        if not p.exists():
            errors.append(f"missing {p.name} in {run_dir}")
    if errors:
        print("\n".join("ERROR: " + e for e in errors))
        return 1

    data = json.loads(jpath.read_text(encoding="utf-8"))
    try:
        if load_js(spath) != data:
            errors.append("run.js and run.json differ")
    except Exception as exc:  # noqa: BLE001 - report any parse problem plainly
        errors.append(f"run.js is not `window.RESHOOT_RUN = {{...}};` ({exc})")

    schema = json.loads((ROOT / "contracts" / "run.schema.json").read_text(encoding="utf-8"))
    for err in sorted(Draft202012Validator(schema).iter_errors(data), key=lambda e: list(e.path)):
        where = "/".join(str(x) for x in err.path) or "(root)"
        errors.append(f"schema: {where}: {err.message}")

    rel = [s.get("thumb") for s in data.get("scenes", [])]
    for r in data.get("rounds", []):
        rel.append(r.get("video"))
        rel += [st.get("frame") for st in r.get("scene_states", [])]
    rel.append(data.get("final", {}).get("video"))
    for p in sorted({x for x in rel if x}):
        if not (run_dir / p).exists():
            errors.append(f"path not found in run folder: {p}")

    try:
        parts = run_dir.relative_to(ROOT).parts
    except ValueError:
        parts = ()
    if data.get("fixture") and parts[:1] == ("runs",):
        errors.append("fixture=true inside runs/: fixture data must never be a real run")
    if not data.get("fixture") and parts[:1] == ("fixtures",):
        warnings.append("fixture=false inside fixtures/")

    rounds = data.get("rounds", [])
    final = data.get("final", {})
    if rounds and "shipped_defects" in final and final["shipped_defects"] != len(rounds[-1].get("defects", [])):
        warnings.append(
            f"final.shipped_defects={final['shipped_defects']} but the last round still has "
            f"{len(rounds[-1].get('defects', []))} defects (accepted ones count as shipped)"
        )
    n_acc = sum(1 for t in data.get("traces", []) if t.get("outcome") == "accepted")
    if "accepted" in final and final["accepted"] != n_acc:
        warnings.append(f"final.accepted={final['accepted']} but {n_acc} traces have outcome=accepted")

    for w in warnings:
        print("WARN: " + w)
    for e in errors:
        print("ERROR: " + e)
    if errors:
        return 1
    print(f"OK: {run_dir.name} is valid ({len(data.get('traces', []))} traces, {len(rounds)} rounds)")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
