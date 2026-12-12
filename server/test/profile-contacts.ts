import assert from "node:assert/strict";

type Request = (
  path: string,
  token?: string,
  method?: string,
  body?: unknown,
  schoolId?: number,
) => Promise<{ status: number; data: Record<string, unknown> }>;

export async function checkProfileContacts(
  request: Request,
  token: string,
  userId: number,
  adminToken: string,
) {
  const path = `/users/${userId}`;
  const initial = await request(path);
  assert.equal(initial.data.contactMethods, null);
  const { name, college, major, grade, skillTags } = initial.data;
  const basic = { name, college, major, grade, skillTags };
  const edit = (contactMethods: unknown) =>
    request("/users/profile", token, "PATCH", { ...basic, contactMethods });
  const contacts = [
    { type: "phone", value: "+86 138 0000 0000" },
    { type: "qq", value: "12345678" },
    { type: "wechat", value: "campus_team" },
    { type: "github", value: "campus-code" },
    { type: "custom", label: "矩阵账号", value: "@team:example.org" },
  ];
  const saved = await edit([
    ...contacts.slice(0, -1),
    { type: "custom", label: " 矩阵账号 ", value: " @team:example.org " },
  ]);
  assert.equal(saved.status, 200);
  assert.deepEqual(saved.data.contactMethods, contacts);
  assert.deepEqual(
    (await request("/auth/me", token)).data.contactMethods,
    contacts,
  );

  // Older clients save the basic form without the contacts field.
  assert.equal(
    (await request("/users/profile", token, "PATCH", basic)).status,
    200,
  );
  const published = (await request(path)).data;
  assert.deepEqual(published.contactMethods, contacts);
  for (const field of [
    "studentId",
    "passwordHash",
    "contact",
    "teamworkAnswer",
  ]) {
    assert.equal(published[field], undefined);
  }
  assert.equal(
    (await request(path, undefined, "GET", undefined, 2)).status,
    404,
  );
  assert.equal(
    (
      await request("/users/profile", undefined, "PATCH", {
        ...basic,
        contactMethods: [],
      })
    ).status,
    401,
  );
  assert.equal(
    (
      await request(`/admin/users/${userId}`, adminToken, "PATCH", {
        ...basic,
        contactMethods: [],
      })
    ).status,
    400,
  );
  for (const invalid of [
    null,
    {},
    [null],
    Array(13).fill(contacts[0]),
    [{ type: "unrecognized", value: "value" }],
    [{ type: "wechat", value: "  " }],
    [{ type: "github", value: "a".repeat(161) }],
    [{ type: "qq", value: "line\nbreak" }],
    [{ type: "custom", value: "value" }],
    [{ type: "custom", label: "a".repeat(31), value: "value" }],
    [{ type: "phone", value: "1234567", studentId: "private" }],
  ]) {
    assert.equal((await edit(invalid)).status, 400);
  }
  assert.deepEqual((await request(path)).data.contactMethods, contacts);
  const changed = [{ ...contacts[0], value: "010-12345678" }];
  assert.equal((await edit(changed)).status, 200);
  assert.deepEqual((await request(path)).data.contactMethods, changed);
  assert.equal((await edit([])).status, 200);
  assert.deepEqual((await request(path)).data.contactMethods, []);
}
