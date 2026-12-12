import "dotenv/config";
import "reflect-metadata";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { PrismaClient, type Prisma } from "@prisma/client";
import type { AuthRequest } from "../src/auth";
import { ExchangeService } from "../src/exchange.service";
import type { PrismaService } from "../src/prisma.service";
import { exchangeMediaRoot } from "../src/exchange-media";
import { seedExchangeRooms } from "../src/seed-exchanges";

const db = new PrismaClient();
const rollback = new Error("rollback seed test");
const prefix = "exchange-demo-v1-1-";
async function check(tx: Prisma.TransactionClient) {
  const users = new Map(
    (
      await tx.user.findMany({
        where: { schoolId: 1, sharedDemo: true },
        select: { studentId: true, id: true },
      })
    ).map((u) => [u.studentId, u.id]),
  );
  const hostId = users.get("20250003")!,
    authorId = users.get("20250002")!;
  assert.ok(
    hostId && authorId,
    "Seed demo accounts before starting this check",
  );
  const event = await tx.competition.findFirstOrThrow({
    where: {
      name: "校园数字文化创意设计赛",
      schoolId: 1,
      status: "APPROVED",
      poster: { not: null },
    },
  });
  // Stage a fresh V1 fixture set inside this rollback-only transaction. The previously
  // seeded rows keep all their contents, including attachments and participant records.
  const run = randomUUID();
  const existing = await tx.exchangeRoom.findMany({
    where: { schoolId: 1, demoKey: { startsWith: prefix } },
    select: { id: true },
  });
  for (const row of existing) {
    await tx.exchangeRoom.update({
      where: { id: row.id },
      data: { demoKey: "test-" + run + "-" + row.id },
    });
    const assets = await tx.exchangeMedia.findMany({
      where: { roomId: row.id, filename: { startsWith: "demo-room-1-" } },
      select: { id: true },
    });
    for (const asset of assets)
      await tx.exchangeMedia.update({
        where: { id: asset.id },
        data: { filename: "test-" + run + "-" + asset.id + ".webp" },
      });
  }
  const createdAt = new Date(Date.now() - 48 * 3600000);
  const legacy = [
    "打印成 A3 后，远处还能看清主标题吗？",
    "我把标题字号放大了一档，准备贴到三米外再看一次。",
  ];
  async function old(suffix: string) {
    return tx.exchangeRoom.create({
      data: {
        schoolId: 1,
        hostId,
        title: "旧样板",
        body: "旧正文",
        createdAt,
        endsAt: new Date(+createdAt + 90 * 60000),
        durationMinutes: 90,
        demoKey: prefix + suffix,
        comments: {
          create: legacy.map((body, i) => ({
            body,
            authorId: i === 0 ? authorId : hostId,
            createdAt: new Date(+createdAt + (i + 1) * 60000),
          })),
        },
      },
    });
  }
  const notes = await old("notes");
  const showcase = await old("showcase");
  const oldAsset = await tx.exchangeMedia.create({
    data: {
      roomId: notes.id,
      filename: "demo-room-1-campus-design.webp",
      kind: "image",
      name: "工作坊参考图.webp",
    },
  });
  const ownUpload = await tx.exchangeMedia.create({
    data: {
      roomId: notes.id,
      filename: run + ".webp",
      name: "我的附件.webp",
      kind: "image",
    },
  });
  const realReply = await tx.exchangeComment.create({
    data: { roomId: showcase.id, authorId, body: legacy[0] },
  });
  await tx.exchangeRegistration.create({
    data: { roomId: showcase.id, userId: authorId },
  });
  const service = new ExchangeService(tx as unknown as PrismaService);
  const room = (id: number) =>
    service.detail({ schoolId: 1 } as AuthRequest, id);
  const getId = async (suffix: string) =>
    (
      await tx.exchangeRoom.findUniqueOrThrow({
        where: { demoKey: prefix + suffix },
        select: { id: true },
      })
    ).id;
  const snapshot = () =>
    tx.exchangeRoom.findMany({
      where: { demoKey: { startsWith: prefix } },
      orderBy: { id: "asc" },
      include: {
        media: { orderBy: { id: "asc" } },
        comments: { orderBy: { id: "asc" } },
        registrations: true,
      },
    });
  await seedExchangeRooms(tx, 1, users, event.id);
  const before = await snapshot();
  await seedExchangeRooms(tx, 1, users, event.id);
  assert.deepEqual(await snapshot(), before);
  const workshop = await room(await getId("workshop")),
    discussion = await room(await getId("discussion"));
  assert.equal(workshop.association.id, event.id);
  assert.equal(workshop.coverUrl, event.poster);
  assert.ok(workshop.media.some((m) => m.kind === "image"));
  assert.equal(discussion.association.id, workshop.id);
  assert.equal(discussion.coverUrl, event.poster);
  assert.equal(discussion.media.length, 0);
  const archived = await room(notes.id);
  assert.equal(archived.association.type, "custom");
  assert.equal(archived.media[0].id, oldAsset.id);
  assert.equal(archived.media[1].id, ownUpload.id);
  assert.equal(archived.media[1].name, "我的附件.webp");
  assert.match(archived.body, /\[\[media:3\]\][\s\S]*\[\[media:1\]\]/);
  assert.equal(archived.coverUrl, archived.media[2].url);
  const filename = (
    await tx.exchangeMedia.findUniqueOrThrow({
      where: { id: archived.media[2].id },
    })
  ).filename;
  const proof = await readFile(join(exchangeMediaRoot, filename));
  assert.notDeepEqual(
    proof,
    await readFile(join(__dirname, "../prisma/posters/campus-design.webp")),
  );
  assert.deepEqual(
    proof,
    await readFile(
      join(__dirname, "../prisma/posters/exchange-ink-proof.webp"),
    ),
  );
  const free = await room(showcase.id);
  assert.equal(free.association.type, "none");
  assert.equal(free.coverUrl, null);
  assert.deepEqual(
    free.comments.map((c) => c.id),
    [realReply.id],
  );
  assert.equal(free.registrationCount, 1);
  const all = [
    ...workshop.comments,
    ...discussion.comments,
    ...archived.comments,
  ].map((c) => c.body);
  assert.equal(new Set(all).size, all.length);
  assert.ok(!all.some((body) => legacy.includes(body)));
  // Out-of-range and non-image tokens should not outrank a valid inline image.
  await tx.exchangeMedia.create({
    data: {
      roomId: notes.id,
      kind: "file",
      name: "笔记.txt",
      filename: run + ".bin",
    },
  });
  await tx.exchangeRoom.update({
    where: { id: notes.id },
    data: { body: "[[media:99]] [[media:4]] [[media:2]]" },
  });
  assert.equal((await room(notes.id)).coverUrl, archived.media[1].url);
  await tx.exchangeRoom.update({
    where: { id: notes.id },
    data: { body: "旧版正文，无内联标记" },
  });
  assert.equal((await room(notes.id)).coverUrl, archived.media[0].url);
  throw rollback;
}
db.$transaction(check, { timeout: 60000 })
  .then(
    () => {
      throw Error("Missing rollback");
    },
    (error) => {
      if (error !== rollback) throw error;
      console.log(
        "PASS tagged seed upgrade, user data preservation, repeatability and cover selection",
      );
    },
  )
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
