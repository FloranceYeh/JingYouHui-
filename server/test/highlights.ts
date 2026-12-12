import "dotenv/config";
import assert from "node:assert/strict";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { eventHeat, windowStart } from "../src/highlight-rules";

const db = new PrismaClient();
const origin = process.env.TEST_API_URL ?? "http://127.0.0.1:3000/api";
const schoolIds: number[] = [];
async function request(
  path: string,
  token?: string,
  method = "GET",
  body?: unknown,
  schoolId?: number,
  status?: number,
) {
  const response = await fetch(origin + path, {
    method,
    headers: {
      ...(token ? { Authorization: "Bearer " + token } : {}),
      ...(schoolId ? { "X-School-Id": String(schoolId) } : {}),
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const result = await response.json();
  if (status !== undefined)
    assert.equal(response.status, status, path + " " + JSON.stringify(result));
  else assert.ok(response.ok, path + " " + JSON.stringify(result));
  return result;
}

async function test() {
  assert.equal(
    windowStart("1m", new Date("2024-03-31T06:00:00Z"))?.toISOString(),
    "2024-02-29T06:00:00.000Z",
  );
  assert.deepEqual(
    [
      ...eventHeat([
        { competitionId: 1, userId: 1, kind: "FOLLOW" },
        { competitionId: 1, userId: 1, kind: "DISCUSSION" },
        { competitionId: 1, userId: 2, kind: "JOIN" },
        { competitionId: 2, userId: 1, kind: "VIEW" },
      ]),
    ],
    [
      [1, 12],
      [2, 1],
    ],
  );
  for (const label of ["home", "away"])
    schoolIds.push(
      (
        await db.school.create({
          data: { name: "highlights-" + label + "-" + randomUUID() },
        })
      ).id,
    );
  const [home, away] = schoolIds;
  const accounts = [];
  for (let i = 0; i < 16; i++) {
    const token = randomBytes(32).toString("hex");
    const user = await db.user.create({
      data: {
        schoolId: i === 15 ? away : home,
        role: i === 14 ? "SUPER_ADMIN" : "STUDENT",
        studentId: String(i),
        passwordHash: "unused",
        name: "Participant " + i,
        college: i === 0 ? "Arts" : "Science",
        major: "Test",
        grade: "2026",
        sessions: {
          create: {
            tokenHash: createHash("sha256").update(token).digest("hex"),
            expiresAt: new Date(Date.now() + 3600000),
          },
        },
      },
    });
    accounts.push({ ...user, token });
  }
  const target = accounts[0],
    outside = accounts[15];
  const day = 86400000;
  const data = {
    schoolId: home,
    name: "School Challenge",
    organizer: "School",
    status: "APPROVED" as const,
    level: "SCHOOL" as const,
    type: "PROGRAMMING",
    signEnd: new Date(Date.now() + 40 * day),
    contestStart: new Date(Date.now() + 45 * day),
    description: "A campus competition",
    submitterId: target.id,
  };
  const event = await db.competition.create({ data });
  const team = await db.team.create({
    data: {
      competitionId: event.id,
      name: "Crew",
      leaderId: target.id,
      maxMember: 7,
      members: { create: accounts.slice(0, 5).map((u) => ({ userId: u.id })) },
      recruit: { create: { reviewStatus: "APPROVED" } },
    },
  });
  const like = "/highlights/people/" + target.id + "/like",
    profile = "/users/" + target.id;
  const score = async () =>
    (await request(profile, undefined, "GET", undefined, home)).popularity;
  for (const actor of accounts.slice(1, 15))
    await request(like, actor.token, "PUT");
  assert.equal(await score(), 18);
  await Promise.all([
    request(like, accounts[1].token, "PUT"),
    request(like, accounts[1].token, "PUT"),
  ]);
  assert.equal(await score(), 18);
  await request(like, target.token, "PUT", undefined, undefined, 409);
  await request(like, undefined, "PUT", undefined, home, 401);
  await request(like, outside.token, "PUT", undefined, undefined, 404);
  await request(profile, undefined, "GET", undefined, away, 404);
  await request("/teams/" + team.id + "/quit", accounts[1].token, "POST");
  assert.equal(await score(), 18);
  await request(like, accounts[1].token, "DELETE");
  assert.equal(await score(), 16);
  await request(like, accounts[1].token, "PUT");
  assert.equal(await score(), 17);
  const people = "/highlights/people";
  assert.equal((await request(people, target.token)).items[0].id, target.id);
  assert.equal(
    (await request(people + "?college=Arts", target.token)).total,
    1,
  );
  assert.equal(
    (await request(people + "?keyword=Participant", outside.token)).total,
    1,
  );
  await request(people, target.token, "GET", undefined, away, 403);

  const base = "/highlights/events",
    detail = base + "/" + event.id,
    observer = accounts[1].token;
  const rank = async (query = "") =>
    (await request(base + query, target.token)).items[0];
  assert.equal((await rank()).poster, null);
  const poster = "/uploads/demo/math-modeling.webp";
  await db.competition.update({ where: { id: event.id }, data: { poster } });
  assert.equal((await rank()).poster, poster);
  assert.equal((await rank("?window=all")).poster, poster);
  await request(detail + "/view", observer, "POST");
  await request(detail + "/view", observer, "POST");
  assert.equal((await rank()).heat, 1);
  const comments = "/competitions/" + event.id + "/comments";
  for (const body of ["Hello", "Great event"])
    await request(comments, observer, "POST", { body });
  assert.equal((await rank()).heat, 3);
  assert.equal(
    (await request(comments, undefined, "GET", undefined, home))
      .items.length,
    2,
  );
  await request(
    comments,
    outside.token,
    "POST",
    { body: "wrong school" },
    undefined,
    404,
  );
  await request(comments, undefined, "GET", undefined, away, 404);
  await request(
    detail + "/view",
    outside.token,
    "POST",
    undefined,
    undefined,
    404,
  );
  const follow = "/competitions/" + event.id + "/follow";
  for (const method of ["PUT", "PUT", "DELETE", "PUT"])
    await request(follow, observer, method);
  assert.equal((await rank()).heat, 4);
  const applicationData = {
    teamId: team.id,
    intro: "I would like to join.",
    contact: "school mailbox",
  };
  const app = await request("/applications", observer, "POST", applicationData);
  await request(
    "/applications",
    observer,
    "POST",
    applicationData,
    undefined,
    409,
  );
  assert.equal((await rank()).heat, 6);
  assert.equal((await rank()).applicants, 1);
  await request("/applications/" + app.id, target.token, "PATCH", {
    status: "ACCEPTED",
  });
  assert.equal((await rank()).heat, 8);
  await request("/teams/" + team.id + "/quit", observer, "POST");
  await request(detail + "/view", accounts[2].token, "POST");
  assert.equal((await rank()).heat, 9);
  assert.equal((await rank()).recruitingTeams, 1);
  for (const [days, user] of [
    [8, 3],
    [18, 4],
    [42, 5],
    [77, 6],
  ]) {
    await db.competitionActivity.create({
      data: {
        kind: "FOLLOW",
        competitionId: event.id,
        userId: accounts[user].id,
        createdAt: new Date(Date.now() - days * day),
      },
    });
  }
  await db.competitionActivity.create({
    data: {
      kind: "FOLLOW",
      competitionId: event.id,
      userId: accounts[7].id,
      createdAt: null,
    },
  });
  for (const [window, expected] of [
    ["7d", 9],
    ["14d", 13],
    ["1m", 17],
    ["2m", 21],
    ["all", 29],
  ])
    assert.equal((await rank("?window=" + window)).heat, expected);
  assert.equal((await rank()).heat, 13);
  for (const window of ["all", "14d"]) {
    for (const filter of ["level=NATIONAL", "type=DESIGN", "keyword=missing"])
      assert.equal(
        (await request(base + "?window=" + window + "&" + filter, target.token))
          .total,
        0,
      );
    assert.equal(
      (
        await rank(
          "?level=SCHOOL&type=PROGRAMMING&keyword=Challenge&window=" + window,
        )
      ).id,
      event.id,
    );
  }
  await db.competition.update({
    where: { id: event.id },
    data: { signEnd: new Date(Date.now() - day) },
  });
  assert.equal((await rank()).closed, true);
  assert.equal((await rank()).recruitingTeams, 0);
  assert.equal(
    (
      await request(
        base + "?keyword=Challenge",
        undefined,
        "GET",
        undefined,
        away,
      )
    ).total,
    0,
  );
  await request(
    "/competitions/" + event.id + "?scope=campus",
    outside.token,
    "GET",
    undefined,
    undefined,
    404,
  );
  const site = accounts[14].token;
  assert.equal((await request(people, site, "GET", undefined, away)).total, 15);
  assert.equal(
    (await request(base, site, "GET", undefined, away)).items[0].id,
    event.id,
  );
  assert.equal(
    (await request(profile + "?scope=campus", site, "GET", undefined, away)).id,
    target.id,
  );
  await request(
    "/users/" + outside.id + "?scope=campus",
    site,
    "GET",
    undefined,
    away,
    404,
  );
  await request("/users/" + outside.id, site, "GET", undefined, away, 200);
  await request(
    "/competitions/" + event.id + "?scope=campus",
    site,
    "GET",
    undefined,
    away,
    200,
  );
  console.log(
    "Highlights integration passed: likes, snapshot, ranking, windows, verified actions, filters and school isolation.",
  );
}

async function cleanup() {
  const users = { schoolId: { in: schoolIds } };
  const teams = { competition: users };
  await db.$transaction([
    db.message.deleteMany({ where: { user: users } }),
    db.application.deleteMany({ where: { team: teams } }),
    db.recruit.deleteMany({ where: { team: teams } }),
    db.teamMember.deleteMany({ where: { team: teams } }),
    db.team.deleteMany({ where: teams }),
    db.competition.deleteMany({ where: users }),
    db.user.deleteMany({ where: users }),
    db.school.deleteMany({ where: { id: { in: schoolIds } } }),
  ]);
}
test()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    try {
      await cleanup();
    } finally {
      await db.$disconnect();
    }
  });
