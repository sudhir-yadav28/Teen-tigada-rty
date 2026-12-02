import json
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))


@pytest.fixture(scope="session")
def synth_faults(tmp_path_factory):
    """Two synthetic clean clips -> a full fault set in a temp folder (never under runs/)."""
    import inject_faults
    base = tmp_path_factory.mktemp("faults")
    inject_faults.main(["--all", "--synth", "2", "--synth-dir", str(base / "clips"), "--out", str(base / "faults"),
                        "--max-s", "3"])
    labels = json.loads((base / "faults" / "labels.json").read_text(encoding="utf-8"))
    return base / "faults", labels
