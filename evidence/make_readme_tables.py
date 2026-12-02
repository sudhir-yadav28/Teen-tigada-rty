#!/usr/bin/env python3
"""Generate every results table in README.md from runs/ (no number is typed by hand).

    python evidence/make_readme_tables.py          # rewrite the tables between the markers in README.md
    python evidence/make_readme_tables.py --check  # exit 1 if README.md is out of date

Markers:  <!-- TABLE:name -->  ...generated...  <!-- /TABLE:name -->
Sources:  runs/benchmark/proof.json (real engine, never stub or fixture), runs/demo/run.json, runs/survey/survey.json.
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
README = ROOT / "README.md"
NOT_YET = "_Not measured yet: no real result in `{src}`. This slot fills itself when `{cmd}` has run._"


def load(rel):
    p = ROOT / rel
    if not p.exists():
        return None
    return json.loads(p.read_text(encoding="utf-8"))


def real_proof():
    p = load("runs/benchmark/proof.json")
    if not p or p.get("fixture") or p.get("source", {}).get("engine") != "real":
        return None
    return p


def pct(x):
    return "n/a" if x is None else f"{100 * x:.0f}%"


def t_detectors(p):
    if not p:
        return NOT_YET.format(src="runs/benchmark/proof.json", cmd="python benchmark.py --engine real")
    rows = ["| Detector | Split | Caught (recall) | Precision | False alarms on non-faulty cases | n faulty / n other |",
            "|---|---|---|---|---|---|"]
    for d in p["detectors"]:
        rows.append(f"| `{d['detector']}` | {d['split']} | {d['tp']} of {d['n_pos']} ({pct(d['recall'])}) | "
                    f"{pct(d['precision'])} | {d['fp']} of {d['n_neg']} ({pct(d['false_alarm_rate'])}) | "
                    f"{d['n_pos']} / {d['n_neg']} |")
    s = p["source"]
    rows.append("")
    rows.append(f"Clips: {s['n_clips']['dev']} dev, {s['n_clips']['test']} test (split by clip). "
                f"Thresholds frozen before test scoring: {'yes' if p.get('thresholds_frozen') else 'no, dev only so far'}. "
                f"Machine: {s.get('machine', '?')}. Engine commit `{s.get('engine_commit', '?')}`. "
                f"Labels: `{s.get('inject_manifest', '?')}`. All faults are injected (labelled).")
    return "\n".join(rows)


def t_severity(p):
    if not p or not p.get("severity"):
        return NOT_YET.format(src="runs/benchmark/proof.json", cmd="python benchmark.py --engine real")
    dets = sorted({s["detector"] for s in p["severity"]})
    rows = ["| Detector | Severity 1 (mild) | Severity 2 | Severity 3 (severe) |", "|---|---|---|---|"]
    for d in dets:
        cells = []
        for lvl in (1, 2, 3):
            s = next((x for x in p["severity"] if x["detector"] == d and x["severity"] == lvl), None)
            cells.append("n/a" if not s else f"{s['caught']} of {s['n']} ({pct(s['share_caught'])})")
        rows.append(f"| `{d}` | " + " | ".join(cells) + " |")
    return "\n".join(rows)


def t_arms(p):
    if not p or not p.get("arms"):
        return NOT_YET.format(src="runs/benchmark/proof.json", cmd="python benchmark.py --engine real")
    rows = ["| Arm | What it does | Runs | Defects in v1 | Shipped (incl. accepted) | Accepted | Good scenes changed | "
            "Repairs tried / kept / rolled back | Escalated | Cost USD | Time s |",
            "|---|---|---|---|---|---|---|---|---|---|---|"]
    for a in p["arms"]:
        name = f"**{a['arm']}**" if a["arm"] in ("C1", "C2") else a["arm"]
        rows.append(f"| {name} | {a['label']} | {a['n_runs']} | {a['defects_injected']} | {a['shipped_defects']} | "
                    f"{a['accepted_defects']} | {a['wrongly_changed']} | {a['repairs_attempted']} / "
                    f"{a['repairs_committed']} / {a['repairs_rolled_back']} | {a['escalated']} | "
                    f"{a.get('cost_usd', 0) or 0:.2f} | {a.get('runtime_s') or 0:.0f} |")
    c1 = next((a for a in p["arms"] if a["arm"] == "C1"), None)
    c2 = next((a for a in p["arms"] if a["arm"] == "C2"), None)
    if c1 and c2:
        rows.append("")
        rows.append(f"**C1 vs C2 (the ablation that matters):** without verification the harness shipped "
                    f"{c1['shipped_defects']} defect(s); with verification and the regression guard it shipped "
                    f"{c2['shipped_defects']}, rolling back {c2['repairs_rolled_back']} repair(s). "
                    f"Same footage, same cached storyboard (n = {c2['n_runs']} runs per arm, too small for significance).")
    return "\n".join(rows)


def t_cases(p):
    if not p or not p.get("cases"):
        return NOT_YET.format(src="runs/benchmark/proof.json", cmd="python benchmark.py --engine real")
    rows = ["| Case (injected) | What happened | Run |", "|---|---|---|"]
    for c in p["cases"]:
        rows.append(f"| {c['kind'].replace('_', ' ')} **[injected]** | {c['outcome'].replace('_', ' ')} | `{c['run']}` |")
    return "\n".join(rows)


def t_demo(_p):
    r = load("runs/demo/run.json")
    if not r or r.get("fixture"):
        return NOT_YET.format(src="runs/demo/run.json", cmd="python run.py ... --out runs/demo")
    m, f = r["manifest"], r["final"]
    sc = [x["score"] for x in r["rounds"]]
    outcomes = {}
    for t in r["traces"]:
        key = t["outcome"] + (" (injected)" if t.get("injected") else "")
        outcomes[key] = outcomes.get(key, 0) + 1
    rows = ["| Brief | Route | Rounds | Score v1 to final | Final status | Shipped defects (incl. accepted) | Decisions | Cost USD | Time s |",
            "|---|---|---|---|---|---|---|---|---|",
            f"| {m['brief']} | {m['route']} | {len(r['rounds'])} | {sc[0]:.2f} to {sc[-1]:.2f} | {f['status']} | "
            f"{f.get('shipped_defects', 'n/a')} | {', '.join(f'{k}: {v}' for k, v in sorted(outcomes.items())) or 'none'} | "
            f"{m['total_cost_usd']:.2f} | {m.get('runtime_s', 0) or 0:.0f} |"]
    return "\n".join(rows)


def t_survey(_p):
    s = load("runs/survey/survey.json")
    if not s:
        return NOT_YET.format(src="runs/survey/survey.json", cmd="python evidence/survey.py")
    rows = [f"Asked {s['n_asked']} people, {s['n_replied']} replied. Quoted only with their permission, word for word:", ""]
    for q in s.get("quotes", []):
        if q.get("consent") is True:
            rows.append(f"> {q['text']}  \n> (_{q['who']}_)")
            rows.append("")
    return "\n".join(rows).rstrip()


TABLES = {"detectors": t_detectors, "severity": t_severity, "arms": t_arms, "cases": t_cases, "demo": t_demo,
          "survey": t_survey}


def render(text: str) -> str:
    p = real_proof()
    for name, fn in TABLES.items():
        pat = re.compile(rf"(<!-- TABLE:{name} -->)(.*?)(<!-- /TABLE:{name} -->)", re.S)
        text = pat.sub(lambda m: f"{m.group(1)}\n{fn(p)}\n{m.group(3)}", text)
    return text


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--check", action="store_true")
    args = ap.parse_args(argv)
    old = README.read_text(encoding="utf-8")
    new = render(old)
    if args.check:
        if new != old:
            print("README.md tables are out of date: run python evidence/make_readme_tables.py")
            return 1
        print("README.md tables are up to date")
        return 0
    README.write_text(new, encoding="utf-8")
    print("README.md tables regenerated from runs/")
    return 0


if __name__ == "__main__":
    sys.exit(main())
