# 竞友汇

面向多所高校的校内竞赛与组队社区。访客选择学校后可浏览该校公开内容，注册和登录按学校与学号识别账号。学生和校内管理员登录后仅可访问本校数据。超级管理员可在顶栏切换学校，管理所选学校的资源和管理员权限。

演示环境提供安徽师范大学、安徽大学和合肥工业大学。三校各有独立的演示账号、赛事和招募。升级已有开发环境时，在根目录运行 `pnpm db:migrate`、`pnpm db:generate` 和 `pnpm db:seed`。

## 项目结构

```text
AHNU-CCC/
├── client/             React 前端与 Tauri 工程
│   ├── src/
│   │   └── i18n/       前端 JSON 语言资源
│   └── src-tauri/
├── server/             NestJS 服务端
│   ├── src/
│   │   └── i18n/       错误、通知与演示内容的 JSON 语言资源
│   ├── prisma/         数据模型、迁移与种子数据
│   └── test/
├── docs/               总体设计与 Demo 设计
├── .vscode/            共享编辑器设置
├── compose.yaml        开发环境的 MySQL
├── compose.backend.yaml 单镜像部署 API 和 MySQL
├── package.json        pnpm workspace 与统一命令
└── pnpm-lock.yaml   工作区依赖锁文件
```

前端采用 React 19、TypeScript、M3E 2.13.10、Tailwind CSS 4、React Router 7、TanStack Query 和 Zustand。服务端采用 NestJS 11、Prisma 6 和 MySQL 8。前后端通过 `/api` 通信，前端开发服务代理 `/api` 与 `/uploads` 请求。

## 页面导航

桌面侧栏和移动端底栏均提供「发现、赛事、招募、消息、我的」五个入口。「我的」首页显示头像、昵称和学号，下方的分段列表通往个人资料、队伍、关注、申请、设置和应用信息。管理首页按账号权限列出可用栏目。

登录后，点击赛事详情页的铃铛即可关注或取消关注，在「我的 → 我的关注」查看当前学校已关注的赛事。已下架赛事可直接在「我的关注」中取消关注。在赛事列表或招募广场，点击右下角的「+」可提交赛事或创建队伍。

点击赛事或队伍卡片即可打开详情。队长在「我的 → 我的队伍 → 管理队伍」处理入队申请，修改招募信息后通过「保存并提交审核」重新送审。

## 校内交流会

桌面通过侧栏进入，移动端从「发现 → 交流会」进入。游客选校后可搜索房间、播放帖子中的 MP4 和旁听。学生登录后可发布图文或视频、留言、申请连麦。主持人审批连麦，每个房间同时允许主持人和一位观众发言。房间时长从发布时刻计算，结束后原链接和附件保留，登录用户仍可回复。

首次部署和升级时执行 `pnpm db:migrate` 和 `pnpm db:generate`。本机运行时，附件保存在服务端工作目录的 `private-exchange-media/`。Compose 部署使用独立的 `exchange-media` 卷，成果配图保存在独立的 `portfolio-media` 卷，备份时应与数据库一起保存。媒体和语音请求均由 API 核对学校。在线语音使用浏览器麦克风、MediaRecorder 和 Web Audio API；远程网页需要 HTTPS，本机可通过 localhost 或 127.0.0.1 预览。

## 消息与设置

在「消息」中，点击通知会标记已读并打开关联业务页面。右滑未读通知可标记已读，左滑可删除。右上角菜单提供多选，可批量标记已读或删除。

打开 Tauri 客户端的「消息」页时，应用会检查系统通知授权，必要时发出请求。「我的 → 设置 → 系统通知权限」可开关本机通知。移动端可在系统通知面板展开查看审核或申请详情。[消息与系统通知](client/README.md#消息与系统通知)

「我的 → 设置」提供主题、文字大小、页面密度和剪贴板权限。桌面右键或移动端长按可打开应用内文本操作。粘贴前需启用「剪贴板权限」，复制和全选可直接使用。[文本操作与剪贴板](client/README.md#文本操作与剪贴板)

## 单镜像部署后端

在装有 Docker Engine 和 Compose v2 的服务器上，将仓库放到本地，在仓库根目录运行：

```bash
docker compose -f compose.backend.yaml up -d --build --wait
curl -fsS http://127.0.0.1:3000/api/schools
```

一个容器同时运行 NestJS 和 MySQL 8.4，每次启动都会先应用待执行的 Prisma 迁移。首次启动会生成数据库密码和安徽师范大学超级管理员账号 `20260000`。用以下命令查看自动生成的初始登录密码，也可以在**第一次启动前**设置 `SUPER_ADMIN_PASSWORD`（12–128 个字符）。之后通过应用的账号设置修改密码。

```bash
docker compose -f compose.backend.yaml exec backend cat /var/lib/mysql/credentials/admin-initial
```

需要公开演示数据时，在容器就绪后运行以下命令。它会补齐三校的演示账号、赛事和招募，保留已有记录。通过此命令新建的演示管理员没有校级管理权限。

```bash
docker compose -f compose.backend.yaml exec backend ccc-start seed-demo
```

默认发布到服务器的 `127.0.0.1:3000`。将公网 HTTPS 域名的 `/api/` 和 `/uploads/` 反向代理到这个地址，在本地的 `client/.env.production.local` 设置 `VITE_API_URL=https://你的域名/api` 后重新打包客户端。需要更换宿主机监听地址或端口时，设置 `BACKEND_BIND` 或 `BACKEND_PORT`。网页客户端跨域访问时，将网页来源追加到 Compose 的 `CORS_ORIGINS`，多个来源用英文逗号分隔。

数据库和生成的凭据在 `database` 卷，头像和赛事封面在 `uploads` 卷。更新代码后重新执行启动命令即可复用数据。停服使用 `docker compose -f compose.backend.yaml down`，加 `-v` 会删除数据卷。此部署使用独立的新数据库；迁移已有站点时，在停写后导出原业务库（含 Prisma 迁移记录）、恢复到容器的 `ahnu_ccc`，并复制原 `server/uploads/`。上传目录需对容器内的 `ccc` 用户可写。

首次构建需要联网下载基础镜像和 Linux 依赖。也可以在同架构的机器上构建后传输镜像：

```bash
# 构建机器
docker compose -f compose.backend.yaml build
docker save -o ahnu-ccc-backend.tar ahnu-ccc-backend:local

# 将 tar 文件和 compose.backend.yaml 复制到服务器同一目录后执行
docker load -i ahnu-ccc-backend.tar
docker compose -f compose.backend.yaml up -d --no-build --wait
```

## 本地开发

需要 Node.js 22.12 或更新版本、pnpm 12.6.0 和 MySQL 8。以下命令均在仓库根目录执行。

**使用仓库自带的 MySQL 时，先启动 Docker。** Windows 上打开 Docker Desktop，等 Docker 引擎就绪后再运行以下首次配置命令。`pnpm db:up` 会启动 MySQL 容器并等待健康检查通过。

```bash
pnpm install --frozen-lockfile
cp server/.env.example server/.env
pnpm db:up
pnpm db:init
pnpm dev
```

之后重启项目时，确认 Docker 正在运行，执行 `pnpm db:up`，再执行 `pnpm dev`（仅启动后端用 `pnpm dev:server`）。

如果使用已有的 MySQL 8，可跳过 Docker 和 `pnpm db:up`。首次配置时，将 `server/.env` 中的 `DATABASE_URL` 指向该数据库，再执行 `pnpm db:init`。以后确认数据库可连接即可启动后端。

| 服务    | 地址                           |
| ------- | ------------------------------ |
| 前端    | http://localhost:1420          |
| API     | http://127.0.0.1:3000/api      |
| Swagger | http://127.0.0.1:3000/api/docs |

`pnpm dev` 同时启动前后端。独立启动及构建可使用以下命令。

```bash
pnpm dev:client
pnpm dev:server
pnpm build
pnpm start:server
```

前端端口可通过参数覆盖。

```bash
pnpm dev:client --port 1422 --host 127.0.0.1
```

## 桌面端开发与打包

初始化数据库后，在一个终端运行 `pnpm dev:server`。后端已启动时可直接复用。另开终端运行 `pnpm dev:desktop`，Tauri 会启动 Vite 并打开无边框桌面窗口。顶栏右侧提供最小化、最大化或还原、关闭按钮。页面支持热更新，Rust 源码保存后会重新编译并重启应用。

桌面开发使用 `127.0.0.1:1430`，通过 Vite 代理访问本机 API。Web 开发服务可同时在 `localhost:1420` 运行。桌面开发的登录状态和缓存保存在 `client/src-tauri/target/debug/dev-app-data/`。

安装 Rust 和目标平台的 Tauri 构建依赖后，在仓库根目录运行 `pnpm build:desktop`。安装包输出到 `client/src-tauri/target/release/bundle/`。桌面端默认连接本机 `http://127.0.0.1:3000/api`，也可在打包前通过 `VITE_API_URL` 配置 API 地址。

Windows 可用 `pnpm build:desktop --bundles nsis` 生成 EXE 安装包。构建 macOS 或 Linux 安装包时，在对应系统上运行桌面构建命令。

## 移动端开发与打包

移动端调试复用本机 API。先运行 `pnpm dev:server`，然后启动对应平台的开发命令。移动端 Vite 使用端口 `1431`，并代理 `/api` 和 `/uploads`。开发时使用代理即可，若已设置 `VITE_API_URL`，请确保设备能访问该地址。

### Android

安装 Android Studio、JDK 17 或更新版本、Android SDK 36、Build Tools 36 和 NDK。设置 `JAVA_HOME`、`ANDROID_HOME` 和 `NDK_HOME`，将 SDK 的 `platform-tools` 加入 `PATH`。按设备架构安装 Rust 目标，ARM64 真机用 `aarch64-linux-android`，x64 模拟器用 `x86_64-linux-android`。

```sh
rustup target add aarch64-linux-android x86_64-linux-android
adb devices
pnpm dev:android --host 127.0.0.1
```

USB 调试时 Tauri 通过 ADB 转发 `1431` 端口。若设备无法打开页面，可检查 `adb reverse --list`，或运行 `adb reverse tcp:1431 tcp:1431`。走局域网时，给 `--host` 传电脑的局域网 IP，并确保设备可以访问该 IP 的 `1431` 端口。

```sh
pnpm build:android --debug --target aarch64
pnpm build:android --target aarch64
```

命令会在 `client/src-tauri/gen/android/app/build/outputs/` 生成 APK 和 AAB。省略 `--target` 时构建全部 Android 架构，需要预先安装对应 Rust 目标。Release 发布包使用 `ANDROID_KEYSTORE_PATH`、`ANDROID_KEYSTORE_PASSWORD`、`ANDROID_KEY_ALIAS` 和 `ANDROID_KEY_PASSWORD` 配置签名，密钥和密码保存在仓库外。

### iOS

在 macOS 安装 Xcode 和 Rust。首次使用时运行 `pnpm init:ios` 生成 Xcode 工程，真机调试或导出 IPA 时需配置 Apple 开发团队与证书。

```sh
rustup target add aarch64-apple-ios aarch64-apple-ios-sim
pnpm init:ios
pnpm dev:ios
pnpm build:ios
```

Intel Mac 调试模拟器使用 `x86_64-apple-ios`。真机调试时，可用 `pnpm dev:ios --host <电脑局域网IP>`，并在设备上允许局域网访问。

`pnpm init:ios`、`pnpm dev:ios` 和 `pnpm build:ios` 会将仓库中的 `client/src-tauri/icons/AppIcon.appiconset/` 同步到生成的 Xcode 工程。现有工程也可用 `pnpm sync:ios-icon` 单独同步。

移动端正式包构建前，请在 `client/.env.production.local` 设置设备可访问的 API，例如 `VITE_API_URL=https://api.example.com/api`。Android 构建会根据同一个地址生成网络安全配置：使用 HTTP 时仅为该 API 主机添加明文访问例外。更换域名后修改 `VITE_API_URL` 并重新打包即可。API 服务的 `CORS_ORIGINS` 需包含对应 WebView 来源，Android 默认是 `http://tauri.localhost`，iOS 默认是 `tauri://localhost`。

## 演示账号

每所演示学校各有下表中的四个账号。同一学号在不同学校对应独立用户，初始密码均为 `Demo@12345`。共享演示账号只能退出当前会话，无法修改密码或注销其他设备。

| 身份         | 学号     |
| ------------ | -------- |
| 学生         | 20250001 |
| 队长         | 20250002 |
| 设计方向队长 | 20250003 |
| 管理员       | 20259999 |

学生从招募广场提交申请，队长在“我的队伍 → 管理队伍”处理申请。新用户在“申请入站”填写资料，管理员在“管理后台 → 入站申请审核”通过后才能登录。申请被驳回时，登录页显示意见，可用原学号和密码重新提交。管理员也在后台审核赛事与招募。

开发种子 `pnpm db:seed` 为新建的 `20259999` 授予全部七项校级管理权限。Docker 命令 `ccc-start seed-demo` 创建同一学号时权限为空。实际可用的管理栏目取决于超级管理员授予的权限，包括编辑本校赛事、管理本校队伍和用户。停用学生账号会立即注销其已有会话，恢复后可重新登录。

### 超级管理员

在 `server/.env` 设置 `SUPER_ADMIN_PASSWORD`（12–128 个字符），执行 `pnpm db:migrate`、`pnpm db:generate` 和 `pnpm db:seed`。首次初始化会在安徽师范大学创建独立账号 `20260000`；再次运行种子脚本会保留账号密码和已分配的权限。

用该账号登录后，可在顶栏切换校区，通过「管理后台 → 用户管理 → 管理权限」为所选学校的用户授予或撤销权限。首次授权将学生设为校内管理员，撤销最后一项权限后恢复为学生。权限变更从目标账号的下一次 API 请求起生效。

## 代码格式化

在仓库根目录执行 `pnpm install --frozen-lockfile` 或 `pnpm prepare` 安装 Git 提交钩子。每次提交时，Prettier 会格式化暂存区中支持的文件并更新暂存区，保留尚未暂存的编辑。可使用 `pnpm format` 手动格式化项目，或用 `pnpm format:check` 检查格式。

## 验证

```bash
pnpm build
pnpm test:integration
```

集成测试使用开发种子中的管理员账号进行审核，需要运行中的开发 API 和已初始化的开发数据库，覆盖权限、审核、隐私、申请、并发名额、同赛事入队限制、消息和队伍生命周期。

更多说明见[前端 README](client/README.md)、[服务端 README](server/README.md)、[发布与 Cloudflare Pages 部署指南](docs/release-deployment.md)、[总体设计](docs/framework_design.md)与[Demo 设计](docs/demo_framework.md)。
