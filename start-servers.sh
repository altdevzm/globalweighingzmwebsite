#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

trap 'kill 0' EXIT

(cd "$ROOT_DIR/backend" && python3 -m uvicorn main:app --host 127.0.0.1 --port 8000) &
(cd "$ROOT_DIR/app" && npm run dev) &
(cd "$ROOT_DIR/admin-app" && npm run dev) &

wait
