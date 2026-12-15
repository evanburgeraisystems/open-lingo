#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"

echo ""
echo "============================================================"
echo "  OpenLingo — Free Real-Time AI Language Tutor"
echo "  Powered by LiveKit Agents + LiveKit Cloud"
echo "============================================================"
echo ""

# 1. Check prerequisites
if ! command -v uv >/dev/null 2>&1; then
  echo "[ERROR] 'uv' is not installed."
  echo "Install it with: curl -LsSf https://astral.sh/uv/install.sh | sh"
  exit 1
fi

if ! command -v node >/dev/null 2>&1; then
  echo "[ERROR] Node.js is not installed. Download LTS from https://nodejs.org/"
  exit 1
fi

# 2. Bootstrap .env.local files if missing
if [ ! -f "agent/.env.local" ] && [ -f "agent/.env.example" ]; then
  cp "agent/.env.example" "agent/.env.local"
  echo "[SETUP] Created agent/.env.local from agent/.env.example"
fi

if [ ! -f "web/.env.local" ] && [ -f "web/.env.example" ]; then
  cp "web/.env.example" "web/.env.local"
  echo "[SETUP] Created web/.env.local from web/.env.example"
fi

# 3. Sync Python dependencies & model weights
echo "[1/4] Syncing Python agent dependencies..."
(cd agent && uv sync)

echo "[2/4] Ensuring LiveKit VAD and turn-detection models are ready..."
(cd agent && uv run src/agent.py download-files)

# 4. Install web dependencies if missing
echo "[3/4] Checking web app dependencies..."
if [ ! -d "web/node_modules" ]; then
  (cd web && npm install)
fi

# 5. Launch agent and web app together with clean Ctrl+C shutdown
echo "[4/4] Starting OpenLingo Agent and Web App..."
cleanup() {
  echo ""
  echo "Shutting down OpenLingo..."
  kill 0 2>/dev/null || true
}
trap cleanup EXIT INT TERM

(cd agent && uv run src/agent.py dev) &
AGENT_PID=$!

(cd web && npm run dev) &
WEB_PID=$!

sleep 4
if command -v open >/dev/null 2>&1; then
  open "http://localhost:3000" >/dev/null 2>&1 || true
elif command -v xdg-open >/dev/null 2>&1; then
  xdg-open "http://localhost:3000" >/dev/null 2>&1 || true
fi

echo ""
echo "OpenLingo is running at http://localhost:3000"
echo "Press Ctrl+C to stop both the voice agent and web app."
echo ""

wait "$AGENT_PID" "$WEB_PID"
