#!/usr/bin/env bash
# 本地构建前端 -> 打包运行镜像 -> 传到服务器 -> 服务器上 docker build + 启动。
# 适合 1~2G 内存、无法在服务器上跑 vite 构建的机器。
#
# 用法（在本地仓库根目录或任意位置执行）：
#   SERVER=root@1.2.3.4 SSH_KEY=~/.ssh/lottery_deploy ./deploy/build-runtime.sh
#
# 可选环境变量：
#   SSH_KEY    SSH 私钥路径（默认 ~/.ssh/id_ed25519）
#   HTTP_PORT  对外端口（默认 8443，写入 .env 的 LOTTERY_HTTP_PORT）
set -euo pipefail
cd "$(dirname "$0")/.."

: "${SERVER:?请设置 SERVER=user@ip}"
SSH_KEY="${SSH_KEY:-$HOME/.ssh/id_ed25519}"
SSH=(ssh -i "$SSH_KEY" -o BatchMode=yes -o ConnectTimeout=15)
SCP=(scp -i "$SSH_KEY" -o ConnectTimeout=15)
TARBALL="/tmp/lottery-runtime.tgz"

echo "==> 1/4 本地构建前端"
corepack pnpm build

echo "==> 2/4 打包运行所需文件"
STAGE="$(mktemp -d)"
trap 'rm -rf "$STAGE"' EXIT
mkdir -p "$STAGE/server"
cp -r dist "$STAGE/dist"
cp server/index.mjs server/store.mjs "$STAGE/server/"
cp deploy/Dockerfile.runtime "$STAGE/Dockerfile"
tar -czf "$TARBALL" -C "$STAGE" .

echo "==> 3/4 上传到服务器"
"${SCP[@]}" "$TARBALL" "$SERVER:/tmp/lottery-runtime.tgz"

echo "==> 4/4 服务器上构建镜像并启动"
"${SSH[@]}" "$SERVER" 'bash -s' <<'REMOTE'
set -e
rm -rf /opt/lottery-runtime && mkdir -p /opt/lottery-runtime
tar xzf /tmp/lottery-runtime.tgz -C /opt/lottery-runtime
cd /opt/lottery-runtime
docker build -t log-lottery:local .
cd /opt/log-lottery
git pull --ff-only
cd deploy
[ -f .env ] || { echo "缺少 deploy/.env"; exit 1; }
docker compose -f docker-compose.ip-runtime.yml up -d
sleep 2
docker compose -f docker-compose.ip-runtime.yml ps
REMOTE
