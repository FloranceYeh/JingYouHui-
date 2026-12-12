# 竞友汇 Demo（仅第一阶段）

游客先选择学校再浏览公开数据。注册和登录使用学校与学号。学生与校内管理员使用本校数据，超级管理员通过请求头 `X-School-Id` 选择要管理的学校。学校目录由 `GET /api/schools` 提供。

> 目标：用**最小可用产品（MVP）**跑通「赛事库 + 组队招募 + 申请审核」核心链路。
> Demo 保留[总体设计](./framework_design.md)中的第一阶段核心页面和业务规则，采用本地账号密码登录与消息轮询。

前端位于 `client/`，采用 React 19、M3E 2.13.10、Tailwind CSS 4 和 React Router 7。服务端位于 `server/`，采用 NestJS 11、Prisma 6 和 MySQL 8。根目录使用 pnpm workspace 统一安装、启动和构建，Git 仓库位于根目录。启动命令与演示账号见[项目说明](../README.md)、[前端说明](../client/README.md)和[服务端说明](../server/README.md)。

前后端文案均放在各自 `src/i18n/zh-CN.json`，演示数据放在 `server/src/i18n/seed.zh-CN.json`。动态句子使用翻译键及参数插值。接口错误携带稳定的 `code`，通知保存模板键、参数与创建时文案。目前提供简体中文资源。

Demo 使用七天有效的随机 Bearer 会话，数据库仅保存令牌的 SHA-256 摘要。注销时立即删除会话。

---

## 一、Demo范围裁剪

| 模块     | 保留                                                                 | 砍掉                         |
| -------- | -------------------------------------------------------------------- | ---------------------------- |
| 认证     | 账号密码登录（模拟校园认证）                                         | 第三方登录、CAS对接          |
| 用户     | 入站申请审核、登录、个人信息、技能标签、学生与管理员角色、停用与恢复 | —                            |
| 赛事     | 提交赛事、审核、列表、详情、检索、编辑资料                           | 通用附件上传                 |
| 队伍     | 创建队伍、提交招募审核、申请、审核、退出、解散                       | 队伍公告、邀请入队、队长转让 |
| 消息     | 站内收件箱（轮询）、已读与删除、Tauri 系统通知                       | WebSocket 实时推送           |
| 管理后台 | 本校用户和队伍管理、入站申请审核、赛事审核、招募审核与下架           | 举报管理、标签管理、数据统计 |
| 通用     | 头像与赛事海报上传                                                   | 证书/作品截图上传            |
| 后续阶段 | —                                                                    | 成果榜、分享交流             |

普通学生可以创建队伍，创建者自动成为该队队长。学生可以申请其他队伍，名额与赛事资格按申请目标校验。后端用 `Team.leaderId` 校验队长操作，队长可以处理本队的入队申请。管理员负责入站申请、赛事和招募审核及下架。入站申请通过后，服务端创建 `STUDENT` 账号，超级管理员使用独立账号，在顶栏切换学校后可管理该校全部管理资源，也可代处理入队申请。在用户管理页按入站审核、赛事审核、赛事编辑与海报、招募审核、队伍管理、资料编辑和账号停用恢复七项授权。校内管理员仅能操作获授权的本校资源。

---

## 二、Demo版路由

```txt
/                       主页
/schools                访客选择学校
/404                    404

/account                我的首页（头像、昵称、学号与栏目入口）
/account/login          登录
/account/register       竞友汇入站申请
/account/profile        个人信息
/account/settings       账号设置
/account/applications   我的申请
/account/my-teams       我的队伍
/account/following      我的关注（当前学校）
/account/about          应用信息与版本

/users/:userId          用户详情

/events                 赛事列表
/events/submit          提交赛事
/events/:id             赛事详情
/events/:id/teams       某赛事下招募

/teams                  招募广场
/teams/create           创建队伍并提交招募审核
/teams/:id              队伍详情
/teams/:id/apply        入队申请
/teams/:id/manage       队伍管理（队长）

/messages               消息中心

/admin                  待审数量和管理栏目入口
/admin/dashboard        重定向到 /admin
/admin/admissions       入站申请审核
/admin/competitions     赛事管理
/admin/competitions/:id/edit 编辑赛事资料
/admin/teams             本校队伍管理
/admin/users             本校用户管理
/admin/recruits         招募管理
```

### 前端页面与子路由目录

页面按上述路由模块组织，每个页面的实现放在对应目录的 `index.tsx` 中。模块的 `routes.tsx` 声明子路由、登录校验和默认跳转，根 `src/routes.tsx` 汇总模块。应用布局位于 `layouts/`，主布局承载顶栏、侧栏、消息轮询和内容加载反馈。

```text
client/src/
├── App.tsx                       # 主题和 BrowserRouter
├── routes.tsx                    # 根路由和模块组合
├── layouts/
│   ├── MainLayout.tsx
│   ├── AdminLayout.tsx
│   └── PageOutlet.tsx             # 按路径切换子页并播放入场动画
├── components/
│   ├── SectionNavigation.tsx      # 个人中心和后台共用的栏目导航
│   ├── CreateMenu.tsx             # 提交赛事与创建队伍的 FAB 菜单
│   └── guards/AuthGuard.tsx       # 登录和管理员权限校验
└── pages/
    ├── home/index.tsx
    ├── schools/index.tsx
    ├── account/
    │   ├── index.tsx
    │   ├── routes.tsx
    │   ├── login/index.tsx
    │   ├── register/index.tsx
    │   ├── profile/index.tsx
    │   ├── settings/index.tsx
    │   ├── applications/index.tsx
    │   ├── following/index.tsx
    │   ├── about/index.tsx
    │   └── my-teams/index.tsx
    ├── users/
    │   ├── routes.tsx
    │   └── detail/index.tsx
    ├── events/
    │   ├── routes.tsx
    │   ├── list/index.tsx
    │   ├── submit/index.tsx
    │   ├── detail/index.tsx
    │   └── teams/index.tsx
    ├── teams/
    │   ├── routes.tsx
    │   ├── square/index.tsx
    │   ├── create/index.tsx
    │   ├── detail/index.tsx
    │   ├── apply/index.tsx
    │   ├── manage/index.tsx
    │   └── components/TeamFields.tsx
    ├── messages/
    │   ├── routes.tsx
    │   └── index.tsx
    ├── admin/
    │   ├── index.tsx
    │   ├── sections.ts
    │   ├── routes.tsx
    │   ├── admissions/index.tsx
    │   ├── competitions/index.tsx
    │   ├── competitions/edit/index.tsx
    │   ├── teams/index.tsx
    │   ├── users/index.tsx
    │   ├── recruits/index.tsx
    │   └── components/ContentReview.tsx
    └── 404.tsx
```

赛事下的招募页面复用招募列表，创建和管理队伍复用 `TeamFields`，后台赛事和招募审核复用 `ContentReview`。

### 栏目切换与返回

- 「我的」首页显示头像、昵称和学号，下方的分段动作列表通往个人资料、我的队伍、我的关注、我的申请、账号设置和应用信息。管理首页在列表上方显示待审数量，点击数量可进入对应的待审列表。
- 赛事、队伍、用户详情的顶栏分别显示「赛事信息」「队伍信息」「用户信息」。名称显示在详情卡片中。
- 子页顶栏最左侧的返回按钮优先回到上一条站内历史。直接打开子页时，按路由回到相应上级。已登录用户在五个主入口间切换会替换当前历史记录。
- 超级管理员可在顶栏学校菜单查看当前学校。关注赛事、保存资料等写请求进行时仍可打开菜单，其他学校选项在请求完成后恢复可选。从赛事编辑页切校，会返回目标学校的赛事管理列表。

---

## 三、Demo版数据库（Prisma，精简表）

字段与约束见 [Prisma Schema](../server/prisma/schema.prisma)。示例采用 Prisma 6 和 MySQL 8。技能与专业列表使用 JSON 字段，接口将其校验为去重的字符串数组，并按完整标签值筛选。

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "mysql"
  url      = env("DATABASE_URL")
}

model School {
  id Int @id @default(autoincrement())
  name String @unique
  users User[]
  admissions AdmissionApplication[]
  competitions Competition[]
}

model User {
  schoolId Int
  school School @relation(fields: [schoolId], references: [id])
  id        Int      @id @default(autoincrement())
  studentId String
  passwordHash String // 注册时生成 Argon2id 哈希
  name      String
  college   String
  major     String
  grade     String
  avatar    String?
  skillTags Json?    // 技能标签数组
  achievements String? @db.Text
  experience   String? @db.Text
  permissions  Json?
  disabled     Boolean @default(false)
  sharedDemo   Boolean @default(false)
  role      Role     @default(STUDENT)
  createdAt DateTime @default(now())

  submittedCompetitions Competition[]
  competitionFollows CompetitionFollow[]
  ledTeams     Team[]
  applications Application[]
  teamMembers  TeamMember[]
  messages     Message[]
  auditActions AuditLog[]
  sessions Session[]
  @@unique([schoolId, studentId])
}

model Session {
  tokenHash String @id @db.VarChar(64)
  userId Int
  user User @relation(fields: [userId], references: [id], onDelete: Cascade)
  expiresAt DateTime
  createdAt DateTime @default(now())

  @@index([expiresAt])
}

enum Role {
  STUDENT
  ADMIN
  SUPER_ADMIN
}

model AdmissionApplication {
  schoolId Int
  school School @relation(fields: [schoolId], references: [id])
  id                    Int             @id @default(autoincrement())
  studentId             String
  passwordHash          String
  name                  String
  college               String
  grade                 String
  major                 String
  skillTags             Json
  competitionExperience String          @db.Text
  teamworkAnswer        String          @db.Text
  status                AdmissionStatus @default(PENDING)
  rejectReason          String?         @db.Text
  reviewedAt            DateTime?
  createdAt             DateTime        @default(now())
  updatedAt             DateTime        @updatedAt

  @@index([status, createdAt])
  @@unique([schoolId, studentId])
}

enum AdmissionStatus {
  PENDING
  APPROVED
  REJECTED
}

model Competition {
  schoolId Int
  school School @relation(fields: [schoolId], references: [id])
  id           Int      @id @default(autoincrement())
  name         String
  organizer    String
  level        Level
  type         String   // PROGRAMMING / INNOVATION / ACADEMIC / DESIGN
  signEnd      DateTime // 报名截止
  contestStart DateTime
  description  String   @db.Text
  poster       String?
  status       AuditStatus @default(PENDING)
  rejectReason String?
  submitterId  Int
  submitter    User     @relation(fields: [submitterId], references: [id])
  createdAt    DateTime @default(now())

  teams Team[]
  follows CompetitionFollow[]
  @@index([schoolId, status, createdAt])
}

model CompetitionFollow {
  competitionId Int
  competition Competition @relation(fields: [competitionId], references: [id], onDelete: Cascade)
  userId Int
  user User @relation(fields: [userId], references: [id], onDelete: Cascade)
  deadlineNotified Boolean @default(false)

  @@id([competitionId, userId])
  @@index([userId])
}

enum Level {
  SCHOOL
  PROVINCE
  NATIONAL
}

enum AuditStatus {
  PENDING
  APPROVED
  REJECTED
  OFFLINE
}

model Team {
  id           Int      @id @default(autoincrement())
  competitionId Int
  competition  Competition @relation(fields: [competitionId], references: [id])
  name         String
  leaderId     Int
  leader       User     @relation(fields: [leaderId], references: [id])
  description  String?  @db.Text
  needMajor    Json?    // 专业要求数组
  needSkills   Json?    // 技能要求数组
  requireText  String?  @db.Text
  maxMember    Int      @default(5)
  recruitmentVersion Int @default(0)
  status       TeamStatus @default(OPEN)
  createdAt    DateTime @default(now())

  members      TeamMember[]
  recruit      Recruit?
  applications Application[]
}

enum TeamStatus {
  OPEN
  FULL
  CLOSED
  DISSOLVED
  EXPIRED
}

model Recruit {
  id           Int @id @default(autoincrement())
  teamId       Int @unique
  team         Team @relation(fields: [teamId], references: [id])
  reviewStatus RecruitReviewStatus @default(PENDING)
  rejectReason String?
  reviewedAt   DateTime?
}

enum RecruitReviewStatus {
  PENDING
  APPROVED
  REJECTED
}

model TeamMember {
  id     Int @id @default(autoincrement())
  teamId Int
  team   Team @relation(fields: [teamId], references: [id])
  userId Int
  user   User @relation(fields: [userId], references: [id])
  joinedAt DateTime @default(now())

  @@unique([teamId, userId])
  @@index([userId])
}

model Application {
  id       Int @id @default(autoincrement())
  teamId   Int
  team     Team @relation(fields: [teamId], references: [id])
  userId   Int
  user     User @relation(fields: [userId], references: [id])
  intro    String   @db.Text
  advantage String? @db.Text
  contact  String?
  status   AppStatus @default(PENDING)
  rejectReason String?
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  @@unique([teamId, userId]) // 每人每队一条记录，重新申请时更新原记录
}

enum AppStatus {
  PENDING
  ACCEPTED
  REJECTED
}

model Message {
  id      Int @id @default(autoincrement())
  userId  Int
  user    User @relation(fields: [userId], references: [id])
  type    MsgType
  title   String
  content String @db.Text
  relatedId Int?
  templateKey String?
  followEventKey String? @db.VarChar(80)
  schoolId Int? @map("followSchoolId")
  templateParams Json?
  targetType String?
  isRead  Boolean @default(false)
  isDeleted Boolean @default(false)
  createdAt DateTime @default(now())

  @@index([userId, isRead])
  @@unique([userId, followEventKey])
}

enum MsgType {
  APPLY
  AUDIT_RESULT
  TEAM_UPDATE
  SYSTEM
  COMPETITION_FOLLOW
}

model AuditLog {
  id         Int @id @default(autoincrement())
  targetType AuditTarget
  targetId   Int
  actorId    Int
  actor      User @relation(fields: [actorId], references: [id])
  decision   AuditDecision
  reason     String? @db.Text
  createdAt  DateTime @default(now())

  @@index([targetType, targetId])
}

enum AuditTarget {
  ADMISSION
  COMPETITION
  RECRUIT
}

enum AuditDecision {
  APPROVE
  REJECT
  OFFLINE
}
```

### 入站申请

表单标题为“竞友汇入站申请”，保留学号、姓名和密码，收集学院、年级（入学年份）、专业、擅长技能（多选与补充）、过往竞赛经历（也可填写正在准备的赛事）和核心审核问答“你希望在本平台寻找什么样的竞赛队友，以及你可以为团队提供什么？”。技能至少一项，最多20项，每项40字。经历和问答各最多5000字。

申请独立保存在 `AdmissionApplication`，提交后状态为 `PENDING`，返回申请回执。管理员只能处理待审核申请，通过时在同一事务创建学生账号并更新为 `APPROVED`，驳回时设为 `REJECTED` 并填写意见，两种决定均记录 `AuditLog`。事务锁定申请行以避免重复建号。

登录时验证密码后提示待审或驳回意见。驳回后可使用原学号和密码重新填写完整资料，更新原申请并清除上次审核结果。审核通过后用提交的密码登录。申请经历和问答仅向管理员提供，所有接口均排除密码哈希。

### 组队、审核与可见性

- 赛事通过审核且当前时间早于 `signEnd` 时才可创建队伍。创建队伍、写入队长成员记录并生成待审核招募在同一事务完成。人数上限包含队长，创建后已达上限的队伍直接设为 `FULL`。
- 招募列表、赛事下的招募列表及公开队伍详情共用公开条件。赛事和招募均为 `APPROVED`，队伍为 `OPEN`，且当前时间早于 `signEnd`。队伍成员可在个人中心查看自己的队伍，管理员可在后台查看待审核内容。修改公开招募字段后，将招募重置为 `PENDING`。
- 同一赛事中，每人同时最多加入一支队伍。创建队伍、提交或处理申请、退出、解散及其他影响名额或招募资格的写操作，均在同一赛事行上串行处理。事务使用 `READ COMMITTED`，先锁定对应 `Competition` 记录（`SELECT … FOR UPDATE`），再查询并校验当前资格和名额。接受申请时一并提交成员记录、申请状态和队伍状态。名额已满或申请已被处理等状态冲突返回 `409`，客户端刷新后可重新操作。
- 仅在招募满足公开条件时提交或接受申请。申请人已有该赛事的队伍时不可申请。队长只能处理自己队伍的待处理申请，拒绝时填写原因。被拒绝或曾获准加入但已退出的学生可在符合条件时更新原记录，清除驳回原因并重新置为 `PENDING`。
- 退出后，若队伍原为 `FULL` 且赛事已通过审核、报名未截止，可恢复为 `OPEN`。队长通过解散操作将队伍设为 `DISSOLVED` 并释放成员资格，队伍和申请记录保留。报名截止时间应早于或等于比赛开始时间，统一按 UTC 存储。定时任务将已截止赛事下的 `OPEN` 和 `FULL` 队伍改为 `EXPIRED`。公开查询、申请和入队操作直接校验截止时间。
- 队伍解散或赛事报名截止时，申请列表为尚未处理的记录返回 `endReason`，界面显示「已解散」或「报名截止」。原申请状态和已审核结果保留。报名截止即时生效，队长无法继续接受或拒绝这些申请。
- 管理员审核赛事和招募时，在同一事务更新状态并写入 `AuditLog`。招募下架时将队伍改为 `CLOSED`。赛事已通过审核且报名未截止时，队长可在队伍管理页通过「保存并提交审核」重新提交被下架的招募，审核通过后按实际人数恢复为 `OPEN` 或 `FULL`。`DISSOLVED` 和 `EXPIRED` 的队伍禁止重新发布招募。
- 公开主页展示基本资料、技能标签，以及用户选填的个人成果自述和履历。申请人可查看自己的申请，队长和超级管理员可通过队伍申请接口查看该队的申请内容和联系方式。申请、审核结果和队伍变动产生的消息与对应业务变更一并提交。消息按收件人查询和标记，客户端通过轮询获取。

---

## 四、后端 Demo 结构（NestJS）

```
server/
├── src/
│   ├── main.ts                # 应用模块、错误处理与 Swagger
│   ├── auth.ts                # 会话、认证与角色校验
│   ├── controllers.ts         # HTTP 接口与图片上传
│   ├── bootstrap-admin.ts     # 首次创建超级管理员
│   ├── seed-demo.ts           # 按学校导入演示账号、赛事与招募
│   ├── admission.service.ts   # 入站申请、重提和审核事务
│   ├── competition-follow.ts  # 赛事关注与通知
│   ├── community.service.ts   # 赛事、队伍、申请、审核与通知事务
│   ├── validation.ts          # Zod 请求与查询校验
│   ├── prisma.service.ts
│   └── i18n/
│       ├── index.ts
│       ├── zh-CN.json
│       └── seed.zh-CN.json
├── prisma/
│   ├── schema.prisma
│   ├── migrations/
│   └── seed.ts
└── test/
    └── integration.ts
```

### 核心接口清单（Demo）

```
# 学校
GET    /api/schools           学校目录，按 ID 升序返回 [{id, name}]

# 认证
POST   /api/auth/register     提交入站申请或驳回后重新申请
POST   /api/auth/login        登录
GET    /api/auth/me           当前用户
POST   /api/auth/logout       撤销当前会话
POST   /api/auth/logout-others 撤销本人其他会话，保留当前设备
POST   /api/auth/password     提交 currentPassword、newPassword、confirmPassword；成功后所有设备需要重新登录

# 用户
GET    /api/users/:id        公开用户主页
PATCH  /api/users/profile    更新个人信息
POST   /api/uploads/avatar   上传头像

# 赛事
GET    /api/competitions      已通过审核的赛事 ?keyword=&level=&type=
POST   /api/competitions     提交赛事
GET    /api/competitions/following  当前账号在所选学校的赛事关注列表
GET    /api/competitions/:id 赛事详情
GET    /api/competitions/:id/teams 该赛事招募
PUT    /api/competitions/:id/follow 关注当前学校已公开的赛事
DELETE /api/competitions/:id/follow 取消关注

# 队伍
GET    /api/teams            招募广场 ?competitionId=&major=&skill=&keyword=&matchField=
POST   /api/teams            创建队伍并提交招募审核
GET    /api/teams/my         当前用户所在的队伍
GET    /api/teams/:id        队伍详情
PATCH  /api/teams/:id        队长编辑后重新审核，具有 TEAMS 权限的管理员编辑时保留审核状态
POST   /api/teams/:id/recruit  提交更新或重新提交招募审核
POST   /api/teams/:id/quit     普通成员退出队伍
POST   /api/teams/:id/dissolve 队长或具有 TEAMS 权限的管理员解散队伍

# 申请
POST   /api/applications              提交或重新提交入队申请
GET    /api/applications/my           我的申请
GET    /api/applications/team/:id     队长或超级管理员查看指定队伍的申请
PATCH  /api/applications/:id          队长或超级管理员接受或拒绝申请

# 消息
GET    /api/messages               分页查询收件箱
GET    /api/messages/notifications 获取用于系统通知的新未读消息
GET    /api/messages/unread-count  查询未读数
PATCH  /api/messages/:id/read      标记单条已读
PATCH  /api/messages/batch         批量标记已读或删除
DELETE /api/messages/:id           删除单条消息

```

头像上传需登录，通过 `multipart/form-data` 的 `file` 字段提交，最大 2 MiB。头像和海报均接受 PNG、JPEG、WebP；服务端检查文件签名，解码首帧并去除原图元数据后保存为 WebP。输入上限为 5000 万像素，头像与海报输出的最长边分别为 512 和 2560 像素。个人中心通过 `/api/auth/me` 获取当前用户资料，响应中排除密码哈希。

个人中心可选填个人成果（`achievements`）和个人履历（`experience`），其中成果标注为本人自述、未经核验；正式成果榜另行核验并取得队伍授权。两项资料在 `PATCH /api/users/profile` 中随基本资料提交。每项最多 5000 字，保留换行，省略字段保留原值，提交空白可清空。已登录本人和选择本校的公开主页访客可读取这两项，未填写时返回 `null`。入站申请的竞赛经历和组队问答仍仅用于审核。

### 学校范围与会话

招募广场在所选学校的公开招募内搜索。提供 `keyword` 后，可用 `matchField` 限定队名（`team`）、队长（`leader`）、成员（`member`）、赛事（`competition`）或赛事所属学校（`school`）。省略类别时查询全部字段，每支队伍只计数一次，结果的 `matchedFields` 标明命中类别。队长也是队伍成员。

种子脚本创建的共享演示账号仅支持退出当前会话。修改密码和退出其他设备对这类账号返回 403。

游客先从 `GET /api/schools` 取得学校 ID，访问公开赛事、招募或用户主页时发送 `X-School-Id: 2`。注册和登录在 JSON 请求体传数值型 `schoolId`。登录成功返回 `{ token, user, expiresAt }`，后续请求使用 `Authorization: Bearer <token>`。

学生和校内管理员的请求默认使用账号所属学校，指定其他学校返回 `403 errors.schoolMismatch`。超级管理员可对每次资源请求发送目标学校的 `X-School-Id`，省略时使用账号所属学校。顶栏切换后沿用原会话，`GET /api/auth/me` 仍返回账号本身的 `schoolId`、`role` 和 `permissions`。游客缺少学校或指定无效学校、超级管理员选择不存在的学校时，返回 `400 errors.schoolRequired`。

### 消息与系统通知

入站申请、赛事提交和招募提交产生待审消息，收件人为启用的超级管理员及具有对应权限的本校管理员。队长收到入队申请，申请人收到队长审核结果，赛事提交者和队长分别收到赛事与招募的审核结果。成员变动与赛事关注也会产生消息。消息与对应业务变更在同一事务提交。

收件箱接口按当前收件人与学校筛选。带学校的消息仅在对应学校显示，`schoolId` 为空的消息仍可在该账号的收件箱查看。`GET /api/messages` 接受 `page` 和 `pageSize`，返回 `{ items, total, page, pageSize }`。删除将 `isDeleted` 设为 `true`，并从列表、未读计数和系统通知同步中排除。记录继续保留 `followEventKey`，用于关注事件去重。

`PATCH /api/messages/batch` 接收 `{ "ids": [1, 2], "action": "read" }`，`action` 可为 `read` 或 `delete`，每次接受 1 至 50 个正整数 ID。批量请求仅更新当前收件箱中未删除的记录，返回 `{ "success": true }`。单条标记已读和删除在目标不属于当前收件箱时返回 404。

`GET /api/messages/notifications?since=<毫秒时间戳>` 返回 `{ items, checkedAt }`，其中 `checkedAt` 是本次查询的服务端时间戳。返回范围从 `since` 与过去 24 小时的下限中取较晚者，截止到 `checkedAt`，最多返回 100 条未读且未删除的消息，最新消息在前。省略 `since` 时返回空列表和时间戳，客户端启用系统通知时用它初始化同步起点。[客户端通知行为](../client/README.md#消息与系统通知)

### 管理接口

下表中的权限适用于校内管理员。超级管理员可在所选学校调用全部管理接口。列表支持 `page`（从 1 开始）和 `pageSize`（默认 12，最大 50），返回 `{ items, total, page, pageSize }`。

| 方法  | 路径                                | 所需权限                                   | 参数与行为                                                                                                     |
| ----- | ----------------------------------- | ------------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| GET   | `/api/admin/admissions`             | `ADMISSIONS`                               | 按 `status` 筛选入站申请，可选 `PENDING`、`APPROVED`、`REJECTED`                                               |
| PATCH | `/api/admin/admissions/:id/audit`   | `ADMISSIONS`                               | 对待审申请提交 `decision`，可选 `APPROVE`、`REJECT`。重复审核返回 409                                          |
| GET   | `/api/admin/competitions`           | `COMPETITION_REVIEW` 或 `COMPETITION_EDIT` | 按赛事名称 `keyword`、`level`、`type`、`status` 筛选，状态还包括 `OFFLINE`                                     |
| PATCH | `/api/admin/competitions/:id`       | `COMPETITION_EDIT`                         | 更新赛事资料和封面，返回更新后的赛事                                                                           |
| PATCH | `/api/admin/competitions/:id/audit` | `COMPETITION_REVIEW`                       | 提交 `decision`，可选 `APPROVE`、`REJECT`、`OFFLINE`                                                           |
| GET   | `/api/admin/recruits`               | `RECRUITS`                                 | 按 `reviewStatus` 筛选招募，可选 `PENDING`、`APPROVED`、`REJECTED`                                             |
| PATCH | `/api/admin/recruits/:id/audit`     | `RECRUITS`                                 | 使用招募 ID 提交 `APPROVE`、`REJECT` 或 `OFFLINE`，决定放在 `decision` 字段                                    |
| GET   | `/api/admin/teams`                  | `TEAMS`                                    | 包含各状态队伍。支持队名 `keyword`、`competitionId`、`major`、`skill`                                          |
| GET   | `/api/admin/users`                  | `USER_PROFILE` 或 `USER_ACCESS`            | `keyword` 按姓名或学号搜索，结果含 `role`、`permissions`、`disabled`                                           |
| PATCH | `/api/admin/users/:id`              | `USER_PROFILE`                             | 提交 `name`、`college`、`major`、`grade` 和可选的 `skillTags`。年级格式为 `20xx`，省略技能会清空标签，学号只读 |
| PATCH | `/api/admin/users/:id/access`       | `USER_ACCESS`                              | 发送 `{"disabled":true}` 停用并撤销目标用户全部会话，发送 `{"disabled":false}` 恢复登录                        |
| PATCH | `/api/admin/users/:id/permissions`  | 仅 `SUPER_ADMIN`                           | 用 `permissions` 数组完整替换目标账号的授权，返回更新后的账号                                                  |

审核接口在驳回或下架时要求提供 `reason`（最多 500 字）。队伍管理沿用 `PATCH /api/teams/:id` 和 `POST /api/teams/:id/dissolve`。编辑时传 `name`、`description`、`maxMember`，以及需保留的 `needMajor`、`needSkills`、`requireText`。后面三项省略时分别写入空数组、空数组、空字符串。解散无需请求体。查看或代审入队申请限该队队长及超级管理员。

#### 为所选学校的用户分配权限

以下请求将学校 2 中 ID 为 42 的用户授权为赛事编辑和队伍管理员。保存后该用户的下一次 API 请求即按新权限校验。

```http
PATCH /api/admin/users/42/permissions HTTP/1.1
Authorization: Bearer <token>
X-School-Id: 2
Content-Type: application/json

{"permissions":["COMPETITION_EDIT","TEAMS"]}
```

数组接受表中的七个校内权限标识，非空时目标角色为 `ADMIN`，传入 `{"permissions":[]}` 则恢复为 `STUDENT`。目标必须是所选学校的学生或校内管理员。权限不足返回 403，目标属于其他学校或为超级管理员时，该分配接口返回 404。校内管理员只能停用或恢复学生账号，超级管理员还可停用或恢复校内管理员，超级管理员账号自身受保护。

#### 赛事关注

赛事列表和详情的 `isFollowing` 表示当前账号是否关注。在赛事详情页点击铃铛关注后，每支正在公开招募的队伍会产生一条站内消息。之后，招募首次公开、重新上架或满员队伍重新开放时，也会通知关注者。关注、审核与名额变更在同一赛事行上串行执行；重复关注或重新提交相同审核不会为同一轮公开招募重复发信。

进入报名前最后 24 小时后，服务端每分钟检查一次，每名关注者对该赛事最多收到一次截止提醒。此期间新关注会立即收到提醒。「我的 → 我的关注」按学校分页列出本人关注的赛事，返回 `{ items, total, page, pageSize }`。公开赛事与赛事列表使用相同的数据结构和卡片，`isFollowing` 为 `true`。停止公开的赛事仅返回 `{ id, name: null }`，仍可用该 ID 取消关注。取消关注保留已有消息，并停止后续提醒。超级管理员在对应学校的收件箱查看该校的关注消息。

#### 提交赛事与编辑海报

提交和后台编辑赛事使用同一表单。报名截止和比赛开始各有一组并排的日期、时间控件，时间为空时选日期会补为本地 `00:00`。头像和海报都在本地选图、裁剪和旋转，确认裁剪后在本地编码为 WebP。头像随即上传，海报随赛事表单提交。头像按正方形裁剪；海报默认自由裁剪，可拖动边角，也可选择原图比例、`16:9`、`9:16`、`4:3`、`3:4` 或输入自定义比例。客户端选取的原图最大为 20 MiB。

`POST /api/competitions` 和 `PATCH /api/admin/competitions/:id` 均要求完整的七项赛事资料：`name`、`organizer`、`level`（`SCHOOL`、`PROVINCE` 或 `NATIONAL`）、`type`、`signEnd`、`contestStart`、`description`。两个时间字段使用带时区的 ISO 8601 字符串，报名截止时间须早于或等于比赛开始时间。新建时，截止时间还须晚于当前时间。

| 操作                           | 请求格式                      | 海报字段                                            |
| ------------------------------ | ----------------------------- | --------------------------------------------------- |
| 新建无海报赛事或编辑时保留原图 | JSON 或 `multipart/form-data` | 省略 `poster` 和 `removePoster`                     |
| 新增或替换海报                 | `multipart/form-data`         | `poster` 为一个 PNG、JPEG 或 WebP 文件，最大 5 MiB  |
| 编辑时移除海报                 | JSON 或 `multipart/form-data` | `removePoster` 传字符串 `"true"`，同时省略 `poster` |

响应的 `poster` 为图片路径（例如 `/uploads/…`）或 `null`。同时上传文件并要求移除将返回 400；文件过大返回 `413 errors.posterTooLarge`，图片类型错误返回 `400 errors.posterType`。
