import json
import subprocess
import sys
from pathlib import Path

import pytest

import benchmark

ROOT = Path(__file__).resolve().parents[2]


@pytest.fixture(scope="module")
def stub_proof(synth_faults, tmp_path_factory):
    faults, _ = synth_faults
    out = tmp_path_factory.mktemp("bench")
    benchmark.main(["--engine", "stub", "--faults", str(faults), "--out", str(out)])
    return out


def test_stub_proof_is_schema_valid_outside_runs(stub_proof):
    r = subprocess.run([sys.executable, str(ROOT / "scripts" / "validate_proof.py"), str(stub_proof)],
                       capture_output=True, text=True)
    assert r.returncode == 0, r.stdout + r.stderr


def test_proof_js_matches_json(stub_proof):
    data = json.loads((stub_proof / "proof.json").read_text(encoding="utf-8"))
    js = (stub_proof / "proof.js").read_text(encoding="utf-8")
    assert js.startswith("window.RESHOOT_PROOF = ")
    assert json.loads(js.split("=", 1)[1].rsplit(";", 1)[0]) == data
    assert data["source"]["engine"] == "stub"
    assert data["thresholds_frozen"] is False
    assert {d["split"] for d in data["detectors"]} == {"dev"}, "test split must not be scored before FROZEN"
    assert {a["arm"] for a in data["arms"]} == {"A", "B", "C1", "C2"}
    assert all(c["injected"] for c in data["cases"])


def test_stub_proof_refused_under_runs(synth_faults):
    faults, _ = synth_faults
    with pytest.raises(SystemExit):
        benchmark.main(["--engine", "stub", "--faults", str(faults), "--out", "runs/_work/x", "--skip-arms", "--skip-cases"])


def _run(mode, rounds, traces, scenes=("s1", "s2", "s3")):
    return {"manifest": {"mode": mode, "total_cost_usd": 0.0, "runtime_s": 1.0},
            "scenes": [{"id": s} for s in scenes], "rounds": rounds, "traces": traces}


def test_accepted_defect_counts_as_shipped():
    v1 = {"n": 1, "defects": [{"scene": "s1", "type": "LOW_CONTRAST"}]}
    tr = [{"scene": "s1", "decide": {"decision": "accept"}, "outcome": "accepted"}]
    m = benchmark.arm_metrics(_run("full", [v1, dict(v1, n=2)], tr), {("s1", "LOW_CONTRAST")})
    assert m["accepted_defects"] == 1 and m["shipped_defects"] == 1


def test_unverified_repair_that_breaks_something_is_shipped_and_counted():
    v1 = {"n": 1, "defects": [{"scene": "s1", "type": "LOW_CONTRAST"}]}
    v2 = {"n": 2, "defects": [{"scene": "s1", "type": "MARGIN_CLIP"}]}
    tr = [{"scene": "s1", "decide": {"decision": "patch"}, "outcome": "committed"}]
    m = benchmark.arm_metrics(_run("full", [v1, v2], tr), {("s1", "LOW_CONTRAST")})
    assert m["shipped_defects"] == 1 and m["repairs_committed"] == 1 and m["wrongly_changed"] == 0


def test_always_scrim_changes_good_scenes():
    v1 = {"n": 1, "defects": [{"scene": "s1", "type": "LOW_CONTRAST"}]}
    m = benchmark.arm_metrics(_run("always_scrim", [dict(v1, defects=[])], []), {("s1", "LOW_CONTRAST")})
    assert m["wrongly_changed"] == 2 and m["shipped_defects"] == 0
