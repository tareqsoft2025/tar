#!/usr/bin/env bash
# تشغيل اختبار الدخان: bash tests/run.sh   (يتطلب python3 وnode وPlaywright)
set -e
cd "$(dirname "$0")/../www"
python3 -m http.server 8799 >/dev/null 2>&1 &
PID=$!
trap 'kill $PID 2>/dev/null' EXIT
sleep 1
cd ..
URL=http://127.0.0.1:8799/index.html node tests/smoke.js
