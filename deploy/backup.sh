#!/usr/bin/env bash
# 在线备份 SQLite 数据库（不用停服）。用法：./backup.sh
# 可选环境变量：BACKUP_DIR（默认 ./backups）、KEEP_DAYS（默认 14 天）
set -euo pipefail
cd "$(dirname "$0")"

BACKUP_DIR="${BACKUP_DIR:-./backups}"
KEEP_DAYS="${KEEP_DAYS:-14}"
STAMP="$(date +%Y%m%d-%H%M%S)"
REMOTE="/app/data/.backup-${STAMP}.sqlite"
HOST_FILE="${BACKUP_DIR}/lottery-${STAMP}.sqlite"

mkdir -p "$BACKUP_DIR"

# VACUUM INTO 生成一致性快照，运行中的 WAL 库也能安全备份。
docker compose exec -T app node --input-type=module -e "
import { DatabaseSync } from 'node:sqlite'
const db = new DatabaseSync('/app/data/lottery.sqlite')
db.exec(\"VACUUM INTO '${REMOTE}'\")
db.close()
"

docker compose cp "app:${REMOTE}" "$HOST_FILE"
docker compose exec -T app rm -f "$REMOTE"

find "$BACKUP_DIR" -name 'lottery-*.sqlite' -mtime +"${KEEP_DAYS}" -delete

echo "备份完成：${HOST_FILE}"
