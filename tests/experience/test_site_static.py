"""Static checks on site/: offline, fonts bundled with licences, entry files present."""
import re
from pathlib import Path

D = Path(__file__).resolve().parents[2] / "site"
FILES = ("index.html", "reelsmith.css", "reelsmith.js", "tokens.css", "base.css")


def test_entry_files():
    for f in FILES:
        assert (D / f).is_file(), f


def test_no_remote_resources():
    """Search links are plain anchors the user clicks; nothing loads from the network."""
    for f in FILES:
        text = (D / f).read_text(encoding="utf-8")
        text = text.replace("http://www.w3.org/2000/svg", "")
        assert not re.search(r"<script[^>]+src=[\"']https?:", text), f
        assert not re.search(r"<link[^>]+href=[\"']https?:", text), f
        assert not re.search(r"@import\s+(url\()?[\"']?(https?:)?//", text), f


def test_fonts_bundled_with_licences():
    fonts = list((D / "fonts").glob("*.woff2"))
    assert len(fonts) >= 2
    assert len(list((D / "fonts").glob("LICENSE_*"))) >= 2


def test_vendored_libraries_have_licences():
    for name in ("mp4-muxer", "music-tempo", "color-thief"):
        assert (D / "vendor" / f"{name}.LICENSE.txt").is_file(), name
