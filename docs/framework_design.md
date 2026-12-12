# 竞友汇

游客先选择学校再浏览公开数据。注册和登录使用学校与学号。学生与校内管理员使用本校数据，超级管理员通过请求头 `X-School-Id` 选择要管理的学校。学校目录由 `GET /api/schools` 提供。

> 竞赛社区平台（Campus Competition Community）
> 面向解决「找不到靠谱队友、赛事信息分散、线上组队不信任」三大痛点。

---

## 一、三阶段产品路线图

| 阶段                     | 核心目标       | 关键功能                             | 价值             |
| ------------------------ | -------------- | ------------------------------------ | ---------------- |
| **第一阶段：组队匹配**   | 解决找队友问题 | 赛事库、组队招募、申请审核、标签筛选 | 平台基础能力     |
| **第二阶段：亮点成果榜** | 建立信任基础   | 获奖上传、证书核验、成果榜单展示     | 打消线上组队顾虑 |
| **第三阶段：分享交流会** | 打造社区氛围   | 备赛分享帖、圆桌活动、在线报名       | 形成成长闭环     |

**完整闭环**：组队参赛 → 取得成果 → 经验反哺分享

---

总体设计涵盖三个阶段，下文的技术选型、模型与接口包含规划项。当前 Demo 使用 MySQL、本地图片存储和消息轮询，Tauri 客户端通过轮询发送本机通知。已实现的路由、接口和权限见 [Demo 设计](./demo_framework.md)。

## 二、技术栈

仓库根目录通过 pnpm workspace 管理 `client/` 与 `server/`。前端代码及 Tauri 工程位于 `client/`，API、Prisma 和集成测试位于 `server/`。项目说明、共享配置、MySQL Compose 文件与 Git 仓库均位于根目录。

| 层级     | 技术                                       |
| -------- | ------------------------------------------ |
| 前端框架 | React 19 + TypeScript                      |
| UI组件库 | M3E Web（Material Design 3）               |
| 样式     | Tailwind CSS 4                             |
| 国际化   | i18next + react-i18next，`src/i18n/*.json` |
| 桌面端   | Tauri 2.x                                  |
| 状态管理 | Zustand                                    |
| 数据请求 | TanStack Query + Axios                     |
| 路由     | React Router v7                            |
| 实时通信 | Socket.IO Client                           |
| 后端框架 | NestJS + TypeScript                        |
| ORM      | Prisma                                     |
| 数据库   | MySQL 8                                    |
| 缓存     | Redis                                      |
| 对象存储 | MinIO（本地部署）                          |
| 实时通信 | Socket.IO                                  |
| API文档  | Swagger                                    |

---

## 三、用户角色 & 权限矩阵

| 权限                                 | 普通学生                 | 相关队伍队长               | 管理员 |
| ------------------------------------ | ------------------------ | -------------------------- | ------ |
| 浏览赛事/招募                        | ✅                       | ✅                         | ✅     |
| 提交赛事                             | ✅                       | ✅                         | ✅     |
| 创建队伍                             | ✅                       | ✅                         | ✅     |
| 管理队伍/发布招募                    | ❌                       | ✅（仅自己担任队长的队伍） | ✅     |
| 申请入队                             | ✅                       | ❌（不能申请自己队伍）     | ❌     |
| 审核入队申请                         | ❌                       | ✅（仅自己队伍）           | ❌     |
| 上传获奖成果                         | ✅（仅自己所在队伍）     | ✅（仅自己所在队伍）       | ✅     |
| 发布分享帖/活动                      | ✅（有获奖记录优先展示） | ✅（有获奖记录优先展示）   | ✅     |
| 审核入站申请/赛事/招募/成果/分享内容 | ❌                       | ❌                         | ✅     |
| 用户封禁/标签管理                    | ❌                       | ❌                         | ✅     |

> **队长不是全局角色**。队伍的 `leaderId` 是队长身份唯一来源，创建队伍时创建者同时写入成员关系。队长权限按当前队伍校验，一个用户可以同时是 A 队队长、B 队普通成员。校内管理员按获授权的条目管理本校资源。超级管理员可在顶栏切换学校、管理各校资源及代审入队申请，并可为所选学校的用户分配或撤销管理员权限。

---

## 四、路由结构

```txt
/                       主页（赛事推荐+热门招募+成果榜预览）
/schools                访客选择学校
/404                    404页面

# ===== 账号模块 =====
/account                我的首页（头像、昵称、学号与栏目入口）
/account/login          登录（校园统一认证）
/account/register       入站申请/绑定信息
/account/profile        当前用户个人信息
/account/settings       账号设置
/account/applications   我的入队申请
/account/my-teams       我的队伍
/account/following      我的关注（当前学校）
/account/about          应用信息与版本

# ===== 用户模块 =====
/users/:userId          用户公开主页（参赛经历、获奖记录）

# ===== 赛事模块 =====
/events                 赛事列表（搜索+筛选）
/events/submit          提交新赛事
/events/:id             赛事详情
/events/:id/teams       某赛事下所有招募（复用Teams组件）

# ===== 队伍模块 =====
/teams                  全部招募广场
/teams/create           创建队伍&发布招募
/teams/:id              队伍详情
/teams/:id/apply        入队申请表单
/teams/:id/manage       队伍管理（队长）

# ===== 消息模块 =====
/messages               消息中心

# ===== 成果榜（第二阶段）=====
/achievements           亮点成果榜
/achievements/:id       成果详情

# ===== 分享交流（第三阶段）=====
/share                  分享交流首页
/share/posts/:id        分享帖详情
/share/events           交流活动列表
/share/events/:id       活动详情
/share/events/:id/register 活动报名

# ===== 管理后台 =====
/admin                  待审数量和管理栏目入口
/admin/dashboard        重定向到 /admin
/admin/admissions       入站申请审核
/admin/competitions     赛事审核与管理
/admin/competitions/:id/edit 编辑赛事资料与海报
/admin/teams            队伍管理
/admin/recruits         招募管理
/admin/achievements     成果核验
/admin/share            分享内容管理
/admin/users            用户管理
/admin/reports          举报管理
```

主导航在宽屏使用侧栏，窄屏使用底栏。个人中心首页在基本资料下方以分段动作列表展示栏目入口。管理首页按权限列出概览和可访问的管理栏目。提交赛事和创建队伍共用发布 FAB。

---

## 五、数据库设计（Prisma Schema 核心表）

以下字段采用 MySQL 8 可用的 Prisma 类型。MySQL 不支持 Prisma 的 `String[]` 标量列表，因此标签和 URL 列表暂存为 JSON 字段；需要按标签筛选或对附件独立管理时，应拆成关联表。涉及名额、跨表唯一规则的写操作必须在数据库事务中完成。

```prisma
// ===== 入站申请 =====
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

// ===== 用户 =====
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
  id          Int      @id @default(autoincrement())
  studentId   String  // 学号
  name        String
  college     String
  major       String
  grade       String
  avatar      String?
  skillTags   Json?    // 技能标签数组，筛选频繁时改为 UserSkill 关联表
  bio         String?  // 个人简介
  permissions Json?  // 校内管理员获授权的操作条目
  role        Role     @default(STUDENT)
  status      Status   @default(ACTIVE)
  createdAt   DateTime @default(now())

  teams       TeamMember[]
  ledTeams    Team[]
  applications Application[]
  messages    Message[]
  submittedCompetitions Competition[]
  achievements Achievement[] // 获奖成果
  posts       Post[] // 分享帖
  createdShareEvents ShareEvent[]
  eventRegistrations EventRegistration[]
  reports     Report[]
  auditActions AuditLog[]
  @@unique([schoolId, studentId])
}

enum Role {
  STUDENT
  ADMIN
  SUPER_ADMIN
}

enum Status {
  ACTIVE
  BANNED
}

// ===== 赛事 =====
model Competition {
  schoolId Int
  school School @relation(fields: [schoolId], references: [id])
  id           Int      @id @default(autoincrement())
  name         String
  organizer    String   // 主办方
  level        Level    // 校级/省级/国家级
  type         String   // 创新创业/学科/程序设计...
  signStart    DateTime
  signEnd      DateTime
  contestStart DateTime
  contestEnd   DateTime
  description  String
  attachments  Json? // 附件URL数组
  status       AuditStatus @default(PENDING)
  rejectReason String?
  submitterId  Int
  submitter    User     @relation(fields: [submitterId], references: [id])
  createdAt    DateTime @default(now())

  teams        Team[]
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

// ===== 队伍 =====
model Team {
  id           Int      @id @default(autoincrement())
  competitionId Int
  competition  Competition @relation(fields: [competitionId], references: [id])
  name         String
  leaderId     Int
  leader       User     @relation(fields: [leaderId], references: [id])
  maxMember    Int      @default(5)
  description  String?
  needMajor    Json? // 专业要求数组
  needSkills   Json? // 技能要求数组
  requireText  String?
  status       TeamStatus @default(OPEN)
  createdAt    DateTime @default(now())

  members      TeamMember[]
  recruit      Recruit?
  applications Application[]
  achievements Achievement[] // 获奖成果
}

enum TeamStatus {
  OPEN
  FULL
  CLOSED
  DISSOLVED
  EXPIRED
}

// ===== 招募信息 =====
model Recruit {
  id       Int    @id @default(autoincrement())
  teamId   Int    @unique
  team     Team   @relation(fields: [teamId], references: [id])
  reviewStatus RecruitReviewStatus @default(PENDING)
  rejectReason String?
  reviewedAt DateTime?
  // 招募内容直接存在Team里，Recruit记录审核状态。审核通过且Team为OPEN时才公开招募。
}

enum RecruitReviewStatus {
  PENDING
  APPROVED
  REJECTED
}

// ===== 入队申请 =====
model Application {
  id       Int      @id @default(autoincrement())
  teamId   Int
  team     Team     @relation(fields: [teamId], references: [id])
  userId   Int
  user     User     @relation(fields: [userId], references: [id])
  intro    String   // 自我介绍
  advantage String? // 个人优势
  contact  String?  // 联系方式
  status   AppStatus @default(PENDING)
  rejectReason String?
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  @@unique([teamId, userId]) // 每人对每队保留一条申请，拒绝后可重新提交该记录
}

enum AppStatus {
  PENDING
  ACCEPTED
  REJECTED
}

// ===== 队伍成员 =====
model TeamMember {
  id       Int @id @default(autoincrement())
  teamId   Int
  team     Team @relation(fields: [teamId], references: [id])
  userId   Int
  user     User @relation(fields: [userId], references: [id])
  joinedAt DateTime @default(now())
  @@unique([teamId, userId])
}

// ===== 消息 =====
model Message {
  id      Int @id @default(autoincrement())
  userId  Int
  user    User @relation(fields: [userId], references: [id])
  type    MsgType
  title   String
  content String
  relatedId Int? // 关联ID（队伍ID/申请ID）
  isRead  Boolean @default(false)
  createdAt DateTime @default(now())
}

enum MsgType {
  APPLY
  AUDIT_RESULT
  TEAM_UPDATE
  SYSTEM
}

// ===== 获奖成果（第二阶段）=====
model Achievement {
  id         Int @id @default(autoincrement())
  teamId     Int
  team       Team @relation(fields: [teamId], references: [id])
  userId     Int? // 上传者
  user       User? @relation(fields: [userId], references: [id])
  awardName  String // 奖项名称
  awardLevel String // 一等奖/二等奖...
  certificateUrls Json? // 证书图片URL数组
  proofUrls  Json? // 官网公示截图URL数组
  description String?
  status     AuditStatus @default(PENDING)
  isPublic   Boolean @default(false) // 是否同意公开展示
  createdAt  DateTime @default(now())
}

// ===== 分享帖（第三阶段）=====
model Post {
  id       Int @id @default(autoincrement())
  authorId Int
  author   User @relation(fields: [authorId], references: [id])
  title    String
  content  String
  tags     Json? // 标签数组
  status   AuditStatus @default(PENDING)
  rejectReason String?
  reviewedAt DateTime?
  createdAt DateTime @default(now())
}

// ===== 交流活动（第三阶段）=====
model ShareEvent {
  id       Int @id @default(autoincrement())
  creatorId Int
  creator  User @relation(fields: [creatorId], references: [id])
  title    String
  description String
  startTime DateTime
  endTime  DateTime
  maxParticipants Int?
  status   EventStatus @default(UPCOMING) // 活动时间状态
  reviewStatus AuditStatus @default(PENDING) // 审核状态，审核通过后才公开
  rejectReason String?
  reviewedAt DateTime?
  createdAt DateTime @default(now())
  registrations EventRegistration[]
}

enum EventStatus {
  UPCOMING
  ONGOING
  ENDED
  CANCELLED
}

model EventRegistration {
  id       Int @id @default(autoincrement())
  eventId  Int
  event    ShareEvent @relation(fields: [eventId], references: [id])
  userId   Int
  user     User @relation(fields: [userId], references: [id])
  createdAt DateTime @default(now())
  @@unique([eventId, userId])
}

// ===== 举报 =====
model Report {
  id        Int @id @default(autoincrement())
  targetType ReportTarget
  targetId  Int
  reporterId Int
  reporter  User @relation(fields: [reporterId], references: [id])
  reason    String
  status    ReportStatus @default(PENDING)
}

enum ReportTarget {
  COMPETITION
  RECRUIT
  USER
  POST
}

enum ReportStatus {
  PENDING
  HANDLED
  IGNORED
}

// ===== 审核记录 =====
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
  ACHIEVEMENT
  POST
  SHARE_EVENT
  REPORT
}

enum AuditDecision {
  APPROVE
  REJECT
  OFFLINE
  HANDLE
  IGNORE
}
```

### 数据完整性与权限规则

- 创建队伍时，在同一个事务中创建 `Team`、创建者的 `TeamMember` 记录和待审核的 `Recruit` 记录。`Team.leaderId` 是队长身份的唯一来源，成员表不再重复保存队长角色。队长计入 `maxMember`，删除队长成员关系必须通过转让队长或解散队伍完成。
- `TeamMember` 的 `(teamId, userId)` 唯一约束防止重复成员。`Application` 的 `(teamId, userId)` 唯一约束表示每人每队保留一条申请，拒绝后重新申请时更新该记录。
- 接受申请时，在事务中再次确认队伍仍开放、名额未满、申请仍待处理、申请人未加入同赛事其他队伍，再写入成员并更新申请状态。队伍人数达到 `maxMember` 时将队伍改为 `FULL`。同赛事最多加入一队属于跨表规则，必须在事务中校验，不能只依赖前端。
- 队伍状态表示招募是否可进行。`OPEN`、`FULL`、`CLOSED`、`DISSOLVED`、`EXPIRED` 分别表示招募中、满员、主动关闭、已解散、赛事报名截止。审核状态只保存在 `Recruit.reviewStatus`。招募可见条件为赛事已通过审核、招募已通过审核、队伍状态为 `OPEN`。
- 活动报名的 `(eventId, userId)` 唯一约束防止重复报名。有人数上限时，报名写入必须在事务中检查当前名额，防止并发超额。活动发布需要审核通过，创建者只能管理自己创建的活动，管理员可审核和管理全部活动。
- `Report.targetType + targetId` 和 `AuditLog.targetType + targetId` 是多态关联，数据库无法为目标记录建立普通外键。服务层须检查目标存在并属于允许的类型。举报处理人、处理时间、处理意见和每次审核决定均写入 `AuditLog`，举报处理记录的 `targetType` 为 `REPORT`。
- `studentId` 只用于认证与管理，不返回公开主页。联系方式、申请内容和未公开成果仅对本人、相关队伍队长及有权限的管理员可见。成果公开需要核验通过且队伍明确同意，授权状态应在审核流程中记录。
- CAS 回调需校验身份票据后再绑定学号账号。刷新令牌应可撤销并安全存储，退出时撤销当前会话。上传服务需限制文件类型和大小，证书等私有文件通过鉴权下载或短时签名 URL 访问。

---

## 六、后端模块结构（NestJS）

```
server/src/
├── main.ts
├── app.module.ts
├── common/
│   ├── guards/
│   │   ├── auth.guard.ts        # JWT鉴权
│   │   ├── team-leader.guard.ts # 按资源校验当前用户是否为该队队长
│   │   └── admin.guard.ts       # 管理员权限
│   ├── decorators/
│   │   ├── current-user.decorator.ts
│   │   └── roles.decorator.ts
│   ├── filters/http-exception.filter.ts
│   ├── interceptors/transform.interceptor.ts
│   └── dto/pagination.dto.ts
├── modules/
│   ├── auth/          # 校园统一认证、JWT
│   ├── users/         # 用户信息、标签、队友筛选
│   ├── competitions/  # 赛事CRUD、审核
│   ├── teams/         # 队伍、招募、成员管理
│   ├── applications/  # 入队申请、审核
│   ├── messages/      # 站内消息、WebSocket
│   ├── achievements/  # 获奖成果上传、核验（第二阶段）
│   ├── share/         # 分享帖、交流活动（第三阶段）
│   ├── upload/        # 文件上传（MinIO）
│   └── admin/         # 管理后台聚合
└── websocket/
    └── message.gateway.ts  # WebSocket推送
```

---

## 七、API接口总览（RESTful）

### 认证模块

新用户先提交入站申请，由管理员审核通过后创建学生账号。申请收集学院、年级、专业、多选及补充技能、过往竞赛经历（可填写备赛方向），以及“你希望在本平台寻找什么样的竞赛队友，以及你可以为团队提供什么？”。待审或驳回时登录接口提供状态反馈，驳回后使用原认证凭据重新提交。当前 Demo 使用学号和密码，后续 CAS 绑定沿用入站审核状态。

| 方法 | 路径                      | 说明                                    |
| ---- | ------------------------- | --------------------------------------- |
| POST | `/api/auth/register`      | 提交入站申请或驳回后重新申请            |
| POST | `/api/auth/login`         | 已通过入站审核账号登录，后续接入校园CAS |
| POST | `/api/auth/logout`        | 退出                                    |
| POST | `/api/auth/password`      | 校验当前密码并改密，撤销所有会话        |
| POST | `/api/auth/logout-others` | 保留当前会话，退出其他设备              |
| POST | `/api/auth/refresh`       | 刷新 Token（规划）                      |
| GET  | `/api/auth/me`            | 当前用户信息                            |

### 用户模块

| 方法  | 路径                 | 说明         |
| ----- | -------------------- | ------------ |
| GET   | `/api/users/:id`     | 用户公开主页 |
| PATCH | `/api/users/profile` | 更新个人信息 |
| GET   | `/api/users/mates`   | 筛选潜在队友 |
| POST  | `/api/users/invite`  | 发起组队邀请 |

组队邀请需有对应的邀请记录，至少包含邀请人、被邀请人、目标队伍、状态和过期时间。接受邀请时复用入队名额与赛事成员规则的事务校验。

### 赛事模块

| 方法   | 路径                           | 说明                             |
| ------ | ------------------------------ | -------------------------------- |
| GET    | `/api/competitions`            | 赛事列表（筛选+搜索）            |
| POST   | `/api/competitions`            | 提交新赛事                       |
| GET    | `/api/competitions/:id`        | 赛事详情                         |
| PATCH  | `/api/admin/competitions/:id`  | 管理员更新赛事资料与海报         |
| GET    | `/api/competitions/:id/teams`  | 该赛事下所有招募                 |
| GET    | `/api/competitions/following`  | 当前账号在所选校区的关注列表     |
| PUT    | `/api/competitions/:id/follow` | 关注公开赛事，接收招募及截止提醒 |
| DELETE | `/api/competitions/:id/follow` | 取消关注（含已下架赛事）         |

### 队伍模块

| 方法  | 路径                          | 说明                                   |
| ----- | ----------------------------- | -------------------------------------- |
| GET   | `/api/teams`                  | 招募广场列表                           |
| POST  | `/api/teams`                  | 创建队伍                               |
| GET   | `/api/teams/:id`              | 队伍详情                               |
| PATCH | `/api/teams/:id`              | 更新队伍信息                           |
| POST  | `/api/teams/:id/recruit`      | 发布/更新招募                          |
| GET   | `/api/teams/my`               | 当前用户所在队伍                       |
| POST  | `/api/teams/:id/dissolve`     | 队长或具有队伍管理权限的管理员解散队伍 |
| POST  | `/api/teams/:id/quit`         | 退出队伍                               |
| PATCH | `/api/teams/:id/members/:uid` | 队长移除成员                           |

### 申请模块

| 方法  | 路径                             | 说明           |
| ----- | -------------------------------- | -------------- |
| POST  | `/api/applications`              | 提交入队申请   |
| GET   | `/api/applications/my`           | 我的申请列表   |
| GET   | `/api/applications/team/:teamId` | 队伍收到的申请 |
| PATCH | `/api/applications/:id`          | 审核申请       |

### 消息模块

| 方法  | 路径                         | 说明     |
| ----- | ---------------------------- | -------- |
| GET   | `/api/messages`              | 消息列表 |
| PATCH | `/api/messages/:id/read`     | 标记已读 |
| GET   | `/api/messages/unread-count` | 未读数量 |

### 成果模块（第二阶段）

| 方法  | 路径                          | 说明         |
| ----- | ----------------------------- | ------------ |
| GET   | `/api/achievements`           | 成果榜列表   |
| POST  | `/api/achievements`           | 上传获奖成果 |
| GET   | `/api/achievements/:id`       | 成果详情     |
| PATCH | `/api/achievements/:id/audit` | 管理员核验   |

### 分享模块（第三阶段）

| 方法  | 路径                             | 说明                             |
| ----- | -------------------------------- | -------------------------------- |
| GET   | `/api/posts`                     | 分享帖列表                       |
| POST  | `/api/posts`                     | 发布分享帖                       |
| GET   | `/api/posts/:id`                 | 帖子详情                         |
| GET   | `/api/share-events`              | 交流活动列表                     |
| POST  | `/api/share-events/:id/register` | 报名活动                         |
| POST  | `/api/share-events`              | 创建交流活动（待审核）           |
| PATCH | `/api/share-events/:id`          | 创建者更新本人活动               |
| PATCH | `/api/posts/:id`                 | 作者更新本人帖子，更新后重新审核 |

### 管理后台

当前 Demo 的请求头、权限标识、筛选字段及请求体示例见 [Demo 管理接口](demo_framework.md#管理接口)。

| 方法  | 路径                                | 说明                               |
| ----- | ----------------------------------- | ---------------------------------- |
| GET   | `/api/admin/admissions`             | 入站申请列表，仅管理员可见         |
| PATCH | `/api/admin/admissions/:id/audit`   | 通过或驳回入站申请，并记录审核日志 |
| PATCH | `/api/admin/competitions/:id/audit` | 审核赛事                           |
| PATCH | `/api/admin/recruits/:id/audit`     | 审核招募                           |
| PATCH | `/api/admin/achievements/:id/audit` | 核验成果（规划）                   |
| GET   | `/api/admin/reports`                | 举报列表（规划）                   |
| GET   | `/api/admin/users`                  | 按姓名或学号搜索用户               |
| PATCH | `/api/admin/users/:id`              | 编辑用户基本资料                   |
| PATCH | `/api/admin/users/:id/access`       | 停用或恢复账号                     |
| PATCH | `/api/admin/users/:id/permissions`  | 超级管理员分配或撤销权限           |
| GET   | `/api/admin/teams`                  | 队伍管理列表                       |
| GET   | `/api/admin/competitions`           | 赛事管理列表                       |
| GET   | `/api/admin/recruits`               | 招募审核列表                       |

赛事、招募、成果、帖子和活动的审核接口应在 `AuditLog` 记录审核人、审核时间、决定及驳回原因，并同步更新目标内容状态。公开查询只返回审核通过且未下线的内容。

---

## 八、前端目录结构

```
client/src/
├── main.tsx
├── App.tsx
├── routes.tsx               # 汇总各页面模块的 routes.tsx
├── layouts/
│   ├── MainLayout.tsx       # 主导航布局
│   ├── AdminLayout.tsx      # 管理后台及权限过滤
│   └── PageOutlet.tsx       # 子页内容和入场动画
├── pages/
│   ├── home/
│   ├── schools/
│   ├── account/
│   │   ├── index.tsx        # 我的首页
│   │   ├── login/
│   │   ├── register/
│   │   ├── profile/
│   │   ├── settings/
│   │   ├── applications/
│   │   ├── following/
│   │   ├── about/
│   │   └── my-teams/
│   ├── users/
│   ├── events/
│   │   ├── list/
│   │   ├── submit/
│   │   ├── detail/
│   │   └── teams/
│   ├── teams/
│   │   ├── square/
│   │   ├── create/
│   │   ├── detail/
│   │   ├── apply/
│   │   └── manage/
│   ├── messages/
│   ├── achievements/        # 第二阶段
│   ├── share/               # 第三阶段
│   ├── admin/
│   └── 404.tsx
├── components/
│   ├── AppTopBar.tsx
│   ├── AppSidebar.tsx
│   ├── PrimaryNavigation.tsx
│   ├── SectionNavigation.tsx
│   ├── CreateMenu.tsx
│   ├── cards.tsx             # 赛事和队伍卡片
│   └── guards/AuthGuard.tsx
├── i18n/                     # 翻译初始化与 JSON 文案
└── lib/
    ├── api.ts                # Axios 与 TanStack Query
    ├── store.ts              # Zustand 状态
    ├── types.ts
    ├── primaryRoutes.ts      # 五个主入口
    └── backRoute.ts          # 直接进入子页时的返回目标
```

---

## 九、三阶段开发排期建议

| 阶段         | 周期                                 | 核心任务                                                                      |
| ------------ | ------------------------------------ | ----------------------------------------------------------------------------- |
| **第一阶段** | 4-6周（需按 CAS 接入和测试结果校准） | 用户认证、赛事CRUD+审核、队伍+招募+申请审核、标签筛选、消息通知、管理后台基础 |
| **第二阶段** | 2-3周                                | 成果上传、证书核验流程、成果榜展示、用户主页增加获奖记录                      |
| **第三阶段** | 3-4周                                | 分享帖CRUD、交流活动创建+报名、活动管理、社区首页改版                         |

---

## 十、关键业务规则汇总

1. **赛事未审核通过 → 不能基于该赛事创建队伍**
2. **同一赛事，一个用户最多加入1支队伍**，创建成员关系时在事务中校验
3. **队伍满员 → 状态变为FULL并关闭招募**，成员退出后若赛事仍在报名期且队伍未关闭，可重新开放
4. **赛事报名截止 → 该赛事所有未关闭招募变为EXPIRED**，通过定时任务执行，并在读取或写入时校验截止时间以处理任务延迟
5. **队长不能申请自己的队伍**，且申请者已有该赛事队伍成员身份时不能重复申请
6. 公开主页的个人成果自述由本人选填，并标注未经平台核验。**正式成果榜展示必须：核验通过 + 队伍授权公开**，并仅展示已授权公开的字段和材料
7. **赛事、招募、成果、帖子和活动均经审核通过后公开**，驳回内容附原因并允许作者修改后重新提交
8. **WebSocket推送申请通知、审核结果和队伍变动**，消息本身持久化，客户端重连后通过 REST 拉取未读消息

---
