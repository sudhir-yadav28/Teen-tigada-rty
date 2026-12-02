#!/usr/bin/env python3
"""Derive fixtures/fixture_escalated from fixtures/fixture_run (run make_fixture_assets.py first).

    python fixtures/make_fixture_escalated.py

Same fake frames. Round 2 keeps a DEAD_FRAME defect on s2 that the policy escalates, so the dashboard can
design the escalated state. FIXTURE data only: never ship it.
"""
import json
import shutil
from pathlib import Path

HERE = Path(__file__).resolve().parent
SRC, DST = HERE / "fixture_run", HERE / "fixture_escalated"

run = json.loads((SRC / "run.json").read_text(encoding="utf-8"))
run["manifest"]["run_id"] = "fixture-escalated"
box = {"x": 0.10, "y": 0.10, "w": 0.80, "h": 0.60}
defect = {"scene": "s2", "type": "DEAD_FRAME", "measured": 0.31, "threshold": 0.05, "unit": "s frozen share",
          "severity": 5.2, "bbox": box}
run["rounds"][1]["defects"].append(defect)
run["rounds"][1]["all_pass"] = False
run["traces"].append({
    "round": 2, "scene": "s2", "defect": "DEAD_FRAME",
    "observe": {"frozen_share": 0.31},
    "decide": {"decision": "escalate", "reason": "Footage is frozen; no caption repair can fix it and rerolling is not allowed on route F.", "by": "policy"},
    "act": {}, "verify": {}, "outcome": "escalated", "injected": False, "cost": 0.0,
})
run["final"] = {"status": "escalated", "video": "v2.mp4", "shipped_defects": len(run["rounds"][1]["defects"]),
                "accepted": run["final"].get("accepted", 0), "escalated": 1}
if DST.exists():
    shutil.rmtree(DST)
shutil.copytree(SRC, DST)
text = json.dumps(run, indent=2, ensure_ascii=False)
(DST / "run.json").write_text(text + "\n", encoding="utf-8")
(DST / "run.js").write_text("window.RESHOOT_RUN = " + text + ";\n", encoding="utf-8")
print("wrote", DST)
