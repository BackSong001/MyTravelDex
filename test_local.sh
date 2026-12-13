#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PORT="${PORT:-8003}"
HOST="${HOST:-127.0.0.1}"
SKIP_BUILD=0

for arg in "$@"; do
  case "$arg" in
    --skip-build) SKIP_BUILD=1 ;;
    -h|--help)
      echo "사용법: ./test_local.sh [--skip-build]"
      echo "  PORT=8003 ./test_local.sh   # 포트 변경 가능 (기본 8003)"
      exit 0
      ;;
  esac
done

read_env_var() {
  local file="$1" key="$2"
  [[ -f "$file" ]] || return 1
  grep -E "^${key}=" "$file" | tail -n 1 | cut -d= -f2- | tr -d '\r'
}

ENV_SOURCE="$ROOT/.env.example"
if [[ -f "$ROOT/.env" ]] && [[ "$(read_env_var "$ROOT/.env" EXPO_PUBLIC_SUPABASE_URL || true)" == https://* ]]; then
  ENV_SOURCE="$ROOT/.env"
fi

export EXPO_PUBLIC_SUPABASE_URL="${EXPO_PUBLIC_SUPABASE_URL:-$(read_env_var "$ENV_SOURCE" EXPO_PUBLIC_SUPABASE_URL)}"
export EXPO_PUBLIC_SUPABASE_ANON_KEY="${EXPO_PUBLIC_SUPABASE_ANON_KEY:-$(read_env_var "$ENV_SOURCE" EXPO_PUBLIC_SUPABASE_ANON_KEY)}"
export EXPO_PUBLIC_APP_ENV="production"
export EXPO_PUBLIC_VOICE_LIVE_URL="${EXPO_PUBLIC_VOICE_LIVE_URL:-}"

if [[ -z "$EXPO_PUBLIC_SUPABASE_URL" || -z "$EXPO_PUBLIC_SUPABASE_ANON_KEY" ]]; then
  echo "오류: EXPO_PUBLIC_SUPABASE_URL 또는 EXPO_PUBLIC_SUPABASE_ANON_KEY를 찾을 수 없습니다." >&2
  exit 1
fi

if [[ "$SKIP_BUILD" -eq 0 ]]; then
  echo "[1/2] 운영 환경 웹 번들 빌드 중... ($EXPO_PUBLIC_SUPABASE_URL)"
  (cd "$ROOT/frontend" && npx expo export --platform web)
fi

echo "[2/2] 로컬 웹 서버 시작: http://localhost:${PORT}"
exec node -e '
const http = require("http");
const fs = require("fs");
const path = require("path");
const root = path.resolve(process.argv[1]);
const host = process.argv[2];
const port = Number(process.argv[3]);
const mime = {
  ".html": "text/html;charset=utf-8",
  ".js": "application/javascript;charset=utf-8",
  ".mjs": "application/javascript;charset=utf-8",
  ".css": "text/css;charset=utf-8",
  ".json": "application/json;charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".pbf": "application/x-protobuf",
  ".mapgeo": "application/octet-stream",
  ".woff2": "font/woff2",
};
const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
  let file = path.join(root, urlPath === "/" ? "index.html" : urlPath);
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    file = path.join(root, "index.html");
  }
  if (!fs.existsSync(file)) {
    res.writeHead(503);
    res.end("Rebuilding...");
    return;
  }
  const ext = path.extname(file);
  const stream = fs.createReadStream(file);
  stream.on("error", () => {
    if (!res.headersSent) res.writeHead(503);
    res.end();
  });
  res.writeHead(200, {
    "Content-Type": mime[ext] || "application/octet-stream",
    "Cache-Control": ext === ".pbf" ? "public, max-age=3600" : "no-cache",
  });
  stream.pipe(res);
});
server.on("error", (err) => {
  if (err.code === "EADDRINUSE") {
    console.error(`오류: 포트 ${port}가 이미 사용 중입니다. 기존 서버를 종료하거나 PORT=8004 ./test_local.sh 로 실행하세요.`);
  } else {
    console.error(err.message);
  }
  process.exit(1);
});
server.listen(port, host, () => {
  console.log(`Serving ${root} on http://localhost:${port} (Ctrl+C to stop)`);
});
' "$ROOT/frontend/dist" "$HOST" "$PORT"
