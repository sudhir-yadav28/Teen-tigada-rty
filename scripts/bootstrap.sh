#!/usr/bin/env bash
# One-command machine setup:   bash scripts/bootstrap.sh [--system]
# Creates .venv, installs requirements.txt and Playwright Chromium. --system skips the venv and uses your own python
# (fine if your machine already has everything). Works on macOS (Apple Silicon and Intel), Windows Git Bash and Linux.
# It never installs system software for you; it prints the exact command instead.
set -u
. "$(dirname "$0")/lib.sh"
use_venv=1; [ "${1:-}" = "--system" ] && use_venv=0
os="$(uname -s)"; arch="$(uname -m)"
echo "machine: $os $arch, bash ${BASH_VERSION:-unknown}"
need=0

PY="$(find_python)" || {
  echo "FAIL  no python 3.10+ found (macOS ships 3.9, which is too old; Windows 'python3' may be a Store stub)."
  case "$os" in
    Darwin) echo "      Fix: install Homebrew (https://brew.sh), then:  brew install python@3.12   and open a new terminal." ;;
    MINGW*|MSYS*|CYGWIN*) echo "      Fix: install Python 3.11 or 3.12 from https://www.python.org/downloads/  (tick 'Add python.exe to PATH')." ;;
    *) echo "      Fix: install python 3.10+ with your package manager." ;;
  esac
  exit 1
}
echo "ok    python $("$PY" --version 2>&1 | cut -d' ' -f2) ($PY)"

if command -v ffmpeg >/dev/null 2>&1 && ffmpeg -hide_banner -encoders 2>/dev/null | grep -q libx264; then
  echo "ok    ffmpeg with libx264"
else
  need=1
  echo "FAIL  ffmpeg with libx264 not found."
  case "$os" in
    Darwin) echo "      Fix: brew install ffmpeg" ;;
    MINGW*|MSYS*|CYGWIN*) echo "      Fix: winget install Gyan.FFmpeg   (or download a full build from https://www.gyan.dev/ffmpeg/builds/) then reopen Git Bash." ;;
    *) echo "      Fix: sudo apt install ffmpeg   (or your package manager)" ;;
  esac
fi
if command -v ffmpeg >/dev/null 2>&1 && ! ffmpeg -hide_banner -filters 2>/dev/null | grep -q " drawtext "; then
  echo "info  this ffmpeg has no drawtext/subtitles (normal for Homebrew's plain 'ffmpeg'). That is fine:"
  echo "      captions are drawn with Pillow and assets/fonts, never with ffmpeg text filters."
fi

if [ "$use_venv" -eq 1 ]; then
  if [ ! -x .venv/bin/python ] && [ ! -x .venv/Scripts/python.exe ]; then
    echo "creating .venv ..."; "$PY" -m venv .venv || { echo "FAIL  could not create .venv"; exit 1; }
  fi
  if [ -x .venv/bin/python ]; then VPY=.venv/bin/python; ACT="source .venv/bin/activate"; else VPY=.venv/Scripts/python.exe; ACT="source .venv/Scripts/activate"; fi
else
  VPY="$PY"; ACT="(system python, nothing to activate)"
fi
"$VPY" -m pip install --quiet --upgrade pip || echo "warn  could not upgrade pip (continuing)"
echo "installing requirements.txt ..."
"$VPY" -m pip install --quiet -r requirements.txt || { echo "FAIL  pip install failed. Read the error above; do not continue."; exit 1; }
echo "ok    python packages installed"
echo "installing Playwright Chromium (about 150 MB the first time) ..."
"$VPY" -m playwright install chromium >/dev/null 2>&1 && echo "ok    playwright chromium" \
  || { echo "warn  playwright chromium install failed: run  $VPY -m playwright install chromium  and read the error (needed for screenshots and dashboard_check)"; }

if command -v gh >/dev/null 2>&1; then echo "ok    GitHub CLI (gh $(gh --version | head -1 | cut -d' ' -f3)); run 'gh auth login' once if you have not"
else echo "info  optional: GitHub CLI for one-command pull requests:  brew install gh   (or https://cli.github.com), then: gh auth login"; fi

echo
echo "Activate the environment in every new terminal:  $ACT"
echo "Then check everything:                           bash scripts/smoke_test.sh"
[ "$need" -eq 0 ] || exit 1
