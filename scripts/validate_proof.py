#!/usr/bin/env python3
"""Validate a proof folder against contracts/proof.schema.json.

Usage:  python scripts/validate_proof.py runs/benchmark
        python scripts/validate_proof.py fixtures/fixture_proof

Errors fail, warnings print. Checks:
  - proof.json and proof.js both exist and hold the same data (the dashboard reads proof.js)
  - schema-valid (JSON Schema draft 2020-12)
  - arithmetic: tp+fn = n_pos, fp+tn = n_neg, precision/recall/false_alarm_rate match the counts,
    share_caught = caught/n, shipped >= accepted, committed + rolled_back <= attempted
  - honesty rules: fixture=true never under runs/; a stub engine never under runs/ unless fixture;
    test-split rows only after thresholds_frozen=true (the test split is scored once)
  - every case.run folder exists (real proofs only)
  - warning if arms C1 and C2 are missing (the ablation is a never-cut item)
"""
import json
import sys
from pathlib import Path

from jsonschema import Draft202012Validator

ROOT = Path(__file__).resolve().parent.parent
TOL = 1e-6


def load_js(path: Path):
    text = path.read_text(encoding="utf-8")
    body = text.split("=", 1)[1].rsplit(";", 1)[0]
    return json.loads(body)


def ratio(num, den):
    return None if den == 0 else num / den


def close(a, b):
    if a is None or b is None:
        return a is None and b is None
    return abs(a - b) <= TOL


def main(argv):
    if len(argv) != 2:
        print(__doc__)
        return 2
    folder = Path(argv[1]).resolve()
    errors, warnings = [], []
    jpath, spath = folder / "proof.json", folder / "proof.js"
    for p in (jpath, spath):
        if not p.exists():
            errors.append(f"missing {p.name} in {folder}")
    if errors:
        print("\n".join("ERROR: " + e for e in errors))
        return 1

    data = json.loads(jpath.read_text(encoding="utf-8"))
    try:
        if load_js(spath) != data:
            errors.append("proof.js and proof.json differ")
    except Exception as exc:  # noqa: BLE001 - report any parse problem plainly
        errors.append(f"proof.js is not `window.RESHOOT_PROOF = {{...}};` ({exc})")

    schema = json.loads((ROOT / "contracts" / "proof.schema.json").read_text(encoding="utf-8"))
    for err in sorted(Draft202012Validator(schema).iter_errors(data), key=lambda e: list(e.path)):
        where = "/".join(str(x) for x in err.path) or "(root)"
        errors.append(f"schema: {where}: {err.message}")

    for i, d in enumerate(data.get("detectors", [])):
        tag = f"detectors[{i}] {d.get('detector')}/{d.get('split')}"
        try:
            if d["tp"] + d["fn"] != d["n_pos"]:
                errors.append(f"{tag}: tp+fn != n_pos")
            if d["fp"] + d["tn"] != d["n_neg"]:
                errors.append(f"{tag}: fp+tn != n_neg")
            if not close(d["precision"], ratio(d["tp"], d["tp"] + d["fp"])):
                errors.append(f"{tag}: precision does not match tp/(tp+fp)")
            if not close(d["recall"], ratio(d["tp"], d["tp"] + d["fn"])):
                errors.append(f"{tag}: recall does not match tp/(tp+fn)")
            if not close(d["false_alarm_rate"], ratio(d["fp"], d["fp"] + d["tn"])):
                errors.append(f"{tag}: false_alarm_rate does not match fp/(fp+tn)")
        except (KeyError, TypeError):
            pass  # the schema errors above already say what is missing

    for i, s in enumerate(data.get("severity", [])):
        try:
            if s["caught"] > s["n"]:
                errors.append(f"severity[{i}] {s.get('detector')}: caught > n")
            if not close(s["share_caught"], ratio(s["caught"], s["n"])):
                errors.append(f"severity[{i}] {s.get('detector')}: share_caught does not match caught/n")
        except (KeyError, TypeError):
            pass

    for i, a in enumerate(data.get("arms", [])):
        tag = f"arms[{i}] {a.get('arm')}"
        try:
            if a["accepted_defects"] > a["shipped_defects"]:
                errors.append(f"{tag}: accepted_defects > shipped_defects (accepted ones count as shipped)")
            if a["repairs_committed"] + a["repairs_rolled_back"] > a["repairs_attempted"]:
                errors.append(f"{tag}: committed + rolled_back > attempted")
            if a["shipped_defects"] > a["defects_injected"] + a["wrongly_changed"]:
                warnings.append(f"{tag}: shipped_defects exceeds injected + wrongly changed; check the counting")
        except (KeyError, TypeError):
            pass

    try:
        parts = folder.relative_to(ROOT).parts
    except ValueError:
        parts = ()
    in_runs = parts[:1] == ("runs",)
    if data.get("fixture") and in_runs:
        errors.append("fixture=true inside runs/: fixture data must never be real proof")
    if not data.get("fixture") and parts[:1] == ("fixtures",):
        warnings.append("fixture=false inside fixtures/")
    if in_runs and data.get("source", {}).get("engine") == "stub":
        errors.append("source.engine is 'stub' inside runs/: only numbers from the real engine may be committed there")
    has_test = any(d.get("split") == "test" for d in data.get("detectors", []))
    if has_test and not data.get("thresholds_frozen") and not data.get("fixture"):
        errors.append("test-split rows exist but thresholds_frozen is not true (the test split is scored once, after FROZEN)")
    if not data.get("fixture"):
        for c in data.get("cases", []):
            if not (ROOT / c.get("run", "")).exists():
                errors.append(f"case {c.get('id')}: run folder not found: {c.get('run')}")
        arm_ids = {a.get("arm") for a in data.get("arms", [])}
        if not {"C1", "C2"} <= arm_ids:
            warnings.append("arms C1 and C2 are not both present (C1 vs C2 is a never-cut result)")

    for w in warnings:
        print("WARN: " + w)
    for e in errors:
        print("ERROR: " + e)
    if errors:
        return 1
    print(f"OK: {folder.name} is valid ({len(data.get('detectors', []))} detector rows, {len(data.get('arms', []))} arms)")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
