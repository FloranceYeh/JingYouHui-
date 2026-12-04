# 校园比赛角 Demo

React 19、M3E 2.13.8、Tailwind CSS 4、TanStack Query、Zustand。包含入站申请、赛事库、招募广场、组队申请、队长审核、站内消息、个人中心及管理员审核。

## 开发

需要 Node.js 22.12 或更新版本。先按[根目录说明](../README.md)安装工作区依赖并初始化数据库，再在此目录运行前端。

```powershell
pnpm dev
```

默认前端地址为 `http://localhost:1420`。Vite 将 `/api` 和 `/uploads` 代理到 `http://127.0.0.1:3000`。

需要修改开发端口时，可在启动命令中指定。

```powershell
pnpm dev --port 1422 --host 127.0.0.1
```

## 演示

统一密码为 `Demo@12345`。

| 身份   | 学号     |
| ------ | -------- |
| 学生   | 20250001 |
| 队长   | 20250002 |
| 管理员 | 20259999 |

新用户通过“申请入站”提交学院、年级、专业、多选及补充技能、竞赛经历和核心组队问答，管理员审核通过后登录。被驳回后可用原学号和密码重新提交。

学生可以申请公开队伍。队长在“我的队伍 → 管理队伍”处理申请。管理员通过右上角“管理后台”审核入站申请、赛事、招募，或将内容下架。

## 构建

```powershell
pnpm build
```

部署构建产物时，为前端路由配置 SPA 回退，并将 `/api` 和 `/uploads` 反向代理到服务端。也可通过 `.env` 的 `VITE_API_URL` 指定绝对 API 地址。

## 页面与路由

`src/pages/` 按 `home`、`account`、`users`、`events`、`teams`、`messages` 和 `admin` 组织。子页面各自放在对应目录的 `index.tsx` 中，模块内的 `routes.tsx` 声明子路由，由 `src/routes.tsx` 汇总。完整目录见 Demo 设计文档。[页面与子路由目录](../docs/demo_framework.md#前端页面与子路由目录)

`MainLayout` 承载顶栏、主导航和内容容器。`AccountLayout` 与 `AdminLayout` 各自提供栏目列表，并将 `SectionNavigation` 放在 `PageOutlet` 之前。同一分区内切换时，栏目导航保持挂载，只有 `PageOutlet` 中的子页随路径变化重新挂载并播放入场动画。

`SectionNavigation` 用 `ResizeObserver` 比较按钮组和容器的实际宽度，首次测量后再显示合适的控件。按钮组与折叠菜单共用同一组路由和翻译文案。新增栏目时，在模块的 `routes.tsx` 注册页面，在对应布局中登记入口及所需权限，并把栏目名称放入语言文件。下级路径也会选中所属栏目，例如编辑赛事时选中「赛事管理」。

`AuthGuard` 负责登录和管理员角色校验，`AdminLayout` 按权限筛选栏目并检查当前页面的访问权限。队伍表单和后台内容审核分别复用模块内 `components/` 中的组件。

## 文案与主题

- `src/i18n/zh-CN.json` 集中保存界面、表单、状态、错误及通知文案。
- `src/i18n/index.ts` 初始化 i18next 与 React 绑定。增加语言时注册相应 JSON，组件使用语义键与插值参数取文案。
- 日期使用当前语言对应的 `Intl.DateTimeFormat`。赛事类型和状态使用稳定代码。
- M3E 负责组件交互与语义主题色，Tailwind CSS 负责页面布局和间距。设置中可切换浅色、深色或跟随系统。
- 消息与未读数每 15 秒轮询，服务端保存通知记录。
