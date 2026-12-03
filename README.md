<div align="center">
    <a href="https://lottery.zzio.de/log-lottery">
        <img src="./static/images/lottery.png" width="100" height="100" />
    </a>

# log-lottery

[![github stars](https://img.shields.io/github/stars/s1xu/log-lottery)](https://github.com/s1xu/log-lottery)
[![version](https://img.shields.io/github/package-json/v/s1xu/log-lottery)](https://github.com/s1xu/log-lottery)
[![License MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://github.com/s1xu/log-lottery)
[![last commit](https://img.shields.io/github/last-commit/s1xu/log-lottery)](https://github.com/s1xu/log-lottery/commits/)

> Fork 自 [LOG1997/log-lottery](https://github.com/LOG1997/log-lottery)，感谢原作者的出色工作！

</div>

log-lottery 是一个可配置可定制化的抽奖应用，炫酷 3D 球体，可用于年会抽奖等活动，支持奖品、人员、界面、图片音乐配置。

> 如果进入网站遇到图片无法显示或有报错的情况，请先到【全局配置】-【界面配置】菜单中点击【重置所有数据】按钮清除数据后进行更新。

## 访问地址

使用 PC 端最新版 Chrome 或 Edge 浏览器访问：

[lottery](https://lottery.zzio.de/log-lottery)

## 相对于上游的个性化改进

### 功能增强
- ✨ 奖项配置支持 Excel 导入导出
- ✨ 首页新增当前奖品卡片展示和跑马灯效果
- ✨ 首页背景颜色可配置
- ✨ 左侧奖品列表超长时自动滚动动画

### 交互优化
- 🎯 奖项删除增加二次确认
- 🎯 取消抽奖增加二次确认
- 🎯 左侧奖品列表默认隐藏，操作按钮始终显示
- 🎯 临时抽奖弹窗按钮样式优化
- 🎯 已中奖人员按时间倒序展示

### Bug 修复
- 🐛 修复 Windows 下 3D 卡片渲染模糊问题
- 🐛 修复奖品卡片图片不响应数据变化
- 🐛 修复删除奖项后数据未同步更新
- 🐛 修复首页奖项列表收起动画不流畅

...
需要更多功能或发现bug请留言[issues](https://github.com/s1xu/log-lottery/issues)

## 详细介绍

### 配置参与人员

于人员配置管理界面下载excel模板，按要求填好数据后导入即可。

### 配置奖项

于奖项配置管理界面添加奖项后，自定义修改名称、抽取人数、是否全员参加、图片显示。

### 界面配置

可自定义配置标题、列数、卡片颜色、首页图案等。

### 图片和音乐管理

上传图片或音乐即可，数据使用indexdb在浏览器本地进行存储。

## 预览

首页
<div align="center">
    <img src="./static/images/home.png" alt="img2-1" width="400" style="border-radius: 12px; box-shadow: 0 4px 12px rgba(0,0,0,0.1); margin: 8px;">
</div>

抽奖
<div align="center">
    <img src="./static/images/lottery-enter.png" alt="img2-1" width="400" style="border-radius: 12px; box-shadow: 0 4px 12px rgba(0,0,0,0.1); margin: 8px;">
    <img src="./static/images/lottery-done.png" alt="img2-2" width="400" style="border-radius: 12px; box-shadow: 0 4px 12px rgba(0,0,0,0.1); margin: 8px;">
</div>

配置
<div align="center">
    <img src="./static/images/config_personall.png" alt="img2-1" width="400" style="border-radius: 12px; box-shadow: 0 4px 12px rgba(0,0,0,0.1); margin: 8px;">
    <img src="./static/images/config_prize.png" alt="img2-1" width="400" style="border-radius: 12px; box-shadow: 0 4px 12px rgba(0,0,0,0.1); margin: 8px;">
    <img src="./static/images/prize_del_confirm.png" alt="img2-1" width="400" style="border-radius: 12px; box-shadow: 0 4px 12px rgba(0,0,0,0.1); margin: 8px;">
    <img src="./static/images/config_pattern.png" alt="img2-1" width="400" style="border-radius: 12px; box-shadow: 0 4px 12px rgba(0,0,0,0.1); margin: 8px;">
</div>

图片音乐配置

## 技术

- vue3
- threejs
- indexdb
- pinia
- daisyui
- Node.js、SQLite

## 本地运行

需要 Node.js 22.13 或更新版本。默认 Web 版使用同源 API，服务端用 SQLite 持久化各场活动的人员、奖项及中奖记录。界面配置、图片和音乐保存在当前浏览器。首次启动会创建空数据库。

1. 运行 `pnpm install` 安装依赖。
2. 将 `.env.server.example` 复制为 `.env.server`，填写至少 12 个字符的 `LOTTERY_ADMIN_PASSWORD`。
3. 运行 `corepack pnpm run server` 启动后端，再在另一个终端运行 `corepack pnpm dev`。`pnpm server` 会调用 pnpm 自带的包存储服务命令，启动项目后端需要写明 `run`。启动后可访问 `http://127.0.0.1:8090/api/health` 检查服务状态。
4. 打开 `http://localhost:6719/log-lottery`，登录后创建活动。活动管理页提供报名二维码、抽奖入口、人员与奖项配置、中奖记录。

配置奖项后点击「保存奖项」。人员 Excel 导入会追加名单，并按姓名和部门去重。人员页面可以刷新刚收到的报名。扫码报名只需填写姓名，提交后会拿到一个 8 位报名编号，中奖签到时凭编号核对；同名参与者各自拥有不同编号，可以在人员列表和中奖记录的「报名编号」列查看。抽奖页点击「抽取幸运儿」时由服务端抽取，点击「继续」确认入账，点击「取消」作废本轮。进入抽奖页后可以恢复待确认的一轮。

运行 `pnpm test --run` 和 `pnpm test:server` 分别执行前端和后端测试。运行 `pnpm build` 后，`pnpm run server` 也会在 `http://localhost:8090/log-lottery` 直接提供构建后的页面。

### 局域网扫码报名

手机和电脑连接同一个 Wi-Fi。使用 `corepack pnpm dev` 启动的 `6719` 页面打开活动管理，再用手机扫当前页面显示的报名二维码。电脑从 `localhost` 打开时，二维码会使用电脑的局域网 IP。如果电脑有多块网卡且选错了地址，在 `.env.local` 设置 `VITE_QR_HOST=电脑的 Wi-Fi IPv4 地址`，重启前端后重新打开二维码。

## 公网部署

推荐使用 `deploy/` 下的 Docker + Caddy 配置，完整步骤见 [deploy/README.md](./deploy/README.md)。

关键点：

- 单实例运行 `pnpm run server`（Node.js 22.13+），或直接使用项目根目录的 `Dockerfile`。
- 必须设置 `NODE_ENV=production`、至少 12 位的 `LOTTERY_ADMIN_PASSWORD`，以及 `LOTTERY_PUBLIC_ORIGIN=https://你的域名`（末尾不加 `/`）。
- 由 HTTPS 反向代理将域名的全部路径转发至后端 `8090`；公网只开放 80/443，不要直接暴露 8090。
- 将 `LOTTERY_DB_PATH` 指向持久化目录（Docker 挂载 `/app/data`），并定期备份 SQLite。
- 按客户端 IP 限制报名频率时，由代理覆盖 `X-Real-IP`（Caddy 配置已处理，Nginx 为 `proxy_set_header X-Real-IP $remote_addr;`），再设置 `LOTTERY_TRUST_PROXY=true`。

服务器上（代码已推送到 Git 后）：

```bash
cd deploy
cp .env.example .env && nano .env    # 填写域名、管理员密码、LOTTERY_PUBLIC_ORIGIN
docker compose up -d --build
```

日常更新用 `./deploy/update.sh`，备份用 `./deploy/backup.sh`。

中国大陆服务器还没备案时，可用非标端口临时上线：`deploy/docker-compose.unfiled.yml` + `deploy/get-cert.sh`，步骤见 [deploy/README.md](./deploy/README.md) 的「未备案临时上线」一节。

## 纯静态与桌面模式

Cloudflare Pages、GitHub Pages 等纯静态托管可设置 `VITE_LOTTERY_OFFLINE=true` 后运行 `pnpm build`，使用原有本机抽奖模式。桌面版及 `pnpm build:file` 也使用本机模式。`ws_server/` 是本机模式可选的旧 WebSocket 服务，公网版的报名和抽奖由 `server/` 提供。


## 支持项目

如果觉得本项目有帮助，欢迎 Star 支持！

同时也请支持原作者 [LOG1997](https://github.com/LOG1997/log-lottery)。

> 项目思路来源于 <https://github.com/moshang-xc/lottery>
## License

[MIT](http://opensource.org/licenses/MIT)
