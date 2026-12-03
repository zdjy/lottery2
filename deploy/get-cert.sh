#!/usr/bin/env bash
# 用 DNS-01 申请 Let's Encrypt 证书（不需要 80/443，也不需要 ICP 备案）。
#   ./get-cert.sh                DNS 在阿里云云解析：用阿里云 API，自动续期
#   ./get-cert.sh --cloudflare   DNS 在 Cloudflare：用 CF API，自动续期
#   ./get-cert.sh --manual       DNS 在其他服务商：手动加 TXT，每次续期都要手动
set -euo pipefail
cd "$(dirname "$0")"

MODE=dns_ali
case "${1:-}" in
    --cloudflare|--cf) MODE=cf ;;
    --manual) MODE=manual ;;
    "") ;;
    *) echo "用法：./get-cert.sh [--cloudflare|--manual]" >&2; exit 2 ;;
esac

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

if [ "$MODE" = dns_ali ]; then
    if [ -f .aliyun.env ]; then
        Ali_Key="${Ali_Key:-$(read_var .aliyun.env Ali_Key)}"
        Ali_Secret="${Ali_Secret:-$(read_var .aliyun.env Ali_Secret)}"
    fi
    : "${Ali_Key:?缺少 Ali_Key：DNS 不在阿里云请改用 ./get-cert.sh --cloudflare 或 --manual}"
    : "${Ali_Secret:?缺少 Ali_Secret：DNS 不在阿里云请改用 ./get-cert.sh --cloudflare 或 --manual}"
fi

if [ "$MODE" = cf ]; then
    if [ -f .cloudflare.env ]; then
        CF_Token="${CF_Token:-$(read_var .cloudflare.env CF_Token)}"
        CF_Zone_ID="${CF_Zone_ID:-$(read_var .cloudflare.env CF_Zone_ID)}"
    fi
    : "${CF_Token:?缺少 CF_Token：请 cp .cloudflare.env.example .cloudflare.env 并填写 Cloudflare API Token}"
    export CF_Token
    [ -n "${CF_Zone_ID:-}" ] && export CF_Zone_ID
fi

ACME_SH="${ACME_SH:-$HOME/.acme.sh/acme.sh}"
if [ ! -x "$ACME_SH" ]; then
    echo "安装 acme.sh ..."
    curl -fsSL https://get.acme.sh | sh -s "email=admin@${LOTTERY_DOMAIN}"
    ACME_SH="$HOME/.acme.sh/acme.sh"
fi

"$ACME_SH" --set-default-ca --server letsencrypt

case "$MODE" in
    cf)
        echo "为 ${LOTTERY_DOMAIN} 申请证书（Cloudflare DNS-01）..."
        "$ACME_SH" --issue --dns dns_cf -d "${LOTTERY_DOMAIN}" --keylength ec-256 || true
        ;;
    dns_ali)
        echo "为 ${LOTTERY_DOMAIN} 申请证书（阿里云 DNS-01）..."
        "$ACME_SH" --issue --dns dns_ali -d "${LOTTERY_DOMAIN}" --keylength ec-256 || true
        ;;
    manual)
        echo "为 ${LOTTERY_DOMAIN} 申请证书（手动 DNS 模式）..."
        echo "下面会输出一条 TXT 记录，请到域名控制台添加："
        echo "  主机记录：_acme-challenge，类型：TXT"
        echo
        "$ACME_SH" --issue --dns --keylength ec-256 -d "${LOTTERY_DOMAIN}" \
            --yes-I-know-dns-manual-mode-enough-go-ahead-please || true
        echo
        read -r -p "添加 TXT 记录并等 1~2 分钟生效后，按回车继续..."
        "$ACME_SH" --renew --dns --keylength ec-256 -d "${LOTTERY_DOMAIN}" --ecc \
            --yes-I-know-dns-manual-mode-enough-go-ahead-please || true
        ;;
esac

mkdir -p certs
RELOAD_CONTAINER="${RELOAD_CONTAINER:-log-lottery-caddy-1}"
"$ACME_SH" --install-cert -d "${LOTTERY_DOMAIN}" --ecc \
    --key-file "$PWD/certs/key.pem" \
    --fullchain-file "$PWD/certs/fullchain.pem" \
    --reloadcmd "docker exec ${RELOAD_CONTAINER} caddy reload --config /etc/caddy/Caddyfile || true"

if [ ! -s certs/fullchain.pem ] || [ ! -s certs/key.pem ]; then
    echo "证书申请失败。请检查 API 凭据权限、域名 DNS 提供商和域名解析。" >&2
    exit 1
fi

chmod 600 certs/key.pem
if [ "$MODE" = manual ]; then
    echo "注意：手动模式无法自动续期，证书 90 天有效，到期前重新执行 ./get-cert.sh --manual。"
fi
echo "证书已就绪：$PWD/certs/"
echo "下一步：docker compose -f docker-compose.https-runtime.yml up -d"
