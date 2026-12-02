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
├── package.json        npm workspaces 与统一命令
└── package-lock.json   工作区依赖锁文件
```

前端采用 React 19、TypeScript、M3E 2.13.8、Tailwind CSS 4、React Router 7、TanStack Query 和 Zustand。服务端采用 NestJS 11、Prisma 6 和 MySQL 8。前后端通过 `/api` 通信，前端开发服务代理 API 与头像请求。

## 本地开发

需要 Node.js 22.12 或更新版本，以及 MySQL 8。可使用 Docker Compose 启动本地数据库。以下命令均在仓库根目录执行。

```bash
npm ci
cp server/.env.example server/.env
npm run db:up
npm run db:init
npm run dev
```

已有 MySQL 时，在 `server/.env` 填写连接地址，随后执行 `npm run db:init` 和 `npm run dev`。

| 服务    | 地址                           |
| ------- | ------------------------------ |
| 前端    | http://localhost:1420          |
| API     | http://127.0.0.1:3000/api      |
| Swagger | http://127.0.0.1:3000/api/docs |

`npm run dev` 同时启动前后端。独立启动及构建可使用以下命令。

```bash
npm run dev:client
npm run dev:server
npm run build
npm run start:server
```

前端端口可通过参数覆盖。

```bash
npm run dev:client -- --port 1422 --host 127.0.0.1
```

## 旧数据库迁移记录

若旧 Demo 已成功执行以下两个旧名称的迁移，备份数据库后运行下面的 SQL，再执行 `npm run db:migrate`。SQL 只更新已完成的迁移名称记录，原迁移文件的内容保持一致。

```sql
UPDATE `_prisma_migrations`
SET `migration_name` = CASE `migration_name`
    WHEN '20261202000000_admission_review' THEN '202612020003_admission_review'
    WHEN '20261202000100_admission_audit_reason' THEN '202612020004_admission_audit_reason'
END
WHERE `migration_name` IN ('20261202000000_admission_review', '20261202000100_admission_audit_reason')
  AND `finished_at` IS NOT NULL AND `rolled_back_at` IS NULL;
```

若首次初始化曾因 `AuditLog` 不存在而中断，可将 `DATABASE_URL` 指向一个新数据库后重新执行 `npm run db:init`。

## 桌面端开发与打包

初始化数据库后，在一个终端运行 `npm run dev:server`。后端已启动时可直接复用。另开终端运行 `npm run dev:desktop`，Tauri 会启动 Vite 并打开桌面窗口。页面支持热更新，Rust 源码保存后会重新编译并重启应用。

桌面开发使用 `127.0.0.1:1430`，通过 Vite 代理访问本机 API。Web 开发服务可同时在 `localhost:1420` 运行。桌面开发的登录状态和缓存保存在 `client/src-tauri/target/debug/dev-app-data/`。

安装 Rust 和目标平台的 Tauri 构建依赖后，在仓库根目录运行 `npm run build:desktop`。安装包输出到 `client/src-tauri/target/release/bundle/`。桌面端默认连接本机 `http://127.0.0.1:3000/api`，也可在打包前通过 `VITE_API_URL` 配置 API 地址。

Windows 可用 `npm run build:desktop -- --bundles nsis` 生成 EXE 安装包。构建 macOS 或 Linux 安装包时，在对应系统上运行桌面构建命令。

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

在仓库根目录执行 `npm ci` 或 `npm run prepare` 安装 Git 提交钩子。每次提交时，Prettier 会格式化暂存区中支持的文件并更新暂存区，保留尚未暂存的编辑。可使用 `npm run format` 手动格式化项目，或用 `npm run format:check` 检查格式。

## 验证

```bash
npm run build
npm run test:integration
```

集成测试依赖运行中的 API 与已初始化的数据库，覆盖权限、审核、隐私、申请、并发名额、同赛事入队限制、消息和队伍生命周期。

更多说明见[前端 README](client/README.md)、[服务端 README](server/README.md)、[总体设计](docs/framework_design.md)与[Demo 设计](docs/demo_framework.md)。
