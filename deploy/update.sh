#!/usr/bin/env bash
# 拉取最新代码并重建、重启容器。用法：./update.sh
set -euo pipefail
cd "$(dirname "$0")/.."

if ! git diff --quiet || ! git diff --cached --quiet; then
    echo "工作区有未提交改动，请先处理后再部署。" >&2
    exit 1
fi

git pull --ff-only

cd deploy
[ -f .env ] || { echo "缺少 deploy/.env，请先 cp .env.example .env 并填写。" >&2; exit 1; }

docker compose up -d --build --remove-orphans
docker image prune -f
docker compose ps
