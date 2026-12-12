import assert from "node:assert/strict";
import { readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import type { PrismaClient } from "@prisma/client";
import sharp from "sharp";

type Login = { token: string; user: { id: number } };
export async function checkExchanges(
  origin: string,
  db: PrismaClient,
  host: Login,
  a: Login,
  b: Login,
  foreign: Login,
  superAdmin: Login,
) {
  const title = "交流回归 " + Date.now();
  const auth = (user?: Login, schoolId?: number) => ({
    ...(user ? { Authorization: "Bearer " + user.token } : {}),
    ...(schoolId !== undefined ? { "X-School-Id": String(schoolId) } : {}),
  });
  const call = (
    path: string,
    user?: Login,
    method = "GET",
    body?: unknown,
    schoolId?: number,
  ) =>
    fetch(origin + "/exchanges" + path, {
      method,
      headers: {
        ...auth(user, schoolId),
        ...(body && !(body instanceof FormData)
          ? { "Content-Type": "application/json" }
          : {}),
      },
      body:
        body instanceof FormData
          ? body
          : body === undefined
            ? undefined
            : JSON.stringify(body),
    });
  const status = async (response: Promise<Response>, expected: number) => {
    const res = await response;
    assert.equal(res.status, expected, res.url + " " + (await res.text()));
  };
  const json = async (response: Promise<Response>) => {
    const res = await response;
    const data = await res.json();
    assert.ok(res.ok, res.url + " " + JSON.stringify(data));
    return data;
  };
  const clip = new Uint8Array(
    await readFile(join(__dirname, "fixtures", "exchange.mp4")),
  );
  const audio = new Uint8Array(
    await readFile(join(__dirname, "fixtures", "exchange.webm")),
  );
  const picture = new Uint8Array(
    await sharp({
      create: { width: 12, height: 12, channels: 3, background: "blue" },
    })
      .png()
      .toBuffer(),
  );
  const form = new FormData();
  form.set("title", title);
  form.set("body", "图文视频测试");
  form.set("voiceEnabled", "true");
  form.set("durationMinutes", "60");
  form.append(
    "media",
    new Blob([picture], { type: "image/png" }),
    "picture.png",
  );
  form.append("media", new Blob([clip], { type: "video/mp4" }), "sample.mp4");
  await status(call("", undefined, "POST", form, 1), 401);
  const invalid = new FormData();
  invalid.set("title", title);
  invalid.set("durationMinutes", "30");
  invalid.append(
    "media",
    new Blob(["invalid"], { type: "video/mp4" }),
    "fake.mp4",
  );
  await status(call("", host, "POST", invalid), 400);
  await status(call("", host, "POST", form, 2), 403);
  const created = await json(call("", host, "POST", form));
  const room = "/" + created.id;
  const paths = await db.exchangeMedia.findMany({
    where: { roomId: created.id },
  });
  const send = (user: Login) => {
    const f = new FormData();
    f.set("audio", new Blob([audio], { type: "audio/webm" }), "audio.webm");
    return call(room + "/audio", user, "POST", f);
  };
  const extraRooms: number[] = [];
  try {
    assert.equal(created.roomType, "free");
    assert.equal(created.association.type, "none");
    assert.equal(created.coverUrl, created.media[0].url);
    await status(call(room + "/registration", a, "PUT"), 400);
    const ownEvent = await db.competition.findFirstOrThrow({
      where: { schoolId: 1, status: "APPROVED", poster: { not: null } },
    });
    const foreignEvent = await db.competition.findFirstOrThrow({
      where: { schoolId: 2, status: "APPROVED" },
    });
    const related = await json(
      call("/associations?q=" + encodeURIComponent(ownEvent.name), host),
    );
    assert.ok(
      related.items.some(
        (x: { type: string; id: number }) =>
          x.type === "competition" && x.id === ownEvent.id,
      ),
    );
    await status(
      call(room, host, "PATCH", {
        associationType: "competition",
        associationId: foreignEvent.id,
      }),
      404,
    );
    await status(call(room, a, "PATCH", { roomType: "activity" }), 403);
    await status(
      call(room, host, "PATCH", {
        roomType: "activity",
        associationType: "competition",
        associationId: ownEvent.id,
      }),
      200,
    );
    assert.equal((await json(call(room, host))).coverUrl, ownEvent.poster);
    const signup = room + "/registration";
    await status(call(signup, undefined, "PUT", undefined, 1), 401);
    await status(call(signup, foreign, "PUT"), 404);
    await Promise.all([
      status(call(signup, a, "PUT"), 200),
      status(call(signup, a, "PUT"), 200),
    ]);
    const enrolled = await json(call(room, a));
    assert.equal(enrolled.registered, true);
    assert.equal(enrolled.registrationCount, 1);
    assert.equal((await json(call(room, b))).registered, false);
    const inbox = await json(
      fetch(origin + "/messages?pageSize=50", { headers: auth(a) }),
    );
    assert.equal(
      inbox.items.filter(
        (m: { targetType: string; relatedId: number }) =>
          m.targetType === "EXCHANGE" && m.relatedId === created.id,
      ).length,
      1,
    );
    const followUp = new FormData();
    followUp.set("durationMinutes", "15");
    followUp.set("title", "工作坊笔记");
    followUp.set("associationType", "activity");
    followUp.set("associationId", String(created.id));
    followUp.set("body", "记录：[[media:1]]");
    followUp.append(
      "media",
      new Blob(["workshop notes"], { type: "text/plain" }),
      "工作坊记录.txt",
    );
    const note = await json(call("", host, "POST", followUp));
    extraRooms.push(note.id);
    assert.equal(note.coverUrl, ownEvent.poster);
    assert.equal(note.association.id, created.id);
    assert.equal(note.media[0].name, "工作坊记录.txt");
    const documentPath = "/" + note.id + "/media/" + note.media[0].id;
    await status(call(documentPath, foreign), 404);
    const attachment = await call(documentPath, a);
    assert.match(
      attachment.headers.get("content-disposition") ?? "",
      /^attachment/,
    );
    assert.equal(await attachment.text(), "workshop notes");
    await status(
      call("/" + note.id, host, "PATCH", {
        associationType: "custom",
        associationLabel: "文创交流札记",
      }),
      200,
    );
    const results = await json(
      call("?q=" + encodeURIComponent("文创交流札记"), b),
    );
    assert.ok(results.items.some((x: { id: number }) => x.id === note.id));
    await status(
      call("/" + note.id, host, "PATCH", { associationType: "none" }),
      200,
    );
    assert.equal(
      (await json(call("/" + note.id, host))).association.type,
      "none",
    );
    await status(
      call(room, host, "PATCH", {
        associationType: "activity",
        associationId: created.id,
      }),
      404,
    );
    assert.equal(created.status, "live");
    assert.equal(created.host.id, host.user.id);
    assert.equal(
      (
        await json(
          call(
            "?status=live&q=" + encodeURIComponent(title),
            undefined,
            "GET",
            undefined,
            1,
          ),
        )
      ).total,
      1,
    );
    assert.equal(
      (await json(call("?q=" + encodeURIComponent(title), foreign))).total,
      0,
    );
    await status(call("", superAdmin, "GET", undefined, 2), 403);
    await status(call(room, foreign), 404);
    await status(call(room, undefined), 400);
    await status(call(room, undefined, "GET", undefined, 2), 404);
    await status(call(room, a, "PATCH", { voiceEnabled: false }), 403);
    await status(call(room, host, "PATCH", { durationMinutes: 30 }), 200);
    const edited = await json(call(room, undefined, "GET", undefined, 1));
    assert.equal(
      Date.parse(edited.endsAt) - Date.parse(created.createdAt),
      30 * 60000,
    );
    assert.deepEqual(
      edited.media.map((m: { kind: string }) => m.kind),
      ["image", "video"],
    );
    for (const media of edited.media) {
      const path = room + "/media/" + media.id;
      await status(call(path, foreign), 404);
      await status(call(path, foreign, "GET", undefined, 1), 403);
      await status(call(path, undefined, "GET", undefined, 2), 404);
      await status(call(path, undefined), 400);
      const res = await call(path, undefined, "GET", undefined, 1);
      assert.equal(res.headers.get("cache-control"), "private, no-store");
      assert.equal(
        res.headers.get("content-type"),
        media.kind === "image" ? "image/webp" : "video/mp4",
      );
      if (media.kind === "video") {
        assert.deepEqual(new Uint8Array(await res.arrayBuffer()), clip);
        const part = await fetch(new URL(media.url, origin), {
          headers: { ...auth(host), Range: "bytes=4-11" },
        });
        assert.equal(part.status, 206);
        assert.deepEqual(
          new Uint8Array(await part.arrayBuffer()),
          clip.slice(4, 12),
        );
      }
    }
    for (const media of paths)
      await status(fetch(new URL("/uploads/" + media.filename, origin)), 404);
    await status(
      call(room + "/comments", undefined, "POST", { body: "test" }, 1),
      401,
    );
    await status(
      call(room + "/comments", foreign, "POST", { body: "test" }),
      404,
    );
    await status(
      call(room + "/comments", a, "POST", { body: "直播留言" }),
      201,
    );
    await status(
      call(room + "/mic/request", undefined, "POST", undefined, 1),
      401,
    );
    await status(call(room + "/mic/request", foreign, "POST"), 404);
    await status(send(foreign), 404);
    await status(send(a), 403);
    await status(call(room + "/audio", foreign), 404);
    await status(call(room + "/audio", undefined, "GET", undefined, 2), 404);
    for (const user of [a, b])
      await status(call(room + "/mic/request", user, "POST"), 201);
    assert.equal((await json(call(room, a))).requests.length, 0);
    assert.equal((await json(call(room, a))).requested, true);
    assert.equal((await json(call(room, host))).requests.length, 2);
    await status(call(room + "/mic/" + a.user.id + "/approve", a, "POST"), 403);
    const approvals = await Promise.all(
      [a, b].map((u) =>
        call(room + "/mic/" + u.user.id + "/approve", host, "POST"),
      ),
    );
    assert.deepEqual(approvals.map((r) => r.status).sort(), [201, 409]);
    const guest = approvals[0].ok ? a : b;
    const other = guest === a ? b : a;
    assert.equal((await json(call(room, host))).speaker.id, guest.user.id);
    await status(send(other), 403);
    const cursor = (
      await json(call(room + "/audio", undefined, "GET", undefined, 1))
    ).cursor;
    await status(send(host), 201);
    await status(send(guest), 201);
    const voices = await json(
      call(room + "/audio?after=" + cursor, undefined, "GET", undefined, 1),
    );
    assert.deepEqual(
      voices.chunks.map((c: { userId: number }) => c.userId),
      [host.user.id, guest.user.id],
    );
    assert.equal(voices.chunks[0].data, Buffer.from(audio).toString("base64"));
    await status(call(room + "/mic/" + guest.user.id, guest, "DELETE"), 200);
    await status(send(guest), 403);
    await status(call(room, host, "PATCH", { voiceEnabled: false }), 200);
    await status(call(room + "/audio", undefined, "GET", undefined, 1), 409);
    assert.equal((await json(call(room, host))).requests.length, 0);
    await status(call(room, host, "PATCH", { voiceEnabled: true }), 200);
    assert.equal(
      (await json(call(room + "/audio?after=0", host))).chunks.length,
      0,
    );
    await status(call(room + "/end", a, "POST"), 403);
    await status(call(room + "/end", host, "POST"), 201);
    assert.equal((await json(call(room, a))).status, "archived");
    await status(call(room, host, "PATCH", { durationMinutes: 60 }), 409);
    await status(send(host), 409);
    await status(call(room + "/mic/request", a, "POST"), 409);
    await status(
      call(room + "/comments", b, "POST", { body: "归档回复" }),
      201,
    );
    await status(call(room + "/registration", b, "PUT"), 409);
    const archived = await json(call(room, undefined, "GET", undefined, 1));
    assert.equal(archived.comments.length, 2);
    assert.equal(archived.media.length, 2);
    const hide = room + "/comments/" + archived.comments[0].id;
    await status(call(hide, foreign, "DELETE"), 404);
    for (const media of archived.media) {
      const response = await call(
        room + "/media/" + media.id,
        undefined,
        "GET",
        undefined,
        1,
      );
      assert.equal(response.status, 200);
      assert.ok((await response.arrayBuffer()).byteLength);
    }
    await status(call(hide, b, "DELETE"), 403);
    await status(call(hide, host, "DELETE"), 200);
    assert.deepEqual(
      (await json(call(room, b))).comments.map((c: { body: string }) => c.body),
      ["归档回复"],
    );
    assert.equal(
      (await json(call("?status=archived&q=" + encodeURIComponent(title), a)))
        .total,
      1,
    );
    // Simulate the scheduled deadline passing without explicitly closing the channel.
    await db.exchangeRoom.update({
      where: { id: created.id },
      data: {
        endsAt: new Date(Date.now() - 100),
        voiceEnabled: true,
        speakerId: a.user.id,
      },
    });
    const expired = await json(call(room, a));
    assert.equal(expired.voiceEnabled, false);
    assert.equal(expired.speaker, null);
    await status(call(room + "/audio", a), 409);
    await status(send(host), 409);
  } finally {
    const extraMedia = await db.exchangeMedia.findMany({
      where: { roomId: { in: extraRooms } },
    });
    await db.exchangeRoom.deleteMany({ where: { id: { in: extraRooms } } });
    await Promise.all(
      extraMedia.map((m) =>
        rm(join(process.cwd(), "private-exchange-media", m.filename), {
          force: true,
        }),
      ),
    );
    await db.exchangeRoom.delete({ where: { id: created.id } });
    await Promise.all(
      paths.map((p) =>
        rm(join(process.cwd(), "private-exchange-media", p.filename), {
          force: true,
        }),
      ),
    );
  }
}
