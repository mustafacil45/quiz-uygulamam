#!/usr/bin/env bash
# deploy/Caddyfile'i .env'deki DOMAIN ve API_PORT ile doldurup ortak Caddy'nin okudugu
# /opt/siteler/trendquiz/Caddyfile'a yazar, tum yapilandirmayi dogrular ve Caddy'yi
# yeniden yukler. Dogrulama basarisiz olursa eski dosyayi geri koyar ve reload etmez;
# boylece diger projelerin siteleri etkilenmez.
set -euo pipefail

cd "$(dirname "$0")"
set -a; . ./.env; set +a
: "${DOMAIN:?.env icinde DOMAIN yok}"
API_PORT="${API_PORT:-8095}"
CADDY_CONTAINER="${CADDY_CONTAINER:-balikagim-caddy-1}"
SITE_DIR=/opt/siteler/trendquiz
TARGET="$SITE_DIR/Caddyfile"

mkdir -p "$SITE_DIR"
[ -f "$TARGET" ] && cp "$TARGET" "$TARGET.bak"

sed -e "s/__DOMAIN__/$DOMAIN/g" -e "s/__API_PORT__/$API_PORT/g" Caddyfile > "$TARGET.new"
mv "$TARGET.new" "$TARGET"

if ! docker exec "$CADDY_CONTAINER" caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile; then
  echo "Caddy yapilandirmasi gecersiz; degisiklik geri aliniyor." >&2
  if [ -f "$TARGET.bak" ]; then mv "$TARGET.bak" "$TARGET"; else rm -f "$TARGET"; fi
  exit 1
fi

docker exec "$CADDY_CONTAINER" caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile
rm -f "$TARGET.bak"
echo "Caddy guncellendi: https://$DOMAIN"
