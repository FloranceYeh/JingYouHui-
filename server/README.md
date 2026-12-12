# 竞友汇 Demo 服务端

NestJS、Prisma 6、MySQL 8。需要 Node.js 22.12 或更新版本。工作区依赖通过根目录的 `pnpm install --frozen-lockfile` 安装，统一开发命令见[项目说明](../README.md)。

## 启动

使用仓库自带的 MySQL 时，先启动 Docker（Windows 上打开 Docker Desktop），等 Docker 引擎就绪后，在本目录运行以下首次配置命令。如果使用已有的 MySQL 8，复制 `.env` 后将 `DATABASE_URL` 指向该数据库，跳过 `docker compose` 这一步。

```sh
cp .env.example .env
docker compose -f ../compose.yaml up -d --wait
pnpm db:generate
pnpm db:migrate
pnpm db:seed
pnpm dev
```

部署包含 API 和 MySQL 的单镜像，以及按需导入公开演示账号的步骤，见[单镜像部署后端](../README.md#单镜像部署后端)。

之后重启服务时，使用 Docker 的开发者先确认 Docker 正在运行，再执行 `docker compose -f ../compose.yaml up -d --wait`。数据库就绪后，执行 `pnpm dev`。

服务地址为 `http://127.0.0.1:3000/api`，Swagger 位于 `http://127.0.0.1:3000/api/docs`。默认仅监听本机。

完整路由清单、管理员权限及海报上传参数见 [Demo 接口文档](../docs/demo_framework.md#核心接口清单demo)。

## 演示账号

三个演示学校各有下表中的四个账号。登录时先选学校，同一学号在不同学校对应不同用户。`pnpm db:seed` 新建演示管理员时授予全部七项校级权限，Docker 的 `ccc-start seed-demo` 新建演示管理员时权限为空。已有账号的授权保持原值。

`GET /api/schools` 返回学校目录。注册和登录的 JSON 请求体均需包含数值型 `schoolId`。游客浏览公开赛事、招募及用户资料时在请求头传入 `X-School-Id`；登录后的资源请求默认使用账号所属学校。超级管理员可通过同一请求头按次指定其他学校。学号在同一学校内唯一。

| 身份         | 学号     | 密码       |
| ------------ | -------- | ---------- |
| 学生         | 20250001 | Demo@12345 |
| 队长         | 20250002 | Demo@12345 |
| 设计方向队长 | 20250003 | Demo@12345 |
| 管理员       | 20259999 | Demo@12345 |

初次运行时，安徽师范大学、安徽大学和合肥工业大学分别创建 6、4、4 场赛事，每场都有一支公开招募的队伍。种子脚本可重复运行，保留已存在的演示账号与赛事。示例赛事和招募用于演示，日期根据首次初始化时间生成。

## 构建与验证

```sh
pnpm build
pnpm start
```

另开终端运行集成测试。测试需要运行中的开发 API 和经 `pnpm db:seed` 初始化的开发数据库，使用演示管理员审核测试申请。保持 `DATABASE_URL` 和测试 API 指向同一开发环境，测试数据会在结束后清理。

```sh
pnpm test:integration
```

测试覆盖入站字段校验、待审登录拦截、驳回重提、并发审核及权限、隐私、审核、筛选、重复申请、最后一个名额竞争、同赛事跨队入队竞争、消息归属、截止处理、解散及会话注销。

## 入站申请

`POST /api/auth/register` 接收入站申请，返回申请 ID 和待审核状态。申请资料独立保存在 `AdmissionApplication`，审核通过时在同一事务中创建学生账号、更新申请状态并写入 `AuditLog`。

申请字段包括学号、密码、姓名、学院、年级（四位入学年份）、专业、`skillTags`（至少一项，最多20项，每项最多40字）、`competitionExperience` 和 `teamworkAnswer`（各最多5000字）。核心问答为“你希望在本平台寻找什么样的竞赛队友，以及你可以为团队提供什么？”。

管理员通过 `GET /api/admin/admissions?status=PENDING&page=1&pageSize=12` 查看申请，使用 `PATCH /api/admin/admissions/:id/audit` 提交 `APPROVE` 或 `REJECT`，驳回意见 `reason` 必填且最多500字。审核在事务中锁定申请行，重复审核返回409。

登录接口验证原密码后返回待审核或驳回状态。被驳回的申请可用原学号和密码提交完整资料重新审核。入站经历和核心问答仅供管理员审核，接口响应不含密码哈希。

## 数据与文案

- `prisma/schema.prisma` 与版本化 SQL migration 定义数据结构。
- 密码使用 Argon2id。随机会话令牌仅以 SHA-256 摘要存储于数据库，七天过期，注销即撤销。
- 组队写操作在 `READ COMMITTED` 事务中锁定赛事行，原子提交成员、申请、队伍状态与通知。
- `src/i18n/zh-CN.json` 保存错误、校验、通知和 API 文案。`seed.zh-CN.json` 保存演示内容。
- 错误返回稳定的 `code` 和可读的 `message`。通知保存模板键及插值参数，并保留创建时的文案。
- 头像和赛事海报接受 PNG、JPEG 或 WebP，大小上限分别为 2 MiB 和 5 MiB。服务端通过 `file-type` 检查文件签名，使用 `sharp` 解码首帧、校正方向并重新编码为 WebP。`uploads/` 保存处理后的图片。
- 定时任务每分钟处理报名截止队伍。查询与写入同时检查截止时间。

## 收件箱与系统通知

服务端在入站、赛事和招募提交时向有对应权限的管理员写入待审消息。队伍申请、审核结果、成员变动和赛事关注沿用同一收件箱。客户端轮询未读消息，Tauri 负责把新消息送到操作系统的通知中心。[消息接口与收件人规则](../docs/demo_framework.md#消息与系统通知)

升级已有数据库时运行 `pnpm db:migrate` 应用待执行的迁移，再运行 `pnpm db:generate` 更新 Prisma 客户端。迁移 `202612030008_message_deletion` 为消息添加 `isDeleted`，已有消息默认保留在收件箱。
