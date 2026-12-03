#!/usr/bin/env bash
# 未备案临时上线：用 DNS-01 申请 Let's Encrypt 证书，不需要 80/443 和 ICP 备案。
#   ./get-cert.sh            DNS 托管在阿里云云解析时，用阿里云 API 自动签发/续期
#   ./get-cert.sh --manual   DNS 在其他服务商（如免费子域名面板）时，手动加 TXT 记录
# 用法：先填好 deploy/.env 的 LOTTERY_DOMAIN，再执行本脚本。
set -euo pipefail
cd "$(dirname "$0")"

MANUAL=0
[ "${1:-}" = "--manual" ] && MANUAL=1

read_var() {
    # 只读取需要的字段，不 source 整个文件，避免密码里的特殊字符被 shell 解释
    local file="$1" key="$2" value
    value="$(grep -E "^[[:space:]]*${key}=" "$file" 2>/dev/null | tail -n 1 | cut -d= -f2- | tr -d '\r')" || value=""
    value="${value%\"}"; value="${value#\"}"
    value="${value%\'}"; value="${value#\'}"
    printf '%s' "$value"
}

if [ -f .env ]; then
    LOTTERY_DOMAIN="${LOTTERY_DOMAIN:-$(read_var .env LOTTERY_DOMAIN)}"
fi
: "${LOTTERY_DOMAIN:?缺少域名：请先填写 deploy/.env 的 LOTTERY_DOMAIN}"

if [ "$MANUAL" = 0 ]; then
    if [ -f .aliyun.env ]; then
        Ali_Key="${Ali_Key:-$(read_var .aliyun.env Ali_Key)}"
        Ali_Secret="${Ali_Secret:-$(read_var .aliyun.env Ali_Secret)}"
    fi
    : "${Ali_Key:?缺少 Ali_Key：DNS 不在阿里云请改用 ./get-cert.sh --manual}"
    : "${Ali_Secret:?缺少 Ali_Secret：DNS 不在阿里云请改用 ./get-cert.sh --manual}"
fi

ACME_SH="${ACME_SH:-$HOME/.acme.sh/acme.sh}"
if [ ! -x "$ACME_SH" ]; then
    echo "安装 acme.sh ..."
    curl -fsSL https://get.acme.sh | sh -s "email=admin@${LOTTERY_DOMAIN}"
    ACME_SH="$HOME/.acme.sh/acme.sh"
fi

"$ACME_SH" --set-default-ca --server letsencrypt

if [ "$MANUAL" = 1 ]; then
    echo "为 ${LOTTERY_DOMAIN} 申请证书（手动 DNS 模式）..."
    echo "下面会输出一条 TXT 记录，请到域名控制台添加："
    echo "  主机记录：_acme-challenge（部分面板填 _acme-challenge.${LOTTERY_DOMAIN%%.*} 或只填 _acme-challenge）"
    echo "  记录类型：TXT"
    echo
    "$ACME_SH" --issue --dns --keylength ec-256 -d "${LOTTERY_DOMAIN}" \
        --yes-I-know-dns-manual-mode-enough-go-ahead-please || true
    echo
    read -r -p "添加 TXT 记录并等 1~2 分钟生效后，按回车继续..."
    "$ACME_SH" --renew --dns --keylength ec-256 -d "${LOTTERY_DOMAIN}" --ecc \
        --yes-I-know-dns-manual-mode-enough-go-ahead-please || true
else
    echo "为 ${LOTTERY_DOMAIN} 申请证书（DNS-01，经由阿里云云解析）..."
    "$ACME_SH" --issue --dns dns_ali -d "${LOTTERY_DOMAIN}" --keylength ec-256 || true
fi

mkdir -p certs
"$ACME_SH" --install-cert -d "${LOTTERY_DOMAIN}" --ecc \
    --key-file "$PWD/certs/key.pem" \
    --fullchain-file "$PWD/certs/fullchain.pem" \
    --reloadcmd "cd '$PWD' && docker compose -f docker-compose.unfiled.yml exec -T caddy caddy reload --config /etc/caddy/Caddyfile || true"

if [ ! -s certs/fullchain.pem ] || [ ! -s certs/key.pem ]; then
    echo "证书申请失败。请检查：域名 DNS 是否在阿里云云解析、AccessKey 是否有 DNS 权限、域名是否已解析到本机。" >&2
    exit 1
fi

chmod 600 certs/key.pem
if [ "$MANUAL" = 1 ]; then
    echo "注意：手动模式无法自动续期，证书 90 天有效，到期前重新执行 ./get-cert.sh --manual。"
fi
echo "证书已就绪：$PWD/certs/"
echo "下一步：docker compose -f docker-compose.unfiled.yml up -d --build"
