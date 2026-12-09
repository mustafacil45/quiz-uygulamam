#!/usr/bin/env bash
# Veritabanini ve yuklenen gorselleri yedekler, 14 gunden eski yedekleri siler.
# Cron (her gece 03:30):  30 3 * * * /opt/trendquiz/deploy/backup.sh >> /var/log/trendquiz-backup.log 2>&1
set -euo pipefail

cd "$(dirname "$0")"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/trendquiz}"
STAMP="$(date +%Y%m%d-%H%M%S)"
mkdir -p "$BACKUP_DIR"

docker compose exec -T db pg_dump -U trendquiz -d trendquiz -Fc > "$BACKUP_DIR/db-$STAMP.dump"
docker compose run --rm --no-deps -T -v "$BACKUP_DIR:/backup" --entrypoint tar api \
  czf "/backup/uploads-$STAMP.tar.gz" -C /data uploads

find "$BACKUP_DIR" -type f -mtime +14 -delete
echo "$(date) yedek tamam: $BACKUP_DIR/*-$STAMP.*"
