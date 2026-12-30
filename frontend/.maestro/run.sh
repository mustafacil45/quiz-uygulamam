#!/usr/bin/env bash
# Butun Maestro testlerini tek komutla calistirir:
#   1. bos SQLite ile yerel bir API acar ve test verisini yukler (canli sunucuya dokunmaz)
#   2. Metro'yu bu API'ye bagli baslatir
#   3. acik iOS simulatorundeki Expo Go'da akislari sirayla oynatir
#   4. cikista hepsini kapatir
# Gereken: acik bir iOS simulatoru ve icinde Expo Go, Java 17, maestro, backend/venv
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
API_PORT="${API_PORT:-8765}"
METRO_PORT="${METRO_PORT:-8099}"
TMP="$(mktemp -d)"

export JAVA_HOME="${JAVA_HOME:-/opt/homebrew/opt/openjdk@17}"
export PATH="$JAVA_HOME/bin:$PATH"
export MAESTRO_CLI_NO_ANALYTICS=1

cleanup() {
  pkill -f "uvicorn app.main:app --port $API_PORT" 2>/dev/null || true
  pkill -f "expo start --port $METRO_PORT" 2>/dev/null || true
  pkill -f "duel_bot.py http://127.0.0.1:$API_PORT" 2>/dev/null || true
  rm -rf "$TMP"
}
trap cleanup EXIT

echo "> Test API'si basliyor (port $API_PORT)"
(
  cd "$ROOT/backend"
  DATABASE_URL="sqlite+aiosqlite:///$TMP/test.db" REDIS_URL="redis://127.0.0.1:1/0" \
    SECRET_KEY=maestro-test REFRESH_TOKEN_EXPIRE_DAYS=90 \
    DUEL_QUESTION_TIME=15 DUEL_REVEAL_TIME=4 DUEL_COUNTDOWN=2 \
    exec venv/bin/uvicorn app.main:app --port "$API_PORT"
) >"$TMP/api.log" 2>&1 &
for _ in $(seq 1 60); do
  curl -s -o /dev/null "http://127.0.0.1:$API_PORT/health" && break
  sleep 0.5
done
python3 -I "$ROOT/frontend/.maestro/seed.py" "http://127.0.0.1:$API_PORT"

echo "> Metro basliyor (port $METRO_PORT)"
(
  cd "$ROOT/frontend"
  EXPO_PUBLIC_API_BASE="http://127.0.0.1:$API_PORT" EXPO_PUBLIC_E2E=1 CI=1 \
    exec npx --no-install expo start --port "$METRO_PORT" --clear
) >"$TMP/metro.log" 2>&1 &
until curl -s "http://127.0.0.1:$METRO_PORT/status" | grep -q running; do sleep 2; done
# Ilk acilista zaman asimi olmasin diye paketi onceden derle
curl -s -o /dev/null "http://127.0.0.1:$METRO_PORT/node_modules/expo/AppEntry.bundle?platform=ios&dev=true"

echo "> Duello botlari"
bot() { "$ROOT/backend/venv/bin/python" -I "$ROOT/frontend/.maestro/duel_bot.py" "http://127.0.0.1:$API_PORT" "$@"; }
bot EvSahibi invite "Düello Testi" "$TMP/duel_code" >"$TMP/bot1.log" 2>&1 &
bot Rakip queue >"$TMP/bot2.log" 2>&1 &
for _ in $(seq 1 30); do [ -s "$TMP/duel_code" ] && break; sleep 0.5; done

echo "> Testler"
maestro test -e "APP_URL=exp://127.0.0.1:$METRO_PORT" -e "DUEL_CODE=$(cat "$TMP/duel_code")" \
  "$ROOT/frontend/.maestro" "$@" || { echo "--- bot loglari"; cat "$TMP"/bot*.log; exit 1; }
echo "--- bot loglari"; cat "$TMP"/bot*.log
