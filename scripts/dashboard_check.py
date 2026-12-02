#!/usr/bin/env python3
"""Open the dashboard from file:// the way a judge does, with the network switched off, and check it.

Usage:  python scripts/dashboard_check.py <repo_root> <run_dir> [--screenshot out.png] [--record]
        python scripts/dashboard_check.py . runs/demo
        python scripts/dashboard_check.py . fixtures/fixture_run --screenshot checkpoints/experience/C1/page.png

<run_dir> is relative to <repo_root>. The dashboard is loaded as dashboard/index.html?run=<run_dir>&proof=<dir|none>
(`run` and `proof` are paths relative to the repo root; the page loads ../<run_dir>/run.js and ../<proof>/proof.js by script
tag. `proof` defaults to runs/benchmark; `proof=none` means "do not load a proof file, hide the Proof tab", which is what this
check passes while runs/benchmark/proof.js does not exist yet, so a missing optional file never shows up as a console error).

Exit codes: 0 all good, 1 a check failed, 3 Playwright or its Chromium is not installed (skipped, not a verdict).
Checks: no request leaves the machine, no failed file load, no console error or uncaught exception, run data loaded
(window.RESHOOT_RUN), page not blank, FIXTURE text shown if and only if the run is a fixture, no horizontal scroll
at 1920x1080 and at 1280x720.
"""
import argparse
import json
import sys
from pathlib import Path


def load_js(path: Path):
    text = path.read_text(encoding="utf-8")
    return json.loads(text.split("=", 1)[1].rsplit(";", 1)[0])


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("root")
    ap.add_argument("run")
    ap.add_argument("--screenshot")
    ap.add_argument("--record", action="store_true", help="load with ?record=1")
    ap.add_argument("--proof", help="proof folder relative to the repo root, or 'none' (default: runs/benchmark if it has proof.js, else none)")
    args = ap.parse_args()

    root = Path(args.root).resolve()
    index = root / "dashboard" / "index.html"
    run_js = root / args.run / "run.js"
    problems = []
    if not index.exists():
        print(f"  FAIL  {index} does not exist")
        return 1
    if not run_js.exists():
        print(f"  FAIL  {run_js} does not exist")
        return 1
    is_fixture = bool(load_js(run_js).get("fixture"))

    try:
        from playwright.sync_api import Error as PlaywrightError
        from playwright.sync_api import sync_playwright
    except ImportError:
        print("  WARN  playwright is not installed (pip install -r requirements.txt)")
        return 3

    proof = args.proof
    if proof is None:
        proof = "" if (root / "runs" / "benchmark" / "proof.js").exists() else "none"
    url = index.as_uri() + "?run=" + args.run + ("&proof=" + proof if proof else "") + ("&record=1" if args.record else "")
    outside, failed, console_errors = [], [], []
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch()
            ctx = browser.new_context(offline=True, viewport={"width": 1920, "height": 1080})
            page = ctx.new_page()
            page.on("request", lambda r: outside.append(r.url) if r.url.split(":", 1)[0] not in ("file", "data", "blob", "about") else None)
            page.on("requestfailed", lambda r: failed.append(r.url) if r.url.split(":", 1)[0] == "file" else None)
            page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
            page.on("pageerror", lambda e: console_errors.append(str(e)))
            page.goto(url, wait_until="load")
            page.wait_for_timeout(1500)  # let the first trace lines type in
            loaded = page.evaluate("typeof window.RESHOOT_RUN !== 'undefined' && !!window.RESHOOT_RUN")
            text = page.evaluate("document.body ? document.body.innerText : ''")
            overflow = {}
            for w, h in ((1920, 1080), (1280, 720)):
                page.set_viewport_size({"width": w, "height": h})
                page.wait_for_timeout(300)
                overflow[w] = page.evaluate("document.documentElement.scrollWidth - window.innerWidth")
            page.set_viewport_size({"width": 1920, "height": 1080})
            page.wait_for_timeout(300)
            if args.screenshot:
                out = Path(args.screenshot)
                out.parent.mkdir(parents=True, exist_ok=True)
                page.screenshot(path=str(out))
            browser.close()
    except PlaywrightError as exc:
        if "Executable doesn't exist" in str(exc) or "playwright install" in str(exc):
            print("  WARN  Chromium for Playwright is missing: python -m playwright install chromium")
            return 3
        print(f"  FAIL  browser error: {str(exc).splitlines()[0]}")
        return 1

    if outside:
        problems.append("requests left the machine (no CDN, no network allowed): " + ", ".join(sorted(set(outside))[:5]))
    if failed:
        problems.append("files failed to load: " + ", ".join(sorted(set(failed))[:5]))
    if console_errors:
        problems.append("console errors: " + " | ".join(console_errors[:3]))
    if not loaded:
        problems.append("window.RESHOOT_RUN is not defined: the page did not load the run's run.js")
    if len(text.strip()) < 80:
        problems.append("page looks blank (under 80 characters of text)")
    if is_fixture and "FIXTURE" not in text:
        problems.append("run is a fixture but the FIXTURE ribbon text is not on the page")
    if not is_fixture and "FIXTURE" in text:
        problems.append("run is real but the page shows FIXTURE")
    for w, extra in overflow.items():
        if extra > 1:
            problems.append(f"horizontal scroll at {w}px wide (content {extra}px too wide)")

    if problems:
        for pr in problems:
            print("  FAIL  " + pr)
        return 1
    print(f"  ok    {args.run}: loaded offline, no errors, no horizontal scroll" + (f", screenshot {args.screenshot}" if args.screenshot else ""))
    return 0


if __name__ == "__main__":
    sys.exit(main())
