#!/usr/bin/env bash
# Machine check. Run on EACH machine after bootstrap, before work starts:   bash scripts/smoke_test.sh
# Prints key NAMES that are set in .env, never values. Ends with SMOKE TEST PASSED or FAILED.
set -u
. "$(dirname "$0")/lib.sh"
fail=0
ok()   { echo "  ok    $1"; }
bad()  { echo "  FAIL  $1"; fail=1; }
warn() { echo "  warn  $1"; }
info() { echo "  info  $1"; }

echo "machine"
info "$(uname -s) $(uname -m), bash ${BASH_VERSION:-?}"
case "$(uname -s)" in Darwin) info "macOS: scripts must run on bash 3.2; scripts/lint_scripts.sh enforces it" ;; esac
role="$(cur_role)"; branch="$(cur_branch)"
if [ -n "$role" ]; then ok "role=$role person=$(cur_person) branch=$branch"; else bad "no role set: bash scripts/setup.sh <person>"; fi
hooks="$(git rev-parse --git-path hooks 2>/dev/null || echo .git/hooks)"
if [ -f "$hooks/pre-push" ] && [ -f "$hooks/pre-commit" ]; then ok "ownership hooks installed"; else bad "hooks missing: bash scripts/setup.sh <person>"; fi

echo "tools"
command -v git >/dev/null 2>&1 && ok "git $(git --version | cut -d' ' -f3)" || bad "git missing"
if command -v ffmpeg >/dev/null 2>&1; then
  ok "ffmpeg $(ffmpeg -version 2>&1 | head -1 | cut -d' ' -f3)"
  ffmpeg -hide_banner -encoders 2>/dev/null | grep -q libx264 && ok "ffmpeg libx264" || bad "ffmpeg has no libx264 (macOS: brew install ffmpeg)"
  ffmpeg -hide_banner -filters 2>/dev/null | grep -q " overlay " && ok "ffmpeg overlay filter" || bad "ffmpeg has no overlay filter"
  ffmpeg -hide_banner -filters 2>/dev/null | grep -q " drawtext " && info "ffmpeg has drawtext, but DO NOT use it: other machines lack it. Captions = Pillow + assets/fonts." \
                                                                  || info "ffmpeg has no drawtext/subtitles (normal on Homebrew). Not needed: captions are drawn with Pillow."
else
  bad "ffmpeg missing (macOS: brew install ffmpeg)"
fi
if PY="$(find_python)"; then
  ok "python $("$PY" --version 2>&1 | cut -d' ' -f2) ($PY)"
else
  bad "no working python 3.10+ (bash scripts/bootstrap.sh)"; PY=python
fi
command -v gh >/dev/null 2>&1 && ok "gh (pull requests from the terminal)" || info "gh not installed: open_pr.sh prints a link instead (optional: brew install gh)"

echo "python packages"
for m in numpy cv2 PIL yaml jsonschema pytest dotenv anthropic playwright; do
  "$PY" -c "import $m" 2>/dev/null && ok "$m" || bad "$m not importable (bash scripts/bootstrap.sh)"
done
"$PY" - <<'PY' 2>/dev/null && ok "playwright chromium launches" || warn "playwright chromium missing: python -m playwright install chromium (or use Claude in Chrome for screenshots)"
from playwright.sync_api import sync_playwright
p = sync_playwright().start(); b = p.chromium.launch(); b.close(); p.stop()
PY
"$PY" - <<'PY'
try:
    from importlib.metadata import version
    print(f"  info  anthropic SDK {version('anthropic')} (if model calls fail on an old SDK: pip install -U anthropic)")
except Exception:
    pass
PY

echo "pipeline (renders a caption with the bundled font, encodes with libx264, decodes with OpenCV)"
tmp="$(mktemp -d "${TMPDIR:-/tmp}/reshoot_smoke.XXXXXX")"
if [ -f assets/fonts/DejaVuSans.ttf ]; then
  "$PY" - "$tmp" <<'PY' && ok "Pillow draws text with assets/fonts/DejaVuSans.ttf" || bad "Pillow could not draw with the bundled font"
import sys
from PIL import Image, ImageDraw, ImageFont
f = ImageFont.truetype("assets/fonts/DejaVuSans.ttf", 40)
im = Image.new("RGB", (640, 360), (255, 255, 255)); d = ImageDraw.Draw(im); d.text((20, 20), "Reshoot 4.5:1", font=f, fill=(0, 0, 0))
assert im.getbbox() is not None and sum(1 for p in im.getdata() if p != (255, 255, 255)) > 200
im.save(sys.argv[1] + "/frame.png")
PY
else
  bad "assets/fonts/DejaVuSans.ttf missing"
fi
if command -v ffmpeg >/dev/null 2>&1 && [ -f "$tmp/frame.png" ]; then
  ffmpeg -hide_banner -loglevel error -y -loop 1 -i "$tmp/frame.png" -t 1 -r 25 -c:v libx264 -pix_fmt yuv420p "$tmp/t.mp4" \
    && ok "ffmpeg encodes png to h264 mp4" || bad "ffmpeg could not encode a test clip"
  if [ -f "$tmp/t.mp4" ]; then
    "$PY" - "$tmp/t.mp4" <<'PY' && ok "OpenCV decodes the mp4" || bad "OpenCV could not read the mp4 (opencv-python-headless problem)"
import sys, cv2
cap = cv2.VideoCapture(sys.argv[1]); good, fr = cap.read(); cap.release()
assert good and fr.shape[0] == 360
PY
  fi
fi
rm -rf "$tmp" 2>/dev/null || true

echo "repo"
[ -f contracts/run.schema.json ] && ok "contracts/run.schema.json" || bad "contracts/run.schema.json missing"
[ -f contracts/proof.schema.json ] && ok "contracts/proof.schema.json" || bad "contracts/proof.schema.json missing"
[ -d fixtures/fixture_run ] && { "$PY" scripts/validate_run.py fixtures/fixture_run >/dev/null 2>&1 && ok "fixture run validates" || bad "fixture run does not validate"; }
[ -d fixtures/fixture_proof ] && { "$PY" scripts/validate_proof.py fixtures/fixture_proof >/dev/null 2>&1 && ok "fixture proof validates" || bad "fixture proof does not validate"; }
bash scripts/lint_scripts.sh || fail=1
git remote get-url origin >/dev/null 2>&1 && ok "git remote origin set" || warn "no git remote 'origin' yet"

echo ".env (names only)"
if [ -f .env ]; then
  for k in LLM_API_KEY FAL_KEY COST_CAP_USD; do
    grep -Eq "^$k=.+" .env && ok "$k is set" || warn "$k is empty"
  done
else
  warn ".env missing: copy .env.example to .env and fill it (never commit it)"
fi

if [ "$fail" -eq 0 ]; then echo "SMOKE TEST PASSED"; else echo "SMOKE TEST FAILED: fix the FAIL lines"; exit 1; fi
