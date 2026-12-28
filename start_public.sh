#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"

if [[ ! -d frontend/out ]]; then
  echo "Frontend export missing; installing and building frontend..."
  (cd frontend && npm ci && npm run build)
fi
if [[ ! -f bank_marketing_rf.pkl || ! -f artifacts/metadata.json ]]; then
  echo "Model artifacts missing; training the model..."
  python3 main.py
fi
if ! command -v cloudflared >/dev/null 2>&1; then
  echo "cloudflared is required for a public tunnel." >&2
  exit 1
fi

uvicorn api:app --host 127.0.0.1 --port 8000 &
API_PID=$!
TUNNEL_PID=""

cleanup() {
  trap - INT TERM EXIT
  if [[ -n "$TUNNEL_PID" ]]; then
    kill "$TUNNEL_PID" 2>/dev/null || true
  fi
  kill "$API_PID" 2>/dev/null || true
  wait "$API_PID" 2>/dev/null || true
}
trap cleanup INT TERM EXIT

for attempt in {1..40}; do
  if curl --silent --fail http://127.0.0.1:8000/health >/dev/null; then
    break
  fi
  if ! kill -0 "$API_PID" 2>/dev/null; then
    echo "API server exited before becoming ready." >&2
    exit 1
  fi
  sleep 1
done
if ! curl --silent --fail http://127.0.0.1:8000/health >/dev/null; then
  echo "API server did not become ready at http://127.0.0.1:8000." >&2
  exit 1
fi

echo "API ready; starting a temporary Cloudflare Tunnel. Do not save its URL in the repository."
cloudflared tunnel --url http://127.0.0.1:8000 &
TUNNEL_PID=$!
wait "$TUNNEL_PID"
