import assert from "node:assert/strict";

type Request = (
  path: string,
  token?: string,
  method?: string,
  body?: unknown,
  schoolId?: number,
) => Promise<{ status: number; data: any }>;

export async function checkCardComments(
  request: Request,
  {
    eventId,
    teamId,
    otherTeamId,
    author,
    foreignToken,
    peerToken,
  }: {
    eventId: number;
    teamId: number;
    otherTeamId: number;
    author: { token: string; user: { id: number; name: string } };
    foreignToken: string;
    peerToken: string;
  },
) {
  const eventPath = "/competitions/" + eventId + "/comments";
  const teamPath = "/teams/" + teamId + "/comments";
  const post = (path: string, body: string) =>
    request(path, author.token, "POST", { body });
  for (const path of [eventPath, teamPath]) {
    assert.deepEqual((await request(path)).data, {
      items: [],
      nextBefore: null,
    });
    assert.equal(
      (await request(path, undefined, "POST", { body: "Guest" })).status,
      401,
    );
    assert.equal((await request(path, foreignToken)).status, 404);
    assert.equal(
      (await request(path, undefined, "GET", undefined, 2)).status,
      404,
    );
    assert.equal(
      (await request(path, foreignToken, "POST", { body: "Wrong school" }))
        .status,
      404,
    );
    assert.equal((await post(path, "删除权限测试")).status, 201);
    const item = (await request(path)).data.items[0];
    const itemPath = path + "/" + item.id;
    assert.equal((await request(itemPath, undefined, "DELETE")).status, 401);
    assert.equal((await request(itemPath, peerToken, "DELETE")).status, 404);
    assert.equal((await request(itemPath, foreignToken, "DELETE")).status, 404);
    assert.equal((await request(itemPath, author.token, "DELETE")).status, 200);
    assert.deepEqual((await request(path)).data.items, []);
    assert.equal((await post(path, "   ")).status, 400);
    assert.equal((await post(path, "x".repeat(501))).status, 400);
    assert.equal(
      (
        await request(path, author.token, "POST", {
          body: "Spoofed",
          authorId: 1,
        })
      ).status,
      400,
    );
    assert.equal((await request(path + "?before=0")).status, 400);
  }

  const body = "赛".repeat(500);
  assert.equal((await post(teamPath, "  " + body + "  ")).status, 201);
  const teamComments = (await request(teamPath)).data.items;
  assert.equal(teamComments.length, 1);
  assert.equal(teamComments[0].body, body);
  const profile = await request("/users/" + author.user.id, author.token);
  assert.equal(profile.status, 200);
  assert.deepEqual(teamComments[0].author, {
    id: author.user.id,
    name: author.user.name,
    avatar: profile.data.avatar,
  });
  assert.deepEqual(
    (await request("/teams/" + otherTeamId + "/comments")).data.items,
    [],
  );
  assert.deepEqual((await request(eventPath)).data.items, []);

  for (let i = 0; i < 11; i++) {
    assert.equal((await post(eventPath, "Question " + i)).status, 201);
  }
  const first = (await request(eventPath)).data;
  assert.deepEqual(
    first.items.map((item: { body: string }) => item.body),
    Array.from({ length: 10 }, (_, index) => "Question " + (10 - index)),
  );
  assert.equal(first.nextBefore, first.items[9].id);
  // A new comment between pages must not move the previous page boundary.
  assert.equal((await post(eventPath, "New arrival")).status, 201);
  const second = (await request(eventPath + "?before=" + first.nextBefore))
    .data;
  assert.deepEqual(
    second.items.map((item: { body: string }) => item.body),
    ["Question 0"],
  );
  assert.equal(second.nextBefore, null);
  assert.deepEqual((await request(teamPath)).data.items, teamComments);
}
