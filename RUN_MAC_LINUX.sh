#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
if [ -f .env ]; then
  # Parse KEY=VALUE lines safely without executing .env as shell code.
  while IFS= read -r line || [ -n "$line" ]; do
    line="${line#"${line%%[![:space:]]*}"}"
    [ -z "$line" ] || [ "${line#\#}" != "$line" ] && continue
    case "$line" in
      *=*)
        key="${line%%=*}"
        val="${line#*=}"
        key="${key%"${key##*[![:space:]]}"}"
        val="${val#"${val%%[![:space:]]*}"}"
        val="${val%"${val##*[![:space:]]}"}"
        case "$val" in
          \"*\") val="${val#\"}"; val="${val%\"}" ;;
          \'*\') val="${val#\'}"; val="${val%\'}" ;;
        esac
        if [ -n "$key" ]; then
          export "$key=$val"
        fi
        ;;
    esac
  done < .env
fi
command -v python3 >/dev/null || { echo 'Install Python 3 first.'; exit 1; }
command -v npm >/dev/null || { echo 'Install Node.js LTS first.'; exit 1; }
python3 -m database.seed
python3 -m backend.api.server &
API_PID=$!
trap 'kill "$API_PID" 2>/dev/null || true' EXIT

API_READY=0
for _ in $(seq 1 30); do
  if command -v curl >/dev/null && curl -fsS http://127.0.0.1:8765/api/health >/dev/null 2>&1; then
    API_READY=1
    break
  fi
  if ! kill -0 "$API_PID" 2>/dev/null; then
    echo 'API failed to start (is port 8765 already in use?).'
    exit 1
  fi
  sleep 0.25
done
if [ "$API_READY" -ne 1 ] && command -v curl >/dev/null; then
  echo 'API did not become healthy at http://127.0.0.1:8765/api/health.'
  exit 1
fi

if ! PORT="$(python3 scripts/pick_port.py)"; then
  echo 'No free frontend port (5173-5183). Close other dev servers and retry.'
  exit 1
fi
cd frontend
[ -d node_modules ] || npm install
echo "PG Notebook will run at http://127.0.0.1:$PORT"
echo 'Open the address printed above, not a previously opened browser tab.'
npm run dev -- --port "$PORT" --strictPort
