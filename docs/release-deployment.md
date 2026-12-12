# 竞友汇发布与 Cloudflare Pages 部署指南

本文档记录 `v0.2.0` 及后续版本的 Cloudflare Pages Web 部署、独立后端升级（数据库备份、Prisma 迁移、CORS）以及 Android / Windows 安装包构建与发布流程。

## 1. 版本规范

- 根目录 `package.json`、`client/package.json`、`server/package.json`、`client/src-tauri/tauri.conf.json`、`client/src-tauri/Cargo.toml` 及 `server/src/main.ts` Swagger 版本保持同步。
- Android `versionCode` 在 `client/src-tauri/tauri.conf.json` 的 `bundle.android.versionCode` 中维护（`0.2.0` 对应 `2000`，每次发布严格递增）。

## 2. Cloudflare Pages 配置

- **项目名**：`jingyouhui`（默认域名 `https://jingyouhui.pages.dev`）
- **生产分支**：`main`
- **构建根目录**：仓库根目录 `/`
- **构建命令**：`pnpm build:client`
- **输出目录**：`client/dist`
- **运行时固定**：仓库根目录提供 `.node-version`（`22.12.0`），`package.json` 固定 `"packageManager": "pnpm@12.6.0"`；在 Pages 构建环境变量中同步设置：
  - `NODE_VERSION=22.12.0`
  - `PNPM_VERSION=12.6.0`
  - `VITE_API_URL=https://<正式后端域名>/api`（生产与预览环境分别按实际后端地址配置）
- **SPA 路由回退**：`client/dist` 不生成根级 `404.html`，Cloudflare Pages 会自动将 `/events/:id`、`/teams/:id`、`/exchanges/:id` 等详情深链回退到 `/index.html`（HTTP 200），无需添加会导致循环警告的 `/* /index.html 200` 重定向规则。

## 3. 后端升级、备份与 CORS

Cloudflare Pages 仅托管 Web 静态资源，NestJS、Prisma 与 MySQL 8 继续运行在独立后端环境（参见 `compose.backend.yaml`）。

### 3.1 升级前备份

1. 备份 MySQL 数据库（以单镜像容器为例）：

```bash
docker compose -f compose.backend.yaml exec -T backend \
  sh -c 'MYSQL_PWD="$(cat /var/lib/mysql/credentials/mysql-app)" mysqldump -h 127.0.0.1 -u ccc --single-transaction ahnu_ccc' \
  > "backup-ahnu_ccc-$(date +%Y%m%d-%H%M%S).sql"
```

2. 备份全部媒体上传卷（`uploads`、`portfolio-media`、`exchange-media`）：

```bash
docker compose -f compose.backend.yaml exec -T backend \
  tar -czf - -C /app/server uploads portfolio-uploads private-exchange-media \
  > "backup-uploads-$(date +%Y%m%d-%H%M%S).tar.gz"
```

### 3.2 应用 Prisma 迁移与 CORS 配置

- 容器启动时会自动执行 `prisma migrate deploy`；独立部署时依次执行：

```bash
pnpm --filter ./server run db:generate
pnpm --filter ./server run db:migrate
pnpm build:server
```

- 服务端 `CORS_ORIGINS` 支持逗号分隔的精确来源以及单级 HTTPS/HTTP 子域通配符（例如 `https://*.jingyouhui.pages.dev`）。正式部署建议配置为：

```env
CORS_ORIGINS=https://jingyouhui.pages.dev,https://*.jingyouhui.pages.dev,http://tauri.localhost,https://tauri.localhost,tauri://localhost
```

- 反向代理需同时将 `https://<正式后端域名>/api/` 与 `https://<正式后端域名>/uploads/` 转发到后端服务，并透传 `Authorization` 与 `X-School-Id` 请求头。

## 4. 原生客户端构建与发布

### 4.1 构建命令

构建前确保正式 API 地址已注入 `VITE_API_URL=https://<正式后端域名>/api`（可通过环境变量或本地 `client/.env.production.local`）。

- **Android ARM64 APK**：

```bash
pnpm build:android --target aarch64
```

正式签名通过环境变量或 GitHub Actions Secrets 提供（切勿提交到仓库）：

- `ANDROID_KEYSTORE_PATH`（CI 中使用 `ANDROID_KEYSTORE_BASE64` 解码生成）
- `ANDROID_KEYSTORE_PASSWORD`
- `ANDROID_KEY_ALIAS`
- `ANDROID_KEY_PASSWORD`

- **Windows x64 NSIS EXE**：

```bash
pnpm build:desktop --bundles nsis
```

### 4.2 CI 构建与 GitHub Release

仓库 `.github/workflows/release-build.yml` 支持通过 `workflow_dispatch` 或推送 `v*` 标签从指定提交构建 Android ARM64 APK 和 Windows x64 NSIS EXE，并自动生成 SHA-256 校验值。源码分支仅保存源码、配置与文档，安装包附件统一上传至对应版本的 GitHub Release。
