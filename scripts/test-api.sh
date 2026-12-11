#!/usr/bin/env bash
# API 통합 테스트: 빌드된 앱을 mock 분석기로 띄우고 tests/api 를 실행한다.
set -euo pipefail
PORT=${PORT:-3210}
export AI_PROVIDER=mock RATE_LIMIT_DISABLED=true
[ -d .next ] || npx next build
npx next start -p "$PORT" > /tmp/classlens-api-test.log 2>&1 &
SERVER=$!
trap 'kill $SERVER 2>/dev/null || true' EXIT
for i in $(seq 1 60); do curl -sf "http://localhost:$PORT/api/health" >/dev/null && break; sleep 0.5; done
API_TEST_URL="http://localhost:$PORT" npx vitest run --config vitest.api.config.mts
