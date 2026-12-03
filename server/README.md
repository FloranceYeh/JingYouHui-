# 校园比赛角 Demo 服务端

NestJS、Prisma 6、MySQL 8。需要 Node.js 22.12 或更新版本。工作区依赖通过根目录的 `pnpm install --frozen-lockfile` 安装，统一开发命令见[项目说明](../README.md)。

## 启动

使用仓库自带的 MySQL 时，先启动 Docker（Windows 上打开 Docker Desktop），等 Docker 引擎就绪后，在本目录运行以下首次配置命令。如果使用已有的 MySQL 8，复制 `.env` 后将 `DATABASE_URL` 指向该数据库，跳过 `docker compose` 这一步。

```powershell
Copy-Item .env.example .env
docker compose -f ../compose.yaml up -d --wait
pnpm run db:generate
pnpm run db:migrate
pnpm run db:seed
pnpm run dev
```

之后重启服务时，使用 Docker 的开发者先确认 Docker 正在运行，再执行 `docker compose -f ../compose.yaml up -d --wait`。数据库就绪后，执行 `pnpm run dev`。

服务地址为 `http://127.0.0.1:3000/api`，Swagger 位于 `http://127.0.0.1:3000/api/docs`。默认仅监听本机。

完整路由清单、管理员权限及海报上传参数见 [Demo 接口文档](../docs/demo_framework.md#核心接口清单demo)。

## 演示账号

原有学生和队长账号属于安徽师范大学。三个演示学校各有独立的管理员账号，均使用下表中的管理员学号和演示密码。

`GET /api/schools` 返回学校目录。注册和登录的 JSON 请求体均需包含数值型 `schoolId`。游客浏览公开赛事、招募及用户资料时在请求头传入 `X-School-Id`；登录后的资源请求默认使用账号所属学校。超级管理员可通过同一请求头按次指定其他学校。学号在同一学校内唯一。

| 身份         | 学号     | 密码       |
| ------------ | -------- | ---------- |
| 学生         | 20250001 | Demo@12345 |
| 队长         | 20250002 | Demo@12345 |
| 设计方向队长 | 20250003 | Demo@12345 |
| 管理员       | 20259999 | Demo@12345 |

种子脚本可重复运行，保留已存在的账号与赛事。示例赛事和招募用于演示，日期根据首次初始化时间生成。

## 构建与验证

```powershell
pnpm run build
pnpm start
```

另开终端运行集成测试。测试使用正在运行的服务和已初始化的数据库，创建独立数据并在结束后清理。

```powershell
pnpm run test:integration
```

测试覆盖入站字段校验、待审登录拦截、驳回重提、并发审核及权限、隐私、审核、筛选、重复申请、最后一个名额竞争、同赛事跨队入队竞争、消息归属、截止处理、解散及会话注销。

## 入站申请

`POST /api/auth/register` 接收入站申请，返回申请 ID 和待审核状态。申请资料独立保存在 `AdmissionApplication`，审核通过时在同一事务中创建学生账号、更新申请状态并写入 `AuditLog`。

申请字段包括学号、密码、姓名、学院、年级（四位入学年份）、专业、`skillTags`（至少一项，最多20项，每项最多40字）、`competitionExperience` 和 `teamworkAnswer`（各最多5000字）。核心问答为“你希望在本平台寻找什么样的竞赛队友，以及你可以为团队提供什么？”。

管理员通过 `GET /api/admin/admissions?status=PENDING&page=1&pageSize=12` 查看申请，使用 `PATCH /api/admin/admissions/:id/audit` 提交 `APPROVE` 或 `REJECT`，驳回意见 `reason` 必填且最多500字。审核在事务中锁定申请行，重复审核返回409。

登录接口验证原密码后返回待审核或驳回状态。被驳回的申请可用原学号和密码提交完整资料重新审核。入站经历和核心问答仅供管理员审核，密码哈希通过所有响应排除。

## 数据与文案

- `prisma/schema.prisma` 与版本化 SQL migration 定义数据结构。
- 密码使用 Argon2id。随机会话令牌仅以 SHA-256 摘要存储于数据库，七天过期，注销即撤销。
- 组队写操作在 `READ COMMITTED` 事务中锁定赛事行，原子提交成员、申请、队伍状态与通知。
- `src/i18n/zh-CN.json` 保存错误、校验、通知和 API 文案。`seed.zh-CN.json` 保存演示内容。
- 错误返回稳定的 `code` 和可读的 `message`。通知保存模板键及插值参数，并保留创建时的文案。
- 头像存入本地 `uploads/`，限制为 2 MB 的 PNG、JPEG 或 WebP，服务端检查文件签名。
- 定时任务每分钟处理报名截止队伍。查询与写入同时检查截止时间。
