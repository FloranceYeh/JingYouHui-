import assert from "node:assert/strict";

type Request = (
  path: string,
  token?: string,
  method?: string,
  body?: unknown,
  schoolId?: number,
) => Promise<{ status: number; data: Record<string, unknown> }>;

export async function checkProfilePortfolio(
  request: Request,
  token: string,
  userId: number,
  adminToken: string,
) {
  const path = `/users/${userId}`;
  const initial = await request(path);
  assert.equal(initial.status, 200);
  assert.equal(initial.data.achievements, null);
  assert.equal(initial.data.experience, null);
  const { name, college, major, grade, skillTags } = initial.data;
  const basic = { name, college, major, grade, skillTags };
  const achievements = "校赛一等奖\n共同完成校园作品展";
  const experience = "2025 年至今 · 实验室成员\n负责项目设计与测试";
  const update = { ...basic, achievements: ` ${achievements} `, experience };
  const ownEdit = await request("/users/profile", token, "PATCH", update);
  assert.equal(ownEdit.status, 200);
  assert.equal(ownEdit.data.achievements, achievements);
  assert.equal(ownEdit.data.experience, experience);
  assert.equal(
    (await request("/users/profile", undefined, "PATCH", update)).status,
    401,
  );
  assert.equal(
    (await request(`/admin/users/${userId}`, adminToken, "PATCH", update))
      .status,
    400,
  );
  assert.equal(
    (await request("/users/profile", token, "PATCH", basic)).status,
    200,
  );
  const publicProfile = await request(path);
  assert.equal(publicProfile.data.achievements, achievements);
  assert.equal(publicProfile.data.experience, experience);
  for (const field of [
    "competitionExperience",
    "teamworkAnswer",
    "studentId",
    "passwordHash",
  ]) {
    assert.equal(publicProfile.data[field], undefined);
  }
  assert.equal(
    (await request(path, undefined, "GET", undefined, 2)).status,
    404,
  );
  const me = await request("/auth/me", token);
  assert.equal(me.data.achievements, achievements);
  assert.equal(me.data.experience, experience);
  for (const field of ["achievements", "experience"]) {
    assert.equal(
      (
        await request("/users/profile", token, "PATCH", {
          ...basic,
          [field]: "x".repeat(5001),
        })
      ).status,
      400,
    );
  }
  const cleared = await request("/users/profile", token, "PATCH", {
    ...basic,
    achievements: "  ",
    experience: "",
  });
  assert.equal(cleared.status, 200);
  const afterClear = await request(path);
  assert.equal(afterClear.data.achievements, null);
  assert.equal(afterClear.data.experience, null);
}
