import "dotenv/config";
import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";
import * as argon2 from "argon2";

const db = new PrismaClient();
const origin = process.env.TEST_API_URL ?? "http://127.0.0.1:3000/api";
const createdUsers: number[] = [];
const createdEvents: number[] = [];
const suffix = String(Date.now());
const password = "Test@12345";

async function request(
  path: string,
  token?: string,
  method = "GET",
  body?: unknown,
) {
  const response = await fetch(origin + path, {
    method,
    headers: {
      ...(token ? { Authorization: "Bearer " + token } : {}),
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json();
  return { status: response.status, data };
}
async function ok(
  path: string,
  token?: string,
  method = "GET",
  body?: unknown,
) {
  const result = await request(path, token, method, body);
  assert.ok(result.status < 300, path + ": " + JSON.stringify(result));
  return result.data;
}
async function register(index: number) {
  const session = await ok("/auth/register", undefined, "POST", {
    studentId: suffix + index,
    password,
    name: "Test " + index,
    college: "Test College",
    major: "Test Major",
    grade: "2025",
    skillTags: ["Python"],
  });
  createdUsers.push(session.user.id);
  return session as { token: string; user: { id: number; role: string } };
}
const teamData = (competitionId: number, name: string, maxMember = 2) => ({
  competitionId,
  name,
  description: "Integration test",
  needMajor: [],
  needSkills: ["Python"],
  maxMember,
  requireText: "",
});

async function run() {
  const admin = await ok("/auth/login", undefined, "POST", {
    studentId: "20259999",
    password: "Demo@12345",
  });
  const [leader, otherLeader, applicant, rival] = await Promise.all([
    register(1),
    register(2),
    register(3),
    register(4),
  ]);
  const profile = await ok("/users/" + applicant.user.id);
  assert.equal(profile.studentId, undefined);
  assert.equal(profile.passwordHash, undefined);
  const stored = await db.user.findUniqueOrThrow({
    where: { id: applicant.user.id },
  });
  assert.ok(await argon2.verify(stored.passwordHash, password));
  assert.equal(applicant.user.role, "STUDENT");
  assert.equal(
    (await request("/admin/competitions", applicant.token)).status,
    403,
  );
  assert.equal((await request("/teams/my")).status, 401);
  const invalidProfile = await request(
    "/users/profile",
    applicant.token,
    "PATCH",
    {
      name: "Test",
      college: "Test",
      major: "Test",
      grade: "invalid",
      skillTags: [],
    },
  );
  assert.equal(invalidProfile.status, 400);
  assert.equal(invalidProfile.data.code, "validation.invalid");
  assert.equal(invalidProfile.data.issues[0].code, "validation.grade");
  const oversizedAvatar = new FormData();
  oversizedAvatar.append(
    "file",
    new Blob([new Uint8Array(2 * 1024 * 1024 + 1)], {
      type: "image/png",
    }),
    "oversized.png",
  );
  const uploadResponse = await fetch(origin + "/uploads/avatar", {
    method: "POST",
    headers: { Authorization: "Bearer " + applicant.token },
    body: oversizedAvatar,
  });
  assert.equal(uploadResponse.status, 413);
  assert.equal((await uploadResponse.json()).code, "errors.avatarTooLarge");
  assert.equal(
    (
      await request("/auth/register", undefined, "POST", {
        studentId: suffix + "5",
        password,
        name: "Test",
        college: "Test",
        major: "Test",
        grade: "2025",
        skillTags: [],
        role: "ADMIN",
      })
    ).status,
    400,
  );

  const event = await ok("/competitions", leader.token, "POST", {
    name: "Integration " + suffix,
    organizer: "Test",
    level: "SCHOOL",
    type: "PROGRAMMING",
    signEnd: new Date(Date.now() + 86400000).toISOString(),
    contestStart: new Date(Date.now() + 172800000).toISOString(),
    description: "Test",
  });
  createdEvents.push(event.id);
  assert.equal((await request("/competitions/" + event.id)).status, 404);
  assert.equal(
    (
      await request(
        "/teams",
        leader.token,
        "POST",
        teamData(event.id, "Pending"),
      )
    ).status,
    409,
  );
  await ok("/admin/competitions/" + event.id + "/audit", admin.token, "PATCH", {
    decision: "APPROVE",
  });
  await ok("/competitions/" + event.id);

  const [team, otherTeam] = await Promise.all([
    ok("/teams", leader.token, "POST", teamData(event.id, "One")),
    ok("/teams", otherLeader.token, "POST", teamData(event.id, "Two")),
  ]);
  assert.equal(team.members.length, 1);
  assert.equal(team.recruit.reviewStatus, "PENDING");
  assert.equal((await request("/teams/" + team.id)).status, 404);
  assert.equal(
    (
      await request("/applications", applicant.token, "POST", {
        teamId: team.id,
        intro: "Hello",
        contact: "test@example.com",
      })
    ).status,
    409,
  );
  for (const current of [team, otherTeam]) {
    await ok(
      "/admin/recruits/" + current.recruit.id + "/audit",
      admin.token,
      "PATCH",
      { decision: "APPROVE" },
    );
  }
  const filtered = await ok(
    "/teams?competitionId=" + event.id + "&skill=Python",
  );
  assert.equal(filtered.total, 2);
  const application = await ok("/applications", applicant.token, "POST", {
    teamId: team.id,
    intro: "Hello",
    advantage: "Python",
    contact: "private@example.com",
  });
  const rivalApplication = await ok("/applications", rival.token, "POST", {
    teamId: team.id,
    intro: "Hello",
    contact: "rival@example.com",
  });
  assert.equal(
    (
      await request("/applications", applicant.token, "POST", {
        teamId: team.id,
        intro: "Duplicate",
        contact: "private@example.com",
      })
    ).status,
    409,
  );
  assert.equal(
    (await request("/applications/team/" + team.id, rival.token)).status,
    403,
  );
  assert.equal(
    (
      await request(
        "/applications/" + application.id,
        otherLeader.token,
        "PATCH",
        { status: "ACCEPTED" },
      )
    ).status,
    403,
  );
  const results = await Promise.all([
    request("/applications/" + application.id, leader.token, "PATCH", {
      status: "ACCEPTED",
    }),
    request("/applications/" + rivalApplication.id, leader.token, "PATCH", {
      status: "ACCEPTED",
    }),
  ]);
  assert.deepEqual(results.map((result) => result.status).sort(), [200, 409]);
  const full = await ok("/teams/" + team.id, leader.token);
  assert.equal(full.members.length, 2);
  assert.equal(full.status, "FULL");
  assert.equal((await request("/teams/" + team.id)).status, 404);
  const winner = full.members.some(
    (member: { userId: number }) => member.userId === applicant.user.id,
  )
    ? applicant
    : rival;
  await ok("/teams/" + team.id + "/quit", winner.token, "POST");
  assert.equal((await ok("/teams/" + team.id)).status, "OPEN");

  // A user accepted simultaneously into different teams in one competition gets one membership.
  const applications = await Promise.all(
    [team, otherTeam].map((target) =>
      ok("/applications", winner.token, "POST", {
        teamId: target.id,
        intro: "Reapply",
        contact: "test@example.com",
      }),
    ),
  );
  const crossTeamResults = await Promise.all([
    request("/applications/" + applications[0].id, leader.token, "PATCH", {
      status: "ACCEPTED",
    }),
    request("/applications/" + applications[1].id, otherLeader.token, "PATCH", {
      status: "ACCEPTED",
    }),
  ]);
  assert.deepEqual(
    crossTeamResults.map((result) => result.status).sort(),
    [200, 409],
  );
  assert.equal(
    await db.teamMember.count({
      where: { userId: winner.user.id, team: { competitionId: event.id } },
    }),
    1,
  );

  const messages = await ok("/messages", winner.token);
  assert.ok(messages.total > 0);
  assert.ok(messages.items[0].templateKey);
  assert.equal(
    (
      await request(
        "/messages/" + messages.items[0].id + "/read",
        otherLeader.token,
        "PATCH",
      )
    ).status,
    404,
  );
  await ok(
    "/messages/" + messages.items[0].id + "/read",
    winner.token,
    "PATCH",
  );
  assert.ok(
    await db.auditLog.count({
      where: { targetType: "COMPETITION", targetId: event.id },
    }),
  );

  await ok(
    "/admin/recruits/" + otherTeam.recruit.id + "/audit",
    admin.token,
    "PATCH",
    { decision: "OFFLINE", reason: "Test" },
  );
  assert.equal((await request("/teams/" + otherTeam.id)).status, 404);
  await ok("/teams/" + otherTeam.id + "/recruit", otherLeader.token, "POST");
  await ok(
    "/admin/recruits/" + otherTeam.recruit.id + "/audit",
    admin.token,
    "PATCH",
    { decision: "APPROVE" },
  );
  await db.competition.update({
    where: { id: event.id },
    data: { signEnd: new Date(Date.now() - 1000) },
  });
  assert.equal((await ok("/teams?competitionId=" + event.id)).total, 0);
  assert.equal(
    (
      await request(
        "/teams",
        applicant.token,
        "POST",
        teamData(event.id, "Late"),
      )
    ).status,
    409,
  );

  await ok("/teams/" + team.id + "/dissolve", leader.token, "POST");
  assert.equal(await db.teamMember.count({ where: { teamId: team.id } }), 0);
  await ok("/auth/logout", rival.token, "POST");
  assert.equal((await request("/auth/me", rival.token)).status, 401);
  console.log(
    "PASS auth, privacy, permissions, review, filters, duplicate requests, concurrent capacity, cross-team membership, messages, expiry, dissolution and logout",
  );
}

async function cleanup() {
  const teams = await db.team.findMany({
    where: { competitionId: { in: createdEvents } },
    select: { id: true },
  });
  const ids = teams.map((team) => team.id);
  const recruits = await db.recruit.findMany({
    where: { teamId: { in: ids } },
    select: { id: true },
  });
  await db.$transaction([
    db.auditLog.deleteMany({
      where: {
        OR: [
          { targetType: "COMPETITION", targetId: { in: createdEvents } },
          {
            targetType: "RECRUIT",
            targetId: { in: recruits.map((recruit) => recruit.id) },
          },
        ],
      },
    }),
    db.message.deleteMany({ where: { userId: { in: createdUsers } } }),
    db.application.deleteMany({ where: { teamId: { in: ids } } }),
    db.teamMember.deleteMany({ where: { teamId: { in: ids } } }),
    db.recruit.deleteMany({ where: { teamId: { in: ids } } }),
    db.team.deleteMany({ where: { id: { in: ids } } }),
    db.competition.deleteMany({ where: { id: { in: createdEvents } } }),
    db.user.deleteMany({ where: { id: { in: createdUsers } } }),
  ]);
}
run()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await cleanup();
    await db.$disconnect();
  });
