#!/usr/bin/env bash
# 在线备份 SQLite 数据库（不用停服）。用法：./backup.sh
# 可选环境变量：
#   CONTAINER   容器名（默认 log-lottery-app-1）
#   BACKUP_DIR  备份目录（默认 ./backups）
#   KEEP_DAYS   保留天数（默认 14）
set -euo pipefail
cd "$(dirname "$0")"

CONTAINER="${CONTAINER:-log-lottery-app-1}"
BACKUP_DIR="${BACKUP_DIR:-./backups}"
KEEP_DAYS="${KEEP_DAYS:-14}"
STAMP="$(date +%Y%m%d-%H%M%S)"
REMOTE="/app/data/.backup-${STAMP}.sqlite"
HOST_FILE="${BACKUP_DIR}/lottery-${STAMP}.sqlite"

docker inspect "$CONTAINER" >/dev/null 2>&1 || { echo "容器 ${CONTAINER} 不存在" >&2; exit 1; }
mkdir -p "$BACKUP_DIR"

# VACUUM INTO 生成一致性快照，运行中的 WAL 库也能安全备份。
docker exec -T "$CONTAINER" node --input-type=module -e "
import { DatabaseSync } from 'node:sqlite'
const db = new DatabaseSync('/app/data/lottery.sqlite')
db.exec(\"VACUUM INTO '${REMOTE}'\")
db.close()
"

docker cp "${CONTAINER}:${REMOTE}" "$HOST_FILE"
docker exec -T "$CONTAINER" rm -f "$REMOTE"

find "$BACKUP_DIR" -name 'lottery-*.sqlite' -mtime +"${KEEP_DAYS}" -delete

echo "备份完成：${HOST_FILE}"
