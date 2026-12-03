# log-lottery 公网部署手册（Docker + Caddy 自动 HTTPS）

本目录是一套可直接在 Linux VPS（阿里云 ECS 等）上运行的部署配置：

```
浏览器 ──HTTPS──> Caddy(80/443, 自动证书) ──HTTP──> app(Node + SQLite, 仅内网 8090)
```

- `app` 服务：`server/index.mjs`，用 SQLite 存活动、人员、奖项、中奖记录。
- `caddy` 服务：反向代理 + Let's Encrypt 自动申请/续期证书 + HTTP 跳 HTTPS。
- 数据卷：`log-lottery_lottery-data`（数据库）、`log-lottery_caddy-data`（证书）。
- 后端端口 8090 不对公网暴露，公网只开放 80/443。

> 单实例限制：登录会话、限流状态都在单进程内，**不要**用 `--scale` 起多副本。

> 还没备案、明天就要用？中国大陆 ECS 的 80/443 会被拦，但非标端口一般可用，见文末「未备案临时上线（非标端口 8443）」。
>
> 域名 DNS 不在阿里云（如 `*.ggff.net` 免费子域名）时，看「域名 DNS 不在阿里云」一节，证书要用 `--manual` 或改走 Cloudflare Tunnel。

---

## 0. 前置条件（阿里云控制台）

| 项目 | 要求 |
| --- | --- |
| 服务器 | Linux（Ubuntu 22.04/24.04 推荐），2 核 4G 起；2G 内存请先加 2G swap（`vite build` 容易 OOM） |
| 安全组 | 放行入方向 **22、80、443**（TCP），443/UDP 可选 |
| 域名 | 添加 A 记录：`lottery.example.com` → 服务器公网 IP |
| 备案 | **中国内地地域的 ECS 必须完成 ICP 备案**，否则 80/443 会被运营商拦截；香港/海外地域无需备案 |
| 端口 | 确认云厂商没有额外封 80/443 |

验证 DNS 已生效（在本地执行）：

```bash
nslookup lottery.example.com
```

> 如果域名套了 Cloudflare，首次申请证书先设为「仅 DNS / 灰云」，证书签发成功后再决定是否开代理。

---

## 1. 本地：先把代码提交并推送

**这一步不能跳过。** 当前工作区里的 `Dockerfile`、`server/`、`.env.server.example` 等改动还没提交，服务器 clone 到的会是旧的纯静态 Nginx 镜像，部署会失败。

```bash
cd /path/to/loterry
git add -A
git commit -m "feat(deploy): 服务端版本与 Docker 部署配置"
git push origin main
```

---

## 2. 服务器：安装 Docker

```bash
# Ubuntu / Debian
curl -fsSL https://get.docker.com | sh
systemctl enable --now docker
docker compose version     # 需要 v2.x
```

国内服务器脚本较慢时可改用阿里云镜像：

```bash
curl -fsSL https://get.docker.com | sh -s -- --mirror Aliyun
```

如果拉取 `node:22-bookworm-slim`、`caddy:2-alpine` 超时，在 `/etc/docker/daemon.json` 配置阿里云容器镜像加速器（阿里云控制台「容器镜像服务 → 镜像工具 → 镜像加速器」）后执行 `systemctl restart docker`。

（可选）时区与时间同步，影响登录会话过期时间：

```bash
timedatectl set-timezone Asia/Shanghai
timedatectl set-ntp true
```

（可选）2G 内存的机器加 swap：

```bash
fallocate -l 2G /swapfile && chmod 600 /swapfile
mkswap /swapfile && swapon /swapfile
echo '/swapfile none swap sw 0 0' >> /etc/fstab
```

---

## 3. 服务器：拉取代码

```bash
apt-get update && apt-get install -y git
git clone https://github.com/zdjy/lottery2.git /opt/log-lottery
cd /opt/log-lottery/deploy
```

私有仓库请用 SSH 地址或带 token 的 HTTPS 地址。

---

## 4. 服务器：填写配置

```bash
cd /opt/log-lottery/deploy
cp .env.example .env
openssl rand -base64 24          # 生成管理员密码，复制到下一步
nano .env
chmod 600 .env
```

`.env` 需要填三项：

```bash
LOTTERY_DOMAIN=lottery.example.com          # 不带 https:// 和结尾斜杠
LOTTERY_ADMIN_PASSWORD=生成的强密码          # 12~256 个字符
LOTTERY_PUBLIC_ORIGIN=https://lottery.example.com   # 不带结尾斜杠
LOTTERY_TRUST_PROXY=true
```

说明：

- `LOTTERY_PUBLIC_ORIGIN` 与浏览器地址必须**完全一致**（协议、域名、端口）。不一致时 POST 请求会返回 `403 请求来源不受信任`。
- 密码至少 12 位，否则后端会拒绝启动。
- `NODE_ENV`、`LOTTERY_HOST`、`LOTTERY_PORT`、`LOTTERY_DB_PATH` 已由 compose 固定，不要在 `.env` 里覆盖。

---

## 5. 服务器：构建并启动

```bash
cd /opt/log-lottery/deploy
docker compose up -d --build
docker compose ps
docker compose logs -f caddy          # 看到 certificate obtained 即证书签发成功
```

首次构建会下载依赖并执行 `vue-tsc + vite build`，一般 3~10 分钟。`Ctrl+C` 只退出日志，不影响容器。

常用命令：

```bash
docker compose logs -f app        # 后端日志
docker compose restart app        # 只重启后端
docker compose down               # 停止（保留数据卷）
docker compose up -d              # 再启动（不重建镜像）
```

---

## 6. 验证

```bash
curl -I https://lottery.example.com/log-lottery
curl https://lottery.example.com/api/health     # {"ok":true}
```

浏览器打开 `https://lottery.example.com/log-lottery`，用 `.env` 里的管理员密码登录，创建活动、导入人员、配置奖项。

手机扫码报名要求 **HTTPS + 公网域名**（浏览器只允许安全上下文调用摄像头），域名部署正好满足。

> ⚠️ 界面配置、图片、音乐存在**浏览器 IndexedDB**，按「协议+域名」隔离。在最终域名下做的配置换域名后会看不到；而人员、奖项、中奖记录在服务端 SQLite，跟着数据卷走。建议首次就在正式域名下完成配置。

---

## 7. 日常运维

### 更新到最新代码

```bash
cd /opt/log-lottery
./deploy/update.sh
```

脚本会检查工作区是否干净 → `git pull --ff-only` → 重建镜像 → 滚动重启。数据库在数据卷里，重建不丢数据。

### 备份数据库

```bash
cd /opt/log-lottery/deploy
chmod +x backup.sh update.sh      # 首次执行一次
./backup.sh                        # 生成 ./backups/lottery-时间戳.sqlite
```

`backup.sh` 用 `VACUUM INTO` 在线快照，不停服；默认保留 14 天（`KEEP_DAYS` 可调）。加定时任务：

```bash
crontab -e
# 每天 03:17 备份
17 3 * * * cd /opt/log-lottery/deploy && ./backup.sh >> /var/log/lottery-backup.log 2>&1
```

建议再把 `deploy/backups/` 同步到对象存储或另一台机器（ECS 挂了同机备份也没了）。

### 恢复备份

```bash
cd /opt/log-lottery/deploy
docker compose stop app
docker compose cp ./backups/lottery-20250101-031700.sqlite \
  app:/app/data/lottery.sqlite
docker compose run --rm --no-deps app sh -c 'rm -f /app/data/lottery.sqlite-wal /app/data/lottery.sqlite-shm'
docker compose start app
```

### 证书

Caddy 自动续期，无需操作。排查证书问题看 `docker compose logs caddy`。

---

## 8. 故障排查

| 现象 | 原因 / 处理 |
| --- | --- |
| 容器起不来，日志报 `请配置 12 至 256 个字符的 LOTTERY_ADMIN_PASSWORD` | `.env` 密码为空或不足 12 位 |
| 报 `生产环境需要设置 LOTTERY_PUBLIC_ORIGIN` | `.env` 没填 `LOTTERY_PUBLIC_ORIGIN` |
| 报 `LOTTERY_PUBLIC_ORIGIN 必须是 HTTPS 站点源地址，且末尾不带斜杠` | 带了结尾 `/`、写成 `http://`、或带了路径 |
| 打开页面 502 | `docker compose ps` 看 app 是否 healthy；`docker compose logs app` |
| 登录/提交报 `403 请求来源不受信任` | 浏览器地址与 `LOTTERY_PUBLIC_ORIGIN` 不一致（http/https、域名、端口） |
| 证书一直签不下来 | DNS 未生效、80 端口未放行、内地未备案、Cloudflare 代理干扰（先改灰云） |
| 登录后立刻掉线 | 必须走 HTTPS；`__Host-` 前缀 Cookie 只在 HTTPS 下生效 |
| 构建被 Killed | 内存不足，加 swap 或换 4G 机型 |
| 扫码打不开 | 必须 HTTPS + 公网可访问域名，不能用 IP 或局域网地址 |
| 端口 8090 被公网扫到 | 不要把 compose 里的 `expose` 改成 `ports`，公网入口只留 Caddy |

---

## 未备案临时上线（非标端口 8443）

**背景**：中国大陆地域的 ECS，未备案域名的 80/443 会被阻断；ICP 备案管局审核通常 1~20 天，来不及。非 80/443 端口一般不受影响，所以把 HTTPS 改到 8443，今天就能上线。

| | 标准部署 | 未备案临时部署 |
| --- | --- | --- |
| 端口 | 80 + 443 | 8443 |
| 证书 | Caddy 自动申请（HTTP-01） | acme.sh 走阿里云 DNS API（DNS-01） |
| 访问地址 | `https://域名/log-lottery` | `https://域名:8443/log-lottery` |
| 备案 | 大陆服务器需要 | 临时不需要 |

### 1. 域名解析与安全组

- A 记录：`lottery.example.com` → ECS 公网 IP（不用等备案）。
- 安全组放行 TCP **8443**（22 保持放行；80/443 可以先不开）。
- 确认域名的 DNS 托管在阿里云云解析（NS 里含 `hichina.com`）：

```bash
nslookup -type=ns lottery.example.com
```

### 2. 创建只有 DNS 权限的 AccessKey

阿里云控制台 → **RAM 访问控制 → 用户 → 创建用户**（勾选「OpenAPI 调用访问」）→ 授权 `AliyunDNSFullAccess`（更小权限可自定义策略，只允许操作 `_acme-challenge` 的 TXT 记录）。保存 AccessKey ID / Secret。

### 3. 填配置

```bash
cd /opt/log-lottery/deploy
cp .env.example .env
nano .env
# LOTTERY_DOMAIN=lottery.example.com
# LOTTERY_ADMIN_PASSWORD=至少12位
# LOTTERY_PUBLIC_ORIGIN=https://lottery.example.com:8443   ← 注意带端口
# LOTTERY_HTTPS_PORT=8443

cp .aliyun.env.example .aliyun.env
nano .aliyun.env            # 填 Ali_Key / Ali_Secret
chmod 600 .env .aliyun.env
```

### 4. 申请证书

```bash
./get-cert.sh
```

脚本会安装 acme.sh、用 DNS-01 申请 Let's Encrypt 证书到 `deploy/certs/`，并写入自动续期任务（续期后自动 `caddy reload`）。可重复执行。

### 5. 启动与验证

```bash
docker compose -f docker-compose.unfiled.yml up -d --build
docker compose -f docker-compose.unfiled.yml logs -f caddy
curl -I https://lottery.example.com:8443/log-lottery
```

浏览器打开 `https://lottery.example.com:8443/log-lottery`。二维码地址取自当前访问地址，会自动带 `:8443`，扫码正常。

### 注意事项

- 部分公司/酒店网络会屏蔽非标端口。活动前用手机 4G 和现场 Wi-Fi 各测一次；被拦就换端口：改 `.env` 的 `LOTTERY_HTTPS_PORT=9443` 和 `LOTTERY_PUBLIC_ORIGIN` 的端口，再执行 `docker compose -f docker-compose.unfiled.yml up -d`。
- 端口必须和 `LOTTERY_PUBLIC_ORIGIN` 完全一致，否则登录会报 `403 请求来源不受信任`。
- 证书续期任务在 `root` 的 crontab 里；用非 root 运行 `get-cert.sh` 时请确保该用户 crontab 可用。
- 如果域名 NS 已改到 Cloudflare 等非阿里云 DNS，`dns_ali` 会失败；这种情况改用 Cloudflare Tunnel，或把 DNS 改回阿里云。
- 这是临时方案，不适合长期对外使用。

### 更省心的替代：香港/海外服务器

同一套 `deploy/docker-compose.yml` 无需改动：买一台阿里云香港轻量（约 ¥24~40/月，无备案要求）→ 域名 A 记录指向香港 IP → 按标准步骤 `docker compose up -d --build` → 直接用 `https://域名/log-lottery` 标准 443。预算允许时优先选这个。

## 域名 DNS 不在阿里云（免费子域名 / 其他注册商）

判断方法：

```bash
nslookup -type=ns 你的域名
```

返回的不是 `*.hichina.com`，就属于这种情况，`./get-cert.sh` 默认的阿里云 API 用不了。以 `z-zid.ggff.net`（NS 为 `dns1-3.topdn.net`）为例。

### 先确认面板能不能加 DNS 记录

在域名面板里找「DNS 管理 / DNS 记录 / 域名解析 / Manage DNS」：

- **有** → 走方案 A，保留现有 NS，改动最小。
- **只有「名称服务器」一页** → 走方案 B（Cloudflare）。

### 方案 A：面板能加记录（保留现有 NS）

1. 加 A 记录：类型 `A`，主机记录 `@`（或该面板要求的前缀），值填 ECS 公网 IP。
2. 申请证书（手动 DNS 模式）：

```bash
cd /opt/log-lottery/deploy
cp .env.example .env && nano .env   # 见下方配置
./get-cert.sh --manual
```

脚本会打印一条 TXT 记录，把它填进面板（主机记录 `_acme-challenge`，类型 `TXT`），等 1~2 分钟，回终端按回车。

3. 启动：

```bash
docker compose -f docker-compose.unfiled.yml up -d --build   # 1~2G 内存的机器见「低内存服务器」一节
```

`.env` 关键项：

```bash
LOTTERY_DOMAIN=z-zid.ggff.net
LOTTERY_ADMIN_PASSWORD=至少12位
LOTTERY_PUBLIC_ORIGIN=https://z-zid.ggff.net:8443
LOTTERY_HTTPS_PORT=8443
```

访问 `https://z-zid.ggff.net:8443/log-lottery`。

> 手动模式不自动续期，证书 90 天有效，到期前重新执行 `./get-cert.sh --manual`。

### 方案 B：面板只有 NS（推荐）

把 NS 交给 Cloudflare，再用 Tunnel，服务器不需要开放任何公网端口：

1. Cloudflare 控制台 → Add a site → `z-zid.ggff.net` → 选 Free。
2. 把 CF 分配的两个 NS 填到域名面板的「域名服务器 1 / 2」，清空 3、4，点「更新」。
3. 等 Cloudflare 显示 **Active**（几分钟到几小时）。
4. Zero Trust → Networks → Tunnels → Create a tunnel（选 Cloudflared）→ 复制 token。
5. 在该 Tunnel 里添加 Public hostname：`z-zid.ggff.net` → 服务 `http://caddy:80`。
6. 服务器上填 `.env`：

```bash
LOTTERY_DOMAIN=z-zid.ggff.net
LOTTERY_ADMIN_PASSWORD=至少12位
LOTTERY_PUBLIC_ORIGIN=https://z-zid.ggff.net
CLOUDFLARE_TUNNEL_TOKEN=粘贴第 4 步的 token
```

7. 启动：

```bash
docker compose -f docker-compose.tunnel.yml up -d --build
docker compose -f docker-compose.tunnel.yml logs -f cloudflared
```

8. 访问 `https://z-zid.ggff.net/log-lottery`（标准 443，无备案、无需开端口）。

> 如果 Cloudflare 添加站点时提示不能添加子域名，说明这个免费域名不被接受，退回方案 A，或换自己注册的域名。

### 方案 B+：用 Cloudflare API 自动签证书（推荐）

```bash
cd /opt/log-lottery/deploy
cp .cloudflare.env.example .cloudflare.env && nano .cloudflare.env   # 填 CF_Token
./get-cert.sh --cloudflare
docker compose -f docker-compose.https-runtime.yml up -d
```

Cloudflare Token 权限：`Zone → DNS → Edit`，资源限定到这个域名；同时加 `Zone → Zone → Read`，或在 `.cloudflare.env` 填 `CF_Zone_ID`。

`.env` 关键项：

```bash
LOTTERY_DOMAIN=z-zid.ggff.net
LOTTERY_PUBLIC_ORIGIN=https://z-zid.ggff.net:8443
LOTTERY_HTTPS_PORT=8443
LOTTERY_ADMIN_PASSWORD=至少12位
```

证书 90 天，acme.sh 的 cron 会自动续期并 reload Caddy；`deploy/certs/` 挂给 Caddy 只读使用。

`docker-compose.https-runtime.yml` 是低内存服务器专用：app 用现成镜像，Caddy 只做 TLS 和反代，不会在服务器上编译。

### 免费子域名的风险

`ggff.net` 这类免费子域名可能被部分公司网络 / DNS 拦截，也不适合长期对外。正式活动建议用自己注册的域名；配香港/海外服务器时无需备案。

## 不用域名：直接 IP 访问

能用。后端在「没有 `LOTTERY_PUBLIC_ORIGIN`」时会自动降级：改用非 Secure Cookie，并按请求的 Host 头校验来源。我已在本地验证过登录、会话、接口都正常。

| 方式 | 访问地址 | 加密 | 适合 |
| --- | --- | --- | --- |
| IP + HTTP | `http://公网IP:8443/log-lottery` | 无 | 临时内部活动，最稳最快 |
| IP + 自签 HTTPS | `https://公网IP:8443/...` | 有，但浏览器报「不安全」并拦截 | 不推荐，参与者会退 |
| Cloudflare 快速隧道 | `https://随机.trycloudflare.com` | 真证书 | 没域名又想要 HTTPS，但 URL 会变 |

### 方式 1：IP + HTTP（推荐兜底）

```bash
cd /opt/log-lottery/deploy
cp .env.example .env
nano .env                     # 只填 LOTTERY_ADMIN_PASSWORD，其他留空
docker compose -f docker-compose.ip.yml up -d --build
```

阿里云安全组放行 **TCP 8443**，访问 `http://公网IP:8443/log-lottery`。

`docker-compose.ip.yml` 里已经固定了：

- `NODE_ENV=development`：production 会强制要求 `LOTTERY_PUBLIC_ORIGIN`，没有域名就起不来；
- `LOTTERY_PUBLIC_ORIGIN=""`：留空才会走 Host 头校验 + 非 Secure Cookie；
- `LOTTERY_TRUST_PROXY=false`：直连，没有代理。

需要知道的取舍：

- **明文传输**：管理员密码和会话可被同网络的人嗅探。只建议临时使用，活动结束后换密码。
- 浏览器地址栏会显示**「不安全」**；参与者扫码仍可正常报名，但少数人会介意。
- `navigator.clipboard` 在非安全上下文不可用：**「复制报名链接 / 复制报名编号」按钮会失败**，改用二维码或手动记录/截图。
- 二维码会编码成 `http://公网IP:8443/...`，手机能扫。
- 部分公司/酒店网络会拦非 443 端口，现场前用 4G 和现场 Wi-Fi 各测一次。
- 换端口：`LOTTERY_HTTP_PORT=9443 docker compose -f docker-compose.ip.yml up -d`。

### 方式 2：IP + 自签证书（不推荐）

Caddy 的 `tls internal` 可以给 IP 发自签证书，但所有参与者都会看到「您的连接不是私密连接」，需要手动点「高级 → 继续前往」，公开活动不建议。

### 方式 3：Cloudflare 快速隧道

能给一个真证书的随机域名，但有两个前提：URL 必须先拿到并写进 `LOTTERY_PUBLIC_ORIGIN`（否则浏览器 `https://` 的 Origin 对不上，登录会 403），且进程重启后 URL 会变。适合临时演示，不适合正式活动；需要的话告诉我，我按你的场景配好。

### 换地址的代价

- 人员、奖项、中奖记录在服务端 SQLite（数据卷），**换地址不丢**。
- 界面配置、图片、音乐在浏览器 IndexedDB，按「协议+域名+端口」隔离，**换地址要重配**。
- 所以：可以先用 IP 跑通全流程（导入人员、配奖项、试抽一轮），但正式使用的界面/素材最好放到最终地址上再做。

## 低内存服务器（1~2G）：不要在服务器上构建

`vue-tsc + vite build` 在 1G 内存的机器上会耗尽内存并拖垮 SSH。这类机器改为**本地构建 + 只传镜像**：

```bash
# 本地执行，一条命令完成：构建 -> 打包 -> 上传 -> 服务器 docker build -> 启动
SERVER=root@服务器IP SSH_KEY=~/.ssh/你的私钥 ./deploy/build-runtime.sh
```

它用的是 `deploy/Dockerfile.runtime` 和 `deploy/docker-compose.ip-runtime.yml`：镜像里只有 `dist/` 和 `server/`，服务器上的 `docker build` 只是复制文件，几秒完成。

注意：

- 这台机器上不要再用 `docker compose --build` 或 `deploy/update.sh`（会再次 OOM）。
- 代码更新后重新执行 `build-runtime.sh` 即可，数据卷不受影响。
- 如果 swapping 已经卡死，在云控制台强制重启实例，再执行上面的命令。

## 附：不用 Docker 的裸机方式

```bash
cd /opt/log-lottery
corepack enable && corepack pnpm install --frozen-lockfile
cp .env.server.example .env.server && nano .env.server    # 生产值同上
corepack pnpm build
NODE_ENV=production corepack pnpm run server
```

需要 Node.js **22.13+**（`node:sqlite` 已解禁），并自己用 Nginx/Caddy 反代 + 证书，再用 systemd 守护。Docker 方式已经把 Node 版本和重启策略固定好，优先用 Docker。

---

## 附：与纯静态部署的区别

`VITE_LOTTERY_OFFLINE=true` 构建的是纯前端（Cloudflare Pages/GitHub Pages）模式，数据全在浏览器，**不支持**报名、服务端抽奖、多设备共享。本手册构建的是完整 Web 版（`server/` + SQLite），两者不要混用。
