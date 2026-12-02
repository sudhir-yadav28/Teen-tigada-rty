"""The ONE place EVIDENCE calls the engine. Everything else goes through `load_engine()`.

Order:  --engine stub  -> evidence.stub_engine
        --engine real  -> harness.py / audit_l1.py / director.py from $RESHOOT_ENGINE_DIR (a read-only worktree of
                          origin/avi-engine) or else the repo root (after the merge). Fails loudly if missing.
        --engine auto  -> real if importable, otherwise the stub (and says so).
"""
from __future__ import annotations

import importlib
import os
import subprocess
import sys
from dataclasses import dataclass
from pathlib import Path
from typing import Callable

ROOT = Path(__file__).resolve().parent.parent


@dataclass
class Engine:
    kind: str                 # "real" | "stub"
    run_harness: Callable
    audit_video: Callable
    decide: Callable
    engine_dir: Path
    commit: str


def _git_commit(path: Path) -> str:
    try:
        return subprocess.run(["git", "-C", str(path), "rev-parse", "--short", "HEAD"], capture_output=True,
                              text=True, check=True).stdout.strip()
    except Exception:  # noqa: BLE001
        return "unknown"


def _load_real() -> Engine:
    edir = Path(os.environ.get("RESHOOT_ENGINE_DIR", str(ROOT))).resolve()
    for name in ("harness.py", "audit_l1.py", "director.py"):
        if not (edir / name).exists():
            raise ImportError(f"real engine not found: {edir / name} is missing")
    if str(edir) not in sys.path:
        sys.path.insert(0, str(edir))
    for mod in ("harness", "audit_l1", "director"):
        sys.modules.pop(mod, None)
    harness = importlib.import_module("harness")
    audit = importlib.import_module("audit_l1")
    director = importlib.import_module("director")
    return Engine("real", harness.run_harness, audit.audit_video, director.decide, edir, _git_commit(edir))


def _load_stub() -> Engine:
    from evidence import stub_engine
    return Engine("stub", stub_engine.run_harness, stub_engine.audit_video, stub_engine.decide, ROOT, _git_commit(ROOT))


def load_engine(kind: str = "auto") -> Engine:
    os.environ.setdefault("RESHOOT_CACHE_DIR", str(Path("cache") / "evidence"))
    if kind == "stub":
        return _load_stub()
    if kind == "real":
        return _load_real()
    try:
        return _load_real()
    except ImportError as exc:
        print(f"[engine] real engine unavailable ({exc}); using the STUB. Stub numbers are never committed.")
        return _load_stub()
