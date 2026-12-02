#!/usr/bin/env python3
"""Fetch the clean benchmark clips: short segments of public-domain NASA videos (images.nasa.gov).

    python evidence/fetch_footage.py                    # -> runs/_work/footage/*.mp4 (gitignored) + runs/faults/footage_sources.json

NASA media is generally not copyrighted and may be reused (https://www.nasa.gov/nasa-brand-center/images-and-media/);
use does not imply NASA endorsement. Each clip's id, source URL, cut point and sha256 are recorded so anyone can
re-fetch the exact same footage. Only a few seconds of each are used; nothing is scraped beyond these public files.
"""
from __future__ import annotations

import hashlib
import json
import subprocess
import sys
import urllib.parse
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
from evidence.media import ffmpeg_bin  # noqa: E402

# (short name, nasa_id, start second). Chosen for variety: bright sky, sunrise, clouds, Earth from orbit, desert, pad.
CLIPS = [
    ("sunrise_pad", "KSC-20221114-MH-JBP01-Artemis_I_Sunrise_Helo_Shots-WON_3318261", 20),
    ("drone_sunrise", "KSC-20201205-MH-SPX01-0001-SpaceX_CRS21_Sunset_Sunrise-3264817", 30),
    ("moon_timelapse", "KSC-20260201-MH-JBS01-0001-Artemis_II_Full_Moon_Sunrise_Timelapse-M18703", 15),
    ("tropics_launch", "KSC-20230507-MH-RLS01-TROPICS_Rocket_Launch-Rocket_Lab-WON_3330130", 25),
    ("prefire_launch", "KSC-20240525-MH-RKL01-0001-Rocket_Lab_PREFIRE_1_Launch_1080p-M6988", 12),
    ("earth_4k", "jsc2022m000172_Earth_in_4K_Expedition_65_Edition", 40),
    ("iss_views", "NHQ_2019_0626_Earth Views from the ISS", 30),
    ("antarctic_traverse_1", "GSFC_20180330_ICESat2_m12905_Traverse_Selects_1", 20),
    ("antarctic_traverse_2", "GSFC_20180330_ICESat2_m12905_Traverse_Selects_2", 20),
    ("white_sands_landing", "KSC-20220525-MH-MTD01-0001-Boeing_OFT_2_Landing-3305747", 30),
    ("white_sands_parachute", "KSC-20200919-MH-BOE01-0001-Boeing_CST_100_Starliner_Parachute_Test_White_Sands-3264866", 30),
    ("capstone_rocket", "KSC-20220628-VP-MMS01-0001-RocketLab_Capstone_Live_Launch_Coverage_ROCKET_VIEWS_ONLY-3306978", 60),
]
SECONDS = 6


def has_cut(path, jump=35.0) -> bool:
    """True if two consecutive frames differ by a mean of more than `jump` grey levels (a hard cut)."""
    import numpy as np
    from evidence.media import read_frames
    fr, _ = read_frames(path)
    small = [f[::8, ::8].astype(np.int16) for f in fr]
    return any(float(np.abs(small[i] - small[i - 1]).mean()) > jump for i in range(1, len(small)))


def asset_url(nasa_id: str) -> str:
    q = urllib.parse.quote(nasa_id)
    raw = subprocess.run(["curl", "-sSfL", "--max-time", "30", f"https://images-api.nasa.gov/asset/{q}"],
                         capture_output=True, check=True).stdout   # curl: uses the OS certificate store
    items = [i["href"] for i in json.loads(raw)["collection"]["items"]]
    mp4 = [h for h in items if h.lower().endswith(".mp4")]
    for pref in ("~small.mp4", "~mobile.mp4", "~medium.mp4", "~orig.mp4"):
        for h in mp4:
            if h.endswith(pref):
                return h.replace("http://", "https://")
    if not mp4:
        raise RuntimeError(f"no mp4 for {nasa_id}")
    return mp4[0].replace("http://", "https://")


def main():
    out = ROOT / "runs" / "_work" / "footage"
    out.mkdir(parents=True, exist_ok=True)
    rows = []
    for name, nid, start in CLIPS:
        dst = out / f"{name}.mp4"
        try:
            url = asset_url(nid)
            for tries in range(4):
                if not dst.exists():
                    cmd = [ffmpeg_bin(), "-y", "-loglevel", "error", "-ss", str(start), "-i", url, "-t", str(SECONDS),
                           "-an", "-vf", "scale=-2:720", "-c:v", "libx264", "-crf", "20", "-pix_fmt", "yuv420p", str(dst)]
                    subprocess.run(cmd, check=True, timeout=300)
                if not has_cut(dst):
                    break
                dst.unlink()
                start += 9          # a hard cut inside the segment: we want one continuous shot, try later
            else:
                raise RuntimeError("every tried segment contains a cut")
            rows.append({"name": name, "nasa_id": nid, "source_url": url, "start_s": start, "seconds": SECONDS,
                         "sha256": hashlib.sha256(dst.read_bytes()).hexdigest()[:16],
                         "licence": "NASA media, public domain in the US; no endorsement implied"})
            print(f"  ok   {name}")
        except Exception as exc:  # noqa: BLE001 - skip one bad clip, keep the rest
            print(f"  skip {name}: {exc}")
    meta = ROOT / "runs" / "faults" / "footage_sources.json"
    meta.parent.mkdir(parents=True, exist_ok=True)
    meta.write_text(json.dumps({"source": "https://images.nasa.gov", "clips": rows}, indent=2) + "\n", encoding="utf-8")
    print(f"{len(rows)} clips in {out.relative_to(ROOT).as_posix()}; sources in {meta.relative_to(ROOT).as_posix()}")


if __name__ == "__main__":
    main()
