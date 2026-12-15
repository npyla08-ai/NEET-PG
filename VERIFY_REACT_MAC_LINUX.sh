#!/usr/bin/env sh
# PG Notebook - real React application verification
# Prerequisite: frontend dev server running (set PG_FRONTEND_URL, default http://127.0.0.1:5173)
set -eu
cd "$(dirname "$0")"
echo "PG Notebook - real React application verification (PG_FRONTEND_URL=${PG_FRONTEND_URL:-http://127.0.0.1:5173})"

if ! command -v python3 >/dev/null 2>&1; then
  echo "Python 3 is not available. Install Python 3 and try again."
  exit 1
fi

PYTHON_BIN="python3"
if [ -x ".venv/bin/python" ]; then
  PYTHON_BIN=".venv/bin/python"
fi

if ! "$PYTHON_BIN" -m pip show playwright >/dev/null 2>&1; then
  echo "Installing browser test tool (playwright==1.47.0)..."
  "$PYTHON_BIN" -m pip install "playwright==1.47.0" || "$PYTHON_BIN" -m pip install --user "playwright==1.47.0" || {
    echo "Failed to install playwright (try a virtualenv, e.g. python3 -m venv .venv && . .venv/bin/activate)."
    exit 1
  }
fi

echo "Ensuring Chromium is installed for Playwright..."
"$PYTHON_BIN" -m playwright install chromium || "$PYTHON_BIN" -m playwright install --with-deps chromium || {
  echo "Failed to install Chromium for Playwright."
  exit 1
}

SCRIPT="frontend/scripts/test-react-browser.py"
[ -f "$SCRIPT" ] || SCRIPT="app/scripts/test-react-browser.py"
[ -f "$SCRIPT" ] || { echo "Browser test script not found (looked for frontend/scripts and app/scripts)."; exit 1; }

if "$PYTHON_BIN" "$SCRIPT"; then
  echo "PASSED: React browser verification completed."
else
  echo "FAILED: React browser verification failed."
  exit 1
fi
