# evidence status log. Append-only; ONLY the evidence role writes here. One line per milestone or blocker.
# Format: [HH:MM] done / blocked / next
[16:43] done: B3 inject_faults.py --all (5 faults x 3 severities + clean control per clip, dev/test by clip, 2 interaction case specs); evidence/stub_engine.py + engine_adapter.py. next: benchmark.py, README skeleton. blocked: footage/ is empty (human)
[16:47] done: B4 benchmark.py on stub (proof validates outside runs/), bias test, README skeleton + evidence/make_readme_tables.py. next: real numbers after M2; need footage/ + survey file from human
[17:02] done: 10 public-domain NASA clips (evidence/fetch_footage.py), runs/faults built: 160 labelled cases 5 dev/5 test clips + 2 interaction cases; LICENSE MIT; no survey (human decision). stub dry run: dark night clips trip the stub DEAD_FRAME (told engine). next: real engine numbers after M2
[17:14] done: dev-split detector numbers on Avi's audit_l1 (peek) posted to docs/requests/from_evidence.md for H6; DEAD_FRAME frozen false alarms on calm real shots. adapter scores detectors as soon as audit_l1 exists. next: re-run after engine tunes; arms/cases need harness+director
[17:19] M1: PR #1 (vinamra-experience) opened, rehearsal green, waiting for the human to press Create a merge commit. avi-engine held: 1 engine test fails on macOS (request sent).
[17:24] M1 merged: PR #1 vinamra-experience (merge commit 06495f6), integration_check green, tagged integration-M1. avi-engine still held (macOS test failure). Vinamra: run bash scripts/sync.sh
