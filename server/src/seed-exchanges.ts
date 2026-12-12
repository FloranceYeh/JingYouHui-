import type { Prisma } from "@prisma/client";
import { constants, copyFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import { exchangeMediaRoot } from "./exchange-media";

const subjects: Record<
  number,
  {
    topic: string;
    activity: string;
    discussion: string;
    archive: string;
    example: string;
    question: string;
    reply: string;
  }
> = {
  1: {
    topic: "校园视觉",
    activity: "带一张草图来 · 校园海报共创会",
    discussion: "从校门到食堂，你最想画下哪一幕？",
    archive: "配色诊所回放 · 三种主色怎样分工",
    example: "一张深蓝底色的校园海报",
    question: "打印成 A3 后，远处还能看清主标题吗？",
    reply: "我把标题字号放大了一档，准备贴到三米外再看一次。",
  },
  2: {
    topic: "声音地图",
    activity: "耳朵去散步 · 方言声音地图工作坊",
    discussion: "给老街的声音标一个坐标",
    archive: "录音手记 · 雨后的街巷",
    example: "一段清晨街巷的现场录音",
    question: "有人愿意帮忙核对地名的读音吗？",
    reply: "我会带上两组读音对照，现场一起听。",
  },
  3: {
    topic: "工程原型",
    activity: "原型开放桌 · 小车转弯实测",
    discussion: "弯道总是过冲，大家怎么记录误差？",
    archive: "赛道复盘 · 第一次跑完连续弯",
    example: "一张赛道轨迹和误差对照图",
    question: "轮胎打滑时，轨迹记录要不要单独标注？",
    reply: "我们保留了原始轨迹，并用不同颜色标出了打滑段。",
  },
};

type Sample = "workshop" | "discussion" | "notes" | "showcase";
const comments: Record<number, Record<Sample, string[]>> = {
  1: {
    workshop: [
      "我带了校门剪影的两版草图，想试试深蓝底配哪一种标题色。",
      "现场有 A3 试印稿，可以退后三米比较两版的阅读距离。",
    ],
    discussion: ["我选晚课散场时的食堂窗口。暖光把排队的人连成了一条线。"],
    notes: [
      "色样右下角那块灰绿色在纸上更暗，建议先试印一条。",
      "我给相邻色块各留了一道白边，层次比屏幕预览更清楚。",
    ],
    showcase: [],
  },
  2: {
    workshop: [
      "我录到了菜市场收摊前的吆喝，展示时会标清录制时间和授权范围。",
      "带上耳机，咱们把同一个地名的两种乡音放到地图上对照。",
    ],
    discussion: [
      "我在桥头听见自行车铃和渡船汽笛，两个声音刚好对应地图上的转角。",
    ],
    notes: [
      "听第二段之前，先比较一下波形中雨点留下的短峰。",
      "剪掉最前面碰麦的一下后，檐下的滴水声就清楚了。",
    ],
    showcase: [],
  },
  3: {
    workshop: [
      "我带了不同转向增益下的两条轨迹，想用同一段弯道复测。",
      "把轮距和采样间隔一起记下来，现场交换控制参数时方便比较。",
    ],
    discussion: ["我用入弯点作为零点对齐日志，就能看出过冲从哪一帧开始。"],
    notes: [
      "第二次试跑的外侧轮在顶点打滑，橙线从那里开始偏离。",
      "换胎后沿同一条参考线复测，再比较出弯误差。",
    ],
    showcase: [],
  },
};

async function copyFixture(name: string, filename: string) {
  try {
    await copyFile(
      join(__dirname, "../prisma/posters", name),
      join(exchangeMediaRoot, filename),
      constants.COPYFILE_EXCL,
    );
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
  }
}

export async function seedExchangeRooms(
  tx: Prisma.TransactionClient,
  schoolId: number,
  users: Map<string, number>,
  competitionId: number,
) {
  const copy = subjects[schoolId];
  if (!copy) return;
  const hostId = users.get("20250003")!;
  const authorId = users.get("20250002")!;
  const now = Date.now();
  const stem = ["ink", "sound", "track"][schoolId - 1];
  const reference = ["纸上色样", "环境声波形", "小车轨迹"][schoolId - 1];
  await mkdir(exchangeMediaRoot, { recursive: true });

  async function sample(
    suffix: Sample,
    title: string,
    body: string,
    association: {
      competitionId?: number;
      activityId?: number;
      customAssociation?: string;
    },
  ) {
    const demoKey = "exchange-demo-v1-" + schoolId + "-" + suffix;
    const archived = suffix === "notes" || suffix === "showcase";
    const createdAt = new Date(now - (archived ? 48 * 60 : 5) * 60000);
    const durationMinutes = archived ? 90 : 1440;
    const endsAt = new Date(+createdAt + durationMinutes * 60000);
    const fields = {
      title,
      roomType:
        suffix === "workshop" || suffix === "showcase" ? "activity" : "free",
      competitionId: association.competitionId ?? null,
      activityId: association.activityId ?? null,
      customAssociation: association.customAssociation ?? null,
    };
    const existing = await tx.exchangeRoom.findUnique({
      where: { demoKey },
      select: {
        id: true,
        createdAt: true,
        endsAt: true,
        schoolId: true,
        hostId: true,
      },
    });
    if (
      existing &&
      (existing.schoolId !== schoolId || existing.hostId !== hostId)
    )
      throw new Error("Unexpected owner of demo fixture " + demoKey);

    const replies = comments[schoolId][suffix];
    const room =
      existing ??
      (await tx.exchangeRoom.create({
        data: {
          ...fields,
          body: "",
          schoolId,
          hostId,
          demoKey,
          createdAt,
          endsAt,
          durationMinutes,
          voiceEnabled: !archived,
          comments: {
            create: replies.map((text, i) => ({
              authorId: i === 0 ? authorId : hostId,
              body: text,
              createdAt: new Date(+createdAt + (i + 1) * 60000),
            })),
          },
        },
      }));
    if (existing) {
      // V1 always inserted this exact pair before other replies. Old live templates may
      // have had their publication time refreshed, but both reply timestamps stayed fixed.
      const candidates = await tx.exchangeComment.findMany({
        where: { roomId: room.id },
        orderBy: { id: "asc" },
        take: 2,
      });
      const first = candidates[0],
        second = candidates[1];
      const renewedPair =
        first?.body === copy.question &&
        first.authorId === authorId &&
        second?.body === copy.reply &&
        second.authorId === hostId &&
        +second.createdAt - +first.createdAt === 60000 &&
        +second.createdAt < +existing.createdAt;
      for (const [i, legacyText] of [copy.question, copy.reply].entries()) {
        const author = i === 0 ? authorId : hostId;
        const candidate = candidates.find(
          (c) =>
            c.authorId === author &&
            c.body === legacyText &&
            (renewedPair ||
              +c.createdAt === +existing.createdAt + (i + 1) * 60000),
        );
        if (!candidate) continue;
        if (replies[i])
          await tx.exchangeComment.update({
            where: { id: candidate.id },
            data: { body: replies[i] },
          });
        else await tx.exchangeComment.delete({ where: { id: candidate.id } });
      }
    }

    const images =
      suffix === "workshop"
        ? ["field"]
        : suffix === "notes"
          ? ["field", "proof"]
          : [];
    for (const tag of images) {
      const filename =
        "demo-room-" + schoolId + "-" + suffix + "-" + tag + ".webp";
      await copyFixture("exchange-" + stem + "-" + tag + ".webp", filename);
      const data = {
        name: reference + (tag === "field" ? "记录" : "对照") + ".webp",
        kind: "image",
        filename,
      };
      // Preserve existing IDs (and inline positions) of the exact V1 seed attachment.
      if (suffix === "notes" && tag === "field") {
        const legacySource =
          schoolId === 2 ? "math-modeling.webp" : "campus-design.webp";
        await tx.exchangeMedia.updateMany({
          where: {
            roomId: room.id,
            filename: "demo-room-" + schoolId + "-" + legacySource,
            kind: "image",
            name: "工作坊参考图.webp",
          },
          data,
        });
      }
      if (
        !(await tx.exchangeMedia.findFirst({
          where: { roomId: room.id, filename },
          select: { id: true },
        }))
      )
        await tx.exchangeMedia.create({ data: { roomId: room.id, ...data } });
    }
    if (images.length) {
      const files = await tx.exchangeMedia.findMany({
        where: { roomId: room.id },
        orderBy: { id: "asc" },
        select: { filename: true },
      });
      for (const tag of images) {
        const pos =
          files.findIndex(
            (f) =>
              f.filename ===
              "demo-room-" + schoolId + "-" + suffix + "-" + tag + ".webp",
          ) + 1;
        body = body.replace("{" + tag + "}", "[[media:" + pos + "]]");
      }
    }
    const refresh = existing && !archived && +existing.endsAt <= now;
    await tx.exchangeRoom.update({
      where: { id: room.id },
      data: {
        ...fields,
        body,
        ...(refresh
          ? {
              createdAt,
              endsAt,
              durationMinutes,
              speakerId: null,
              voiceEnabled: true,
              requests: { deleteMany: {} },
            }
          : {}),
      },
    });
    return room.id;
  }
  const activity = await sample(
    "workshop",
    copy.activity,
    `## 本次工作坊\n请带来${copy.example}，用一分钟介绍希望解决的问题。\n\n{field}\n\n**现场流程**\n- 展示准备好的样例\n- 两人交换反馈\n- 对照前后差异\n\n欢迎提前报名，在留言里告诉大家你最想讨论哪一步。`,
    { competitionId },
  );
  await sample(
    "discussion",
    copy.discussion,
    `围绕「${copy.topic}」，我们准备了一个开放问题。\n\n${copy.question}\n\n可以带着自己的观察来工作坊继续讨论。`,
    { activityId: activity },
  );
  await sample(
    "notes",
    copy.archive,
    `## 交流笔记\n先看${reference}的对照结果。\n\n{proof}\n\n再回看最初的记录，找出变化从哪一步开始。\n\n{field}\n\n欢迎在留言里补充你的判断。`,
    { customAssociation: copy.topic + "交流笔记" },
  );
  await sample(
    "showcase",
    copy.topic + "成果分享 · 周末小展",
    `上次活动中，大家分别展示了自己的${copy.example}。如果你错过了现场，欢迎在这里留下想请教的问题。`,
    {},
  );
}
