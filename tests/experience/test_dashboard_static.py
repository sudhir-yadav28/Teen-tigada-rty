"""Static checks on dashboard/: offline, fonts bundled with licences, entry files present."""
import re
from pathlib import Path

D = Path(__file__).resolve().parents[2] / "dashboard"


def test_entry_files():
    for f in ("index.html", "style.css", "app.js"):
        assert (D / f).is_file(), f


def test_no_external_urls():
    for f in ("index.html", "style.css", "tokens.css", "base.css", "app.js"):
        text = (D / f).read_text(encoding="utf-8")
        text = text.replace("http://www.w3.org/2000/svg", "").replace("http://www.w3.org/1999/xlink", "")
        assert not re.search(r"https?://", text), f"{f} references a network URL"
        assert not re.search(r"@import\s+(url\()?[\"']?(https?:)?//", text), f"{f} imports a remote stylesheet"


def test_fonts_bundled_with_licences():
    fonts = list((D / "fonts").glob("*.woff2"))
    assert len(fonts) >= 2
    assert len(list((D / "fonts").glob("LICENSE_*"))) >= 2
