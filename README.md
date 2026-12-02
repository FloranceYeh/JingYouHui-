# 校园比赛角 · AHNU CCC

面向安徽师范大学学生的竞赛信息与组队社区。当前 Demo 已实现入站申请审核、赛事库、赛事审核、招募广场、组队申请、队长审核、个人资料、头像和站内消息。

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
├── compose.yaml        本地 MySQL
├── package.json        pnpm workspace 与统一命令
└── pnpm-lock.yaml   工作区依赖锁文件
```

前端采用 React 19、TypeScript、M3E 2.13.8、Tailwind CSS 4、React Router 7、TanStack Query 和 Zustand。服务端采用 NestJS 11、Prisma 6 和 MySQL 8。前后端通过 `/api` 通信，前端开发服务代理 API 与头像请求。

## 本地开发

需要 Node.js 22.12 或更新版本、pnpm 12.6.0 和 MySQL 8。可使用 Docker Compose 启动本地数据库。以下命令均在仓库根目录执行。

```bash
pnpm install --frozen-lockfile
cp server/.env.example server/.env
pnpm run db:up
pnpm run db:init
pnpm run dev
```

已有 MySQL 时，在 `server/.env` 填写连接地址，随后执行 `pnpm run db:init` 和 `pnpm run dev`。

| 服务    | 地址                           |
| ------- | ------------------------------ |
| 前端    | http://localhost:1420          |
| API     | http://127.0.0.1:3000/api      |
| Swagger | http://127.0.0.1:3000/api/docs |

`pnpm run dev` 同时启动前后端。独立启动及构建可使用以下命令。

```bash
pnpm run dev:client
pnpm run dev:server
pnpm run build
pnpm run start:server
```

前端端口可通过参数覆盖。

```bash
pnpm run dev:client --port 1422 --host 127.0.0.1
```

## 旧数据库迁移记录

若旧 Demo 已成功执行以下两个旧名称的迁移，备份数据库后运行下面的 SQL，再执行 `pnpm run db:migrate`。SQL 只更新已完成的迁移名称记录，原迁移文件的内容保持一致。

```sql
UPDATE `_prisma_migrations`
SET `migration_name` = CASE `migration_name`
    WHEN '20261202000000_admission_review' THEN '202612020003_admission_review'
    WHEN '20261202000100_admission_audit_reason' THEN '202612020004_admission_audit_reason'
END
WHERE `migration_name` IN ('20261202000000_admission_review', '20261202000100_admission_audit_reason')
  AND `finished_at` IS NOT NULL AND `rolled_back_at` IS NULL;
```

若首次初始化曾因 `AuditLog` 不存在而中断，可将 `DATABASE_URL` 指向一个新数据库后重新执行 `pnpm run db:init`。

## 桌面端开发与打包

初始化数据库后，在一个终端运行 `pnpm run dev:server`。后端已启动时可直接复用。另开终端运行 `pnpm run dev:desktop`，Tauri 会启动 Vite 并打开桌面窗口。页面支持热更新，Rust 源码保存后会重新编译并重启应用。

桌面开发使用 `127.0.0.1:1430`，通过 Vite 代理访问本机 API。Web 开发服务可同时在 `localhost:1420` 运行。桌面开发的登录状态和缓存保存在 `client/src-tauri/target/debug/dev-app-data/`。

安装 Rust 和目标平台的 Tauri 构建依赖后，在仓库根目录运行 `pnpm run build:desktop`。安装包输出到 `client/src-tauri/target/release/bundle/`。桌面端默认连接本机 `http://127.0.0.1:3000/api`，也可在打包前通过 `VITE_API_URL` 配置 API 地址。

Windows 可用 `pnpm run build:desktop --bundles nsis` 生成 EXE 安装包。构建 macOS 或 Linux 安装包时，在对应系统上运行桌面构建命令。

## 移动端开发与打包

移动端调试复用本机 API。先运行 `pnpm run dev:server`，然后启动对应平台的开发命令。移动端 Vite 使用端口 `1431`，并代理 `/api` 和 `/uploads`。开发时使用代理即可，若已设置 `VITE_API_URL`，请确保设备能访问该地址。

### Android

安装 Android Studio、JDK 17 或更新版本、Android SDK 36、Build Tools 36 和 NDK。设置 `JAVA_HOME`、`ANDROID_HOME` 和 `NDK_HOME`，将 SDK 的 `platform-tools` 加入 `PATH`。按设备架构安装 Rust 目标，ARM64 真机用 `aarch64-linux-android`，x64 模拟器用 `x86_64-linux-android`。

```sh
rustup target add aarch64-linux-android x86_64-linux-android
adb devices
pnpm run dev:android --host 127.0.0.1
```

USB 调试时 Tauri 通过 ADB 转发 `1431` 端口。若设备无法打开页面，可检查 `adb reverse --list`，或运行 `adb reverse tcp:1431 tcp:1431`。走局域网时，给 `--host` 传电脑的局域网 IP，并确保设备可以访问该 IP 的 `1431` 端口。

```sh
pnpm run build:android --debug --target aarch64
pnpm run build:android --target aarch64
```

命令会在 `client/src-tauri/gen/android/app/build/outputs/` 生成 APK 和 AAB。省略 `--target` 时构建全部 Android 架构，需要预先安装对应 Rust 目标。Release 发布包使用 `ANDROID_KEYSTORE_PATH`、`ANDROID_KEYSTORE_PASSWORD`、`ANDROID_KEY_ALIAS` 和 `ANDROID_KEY_PASSWORD` 配置签名，密钥和密码保存在仓库外。

### iOS

在 macOS 安装 Xcode 和 Rust。首次使用时运行 `pnpm run init:ios` 生成 Xcode 工程，真机调试或导出 IPA 时需配置 Apple 开发团队与证书。

```sh
rustup target add aarch64-apple-ios aarch64-apple-ios-sim
pnpm run init:ios
pnpm run dev:ios
pnpm run build:ios
```

Intel Mac 调试模拟器使用 `x86_64-apple-ios`。真机调试时，可用 `pnpm run dev:ios --host <电脑局域网IP>`，并在设备上允许局域网访问。

移动端正式包构建前，请在 `client/.env.production.local` 设置设备可访问的 HTTPS API，例如 `VITE_API_URL=https://api.example.com/api`。API 服务的 `CORS_ORIGINS` 需包含对应 WebView 来源，Android 默认是 `http://tauri.localhost`，iOS 默认是 `tauri://localhost`。

## 演示账号

运行种子脚本后，以下账号的密码均为 `Demo@12345`。

| 身份         | 学号     |
| ------------ | -------- |
| 学生         | 20250001 |
| 队长         | 20250002 |
| 设计方向队长 | 20250003 |
| 管理员       | 20259999 |

学生从招募广场提交申请，队长在“我的队伍 → 管理队伍”处理申请。新用户在“申请入站”填写资料，管理员在“管理后台 → 入站申请审核”通过后才能登录。申请被驳回时，登录页显示意见，可用原学号和密码重新提交。管理员也在后台审核赛事与招募。

## 代码格式化

在仓库根目录执行 `pnpm install --frozen-lockfile` 或 `pnpm run prepare` 安装 Git 提交钩子。每次提交时，Prettier 会格式化暂存区中支持的文件并更新暂存区，保留尚未暂存的编辑。可使用 `pnpm run format` 手动格式化项目，或用 `pnpm run format:check` 检查格式。

## 验证

```bash
pnpm run build
pnpm run test:integration
```

集成测试依赖运行中的 API 与已初始化的数据库，覆盖权限、审核、隐私、申请、并发名额、同赛事入队限制、消息和队伍生命周期。

更多说明见[前端 README](client/README.md)、[服务端 README](server/README.md)、[总体设计](docs/framework_design.md)与[Demo 设计](docs/demo_framework.md)。
