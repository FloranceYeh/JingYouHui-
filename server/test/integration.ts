import "dotenv/config";
import { checkCardComments } from "./card-comments";
import { checkProfilePortfolio } from "./profile-portfolio";
import { checkProfileContacts } from "./profile-contacts";
import assert from "node:assert/strict";
import { rm } from "node:fs/promises";
import { basename, join } from "node:path";
import { PrismaClient } from "@prisma/client";
import * as argon2 from "argon2";
import sharp from "sharp";
import { checkExchanges } from "./exchanges";
import { checkCompetitionFollows } from "./competition-follows";
import { checkPortfolioImages } from "./portfolio-images";

const db = new PrismaClient();
const origin = process.env.TEST_API_URL ?? "http://127.0.0.1:3000/api";
const createdUsers: number[] = [];
const createdEvents: number[] = [];
const createdImages: string[] = [];
const createdAdmissions: number[] = [];
const suffix = String(Date.now());
const password = "Test@12345";

async function request(
  path: string,
  token?: string,
  method = "GET",
  body?: unknown,
  schoolId = token ? undefined : 1,
) {
  const response = await fetch(origin + path, {
    method,
    headers: {
      ...(schoolId !== undefined ? { "X-School-Id": String(schoolId) } : {}),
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
async function register(index: number, adminToken: string) {
  const data = {
    schoolId: 1,
    studentId: suffix + index,
    password,
    name: "Test " + index,
    college: "Test College",
    major: "Test Major",
    grade: "2025",
    skillTags: ["Python", "Python"],
    competitionExperience: "Preparing a programming contest",
    teamworkAnswer: "I can build the backend and hope to find a designer.",
  };
  if (index === 1) {
    for (const invalid of [
      { ...data, skillTags: [] },
      { ...data, teamworkAnswer: "   " },
      { ...data, competitionExperience: "" },
      { ...data, role: "ADMIN" },
    ]) {
      assert.equal(
        (await request("/auth/register", undefined, "POST", invalid)).status,
        400,
      );
    }
  }
  const receipt = await ok("/auth/register", undefined, "POST", data);
  createdAdmissions.push(receipt.id);
  assert.equal(receipt.status, "PENDING");
  assert.equal(receipt.token, undefined);
  assert.equal(receipt.user, undefined);
  assert.equal(receipt.passwordHash, undefined);
  assert.equal(
    await db.user.count({ where: { studentId: data.studentId } }),
    0,
  );
  const credentials = {
    schoolId: data.schoolId,
    studentId: data.studentId,
    password,
  };
  const pending = await request("/auth/login", undefined, "POST", credentials);
  assert.equal(pending.status, 403);
  assert.equal(pending.data.code, "errors.admissionPending");
  assert.equal(
    (
      await request("/auth/login", undefined, "POST", {
        ...credentials,
        password: "Wrong@12345",
      })
    ).status,
    401,
  );
  assert.equal(
    (await request("/auth/register", undefined, "POST", data)).status,
    409,
  );
  const path = "/admin/admissions/" + receipt.id + "/audit";
  if (index === 1) {
    assert.equal(
      (await request(path, adminToken, "PATCH", { decision: "REJECT" })).status,
      400,
    );
    assert.equal(
      (
        await request(path, adminToken, "PATCH", {
          decision: "OFFLINE",
          reason: "Test",
        })
      ).status,
      400,
    );
    const reason = "Please add more detail. ".repeat(20);
    const rejected = await ok(path, adminToken, "PATCH", {
      decision: "REJECT",
      reason,
    });
    assert.equal(rejected.passwordHash, undefined);
    const login = await request("/auth/login", undefined, "POST", credentials);
    assert.equal(login.status, 403);
    assert.equal(login.data.code, "errors.admissionRejected");
    assert.equal(login.data.params.reason, reason.trim());
    assert.ok(login.data.message.includes(reason.trim()));
    assert.equal(
      (
        await request("/auth/register", undefined, "POST", {
          ...data,
          password: "Wrong@12345",
          name: "Forged",
        })
      ).status,
      401,
    );
    const resubmission = await ok("/auth/register", undefined, "POST", {
      ...data,
      teamworkAnswer: "Updated answer with frontend and backend experience.",
    });
    assert.equal(resubmission.id, receipt.id);
    assert.equal(resubmission.status, "PENDING");
    const stored = await db.admissionApplication.findUniqueOrThrow({
      where: { id: receipt.id },
    });
    assert.equal(stored.rejectReason, null);
    assert.equal(stored.reviewedAt, null);
    assert.ok(stored.teamworkAnswer.startsWith("Updated"));
  }
  const reviews = await Promise.all([
    request(path, adminToken, "PATCH", { decision: "APPROVE" }),
    request(path, adminToken, "PATCH", { decision: "APPROVE" }),
  ]);
  assert.deepEqual(reviews.map((review) => review.status).sort(), [200, 409]);
  assert.equal(
    await db.user.count({ where: { studentId: data.studentId } }),
    1,
  );
  const session = await ok("/auth/login", undefined, "POST", credentials);
  createdUsers.push(session.user.id);
  assert.deepEqual(session.user.skillTags, ["Python"]);
  assert.equal(session.user.competitionExperience, undefined);
  assert.equal(session.user.teamworkAnswer, undefined);
  assert.equal(
    (await request("/auth/register", undefined, "POST", data)).status,
    409,
  );
  assert.equal(
    (await request(path, session.token, "PATCH", { decision: "APPROVE" }))
      .status,
    403,
  );
  assert.equal((await request("/admin/admissions", session.token)).status, 403);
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
    schoolId: 1,
    password: "Demo@12345",
  });
  const [leader, otherLeader, applicant, rival] = await Promise.all([
    register(1, admin.token),
    register(2, admin.token),
    register(3, admin.token),
    register(4, admin.token),
  ]);
  assert.equal((await request("/admin/admissions")).status, 401);
  assert.equal(
    (await request("/admin/admissions?status=OFFLINE", admin.token)).status,
    400,
  );
  const admissions = await ok(
    "/admin/admissions?status=APPROVED&pageSize=50",
    admin.token,
  );
  for (const item of admissions.items) {
    assert.equal(item.passwordHash, undefined);
    assert.ok(item.teamworkAnswer);
  }
  assert.equal(
    await db.auditLog.count({
      where: {
        targetType: "ADMISSION",
        targetId: { in: createdAdmissions },
      },
    }),
    5,
  );
  const profile = await ok("/users/" + applicant.user.id);
  assert.equal(profile.studentId, undefined);
  assert.equal(profile.passwordHash, undefined);
  await checkProfilePortfolio(
    request,
    applicant.token,
    applicant.user.id,
    admin.token,
  );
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
  await checkPortfolioImages(
    origin,
    applicant.user.id,
    applicant.token,
    leader.token,
  );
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
  await checkProfileContacts(
    request,
    applicant.token,
    applicant.user.id,
    admin.token,
  );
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
  const picture = sharp({
    create: { width: 800, height: 400, channels: 3, background: "green" },
  });
  const jpeg = await picture.clone().withMetadata().jpeg().toBuffer();
  const uploadAvatar = (blob: Blob) => {
    const form = new FormData();
    form.set("file", blob, "avatar.jpg");
    return fetch(origin + "/uploads/avatar", {
      method: "POST",
      headers: { Authorization: "Bearer " + applicant.token },
      body: form,
    });
  };
  const badAvatar = await uploadAvatar(
    new Blob([jpeg.subarray(0, 32)], { type: "image/jpeg" }),
  );
  assert.equal(badAvatar.status, 400);
  assert.equal((await badAvatar.json()).code, "errors.avatarType");
  const avatarResponse = await uploadAvatar(
    new Blob([new Uint8Array(jpeg)], { type: "application/octet-stream" }),
  );
  assert.equal(avatarResponse.status, 201);
  const { avatar } = await avatarResponse.json();
  createdImages.push(basename(avatar));
  const avatarImage = await fetch(new URL(avatar, origin));
  assert.equal(avatarImage.headers.get("content-type"), "image/webp");
  const avatarMeta = await sharp(
    Buffer.from(await avatarImage.arrayBuffer()),
  ).metadata();
  assert.deepEqual(
    [avatarMeta.format, avatarMeta.width, avatarMeta.height],
    ["webp", 512, 256],
  );
  assert.equal(avatarMeta.exif, undefined);
  assert.equal(
    (
      await request("/auth/register", undefined, "POST", {
        studentId: suffix + "5",
        password,
        name: "Test",
        college: "Test",
        major: "Test",
        grade: "2025",
        skillTags: ["Python"],
        competitionExperience: "Preparing",
        teamworkAnswer: "Backend skills",
        role: "ADMIN",
      })
    ).status,
    400,
  );

  const eventData = {
    name: "Integration " + suffix,
    organizer: "Test",
    level: "SCHOOL",
    type: "PROGRAMMING",
    signEnd: new Date(Date.now() + 86400000).toISOString(),
    contestStart: new Date(Date.now() + 172800000).toISOString(),
    description: "Test",
  };
  const plainEvent = await ok("/competitions", leader.token, "POST", eventData);
  createdEvents.push(plainEvent.id);
  assert.equal(plainEvent.poster, null);
  const submitPoster = (poster: Blob) => {
    const form = new FormData();
    for (const [key, value] of Object.entries(eventData)) form.set(key, value);
    form.set("poster", poster, "poster.png");
    return fetch(origin + "/competitions", {
      method: "POST",
      headers: { Authorization: "Bearer " + leader.token },
      body: form,
    });
  };
  const png = new Uint8Array(await picture.clone().png().toBuffer());
  for (const [blob, status, code] of [
    [new Blob(["text"], { type: "image/png" }), 400, "errors.posterType"],
    [
      new Blob([png.subarray(0, 40)], { type: "image/png" }),
      400,
      "errors.posterType",
    ],
    [
      new Blob([new Uint8Array(5 * 1024 * 1024 + 1)]),
      413,
      "errors.posterTooLarge",
    ],
  ] as const) {
    const rejected = await submitPoster(blob);
    const error = await rejected.json();
    assert.equal(rejected.status, status, JSON.stringify(error));
    assert.equal(error.code, code);
  }
  const trailer = "integration-test-trailing-data";
  const uploaded = await submitPoster(
    new Blob([png, trailer], { type: "image/png" }),
  );
  assert.equal(uploaded.status, 201);
  const event = await uploaded.json();
  createdEvents.push(event.id);
  createdImages.push(basename(event.poster));
  assert.match(event.poster, /^\/uploads\/[\da-f-]+\.webp$/);
  const reviewQueue = await ok(
    "/admin/competitions?status=PENDING&keyword=" + suffix,
    admin.token,
  );
  assert.equal(
    reviewQueue.items.find((item: { id: number }) => item.id === event.id)
      ?.poster,
    event.poster,
  );
  const image = await fetch(new URL(event.poster, origin));
  assert.equal(image.headers.get("content-type"), "image/webp");
  const posterBytes = Buffer.from(await image.arrayBuffer());
  assert.equal(posterBytes.includes(trailer), false);
  const posterMeta = await sharp(posterBytes).metadata();
  assert.deepEqual(
    [posterMeta.format, posterMeta.width, posterMeta.height],
    ["webp", 800, 400],
  );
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
  assert.equal((await ok("/competitions/" + event.id)).poster, event.poster);
  const published = await ok("/competitions?keyword=" + suffix);
  assert.equal(
    published.items.find((item: { id: number }) => item.id === event.id)
      ?.poster,
    event.poster,
  );

  const [team, otherTeam] = await Promise.all([
    ok("/teams", leader.token, "POST", teamData(event.id, "One")),
    ok("/teams", otherLeader.token, "POST", teamData(event.id, "Two")),
  ]);
  for (const path of [
    "/competitions/" + plainEvent.id + "/comments",
    "/teams/" + team.id + "/comments",
  ]) {
    assert.equal((await request(path)).status, 404);
    assert.equal(
      (await request(path, leader.token, "POST", { body: "Pending" })).status,
      404,
    );
  }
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
  const school = (await ok("/schools")).find(
    (entry: { id: number }) => entry.id === 1,
  );
  for (const [field, keyword, expected] of [
    ["team", "One", 1],
    ["leader", "Test 1", 1],
    ["member", "Test 1", 1],
    ["competition", event.name, 2],
    ["school", school.name, 2],
  ] as const) {
    const params = new URLSearchParams({
      keyword,
      matchField: field,
      pageSize: "1",
      competitionId: String(event.id),
    });
    const found = await ok("/teams?" + params);
    assert.equal(found.total, expected);
    assert.equal(found.items.length, 1);
    assert.deepEqual(found.items[0].matchedFields, [field]);
    const allFields = new URLSearchParams(params);
    allFields.delete("matchField");
    const unrestricted = await ok("/teams?" + allFields);
    assert.ok(unrestricted.items[0].matchedFields.includes(field));
    assert.equal(unrestricted.total, expected);
    assert.equal(
      (await request("/teams?" + params, undefined, "GET", undefined, 2)).data
        .total,
      0,
    );
    if (expected === 2) {
      params.set("page", "2");
      assert.notEqual(
        (await ok("/teams?" + params)).items[0].id,
        found.items[0].id,
      );
    }
  }
  const byCaptain = await ok(
    "/teams?competitionId=" + event.id + "&keyword=Test%201",
  );
  assert.equal(byCaptain.total, 1);
  assert.deepEqual(byCaptain.items[0].matchedFields, ["leader", "member"]);
  assert.equal(
    (await ok("/teams?competitionId=" + event.id + "&keyword=%25")).total,
    0,
  );
  // Same student number, separate admission, account, session and admin scope.
  const otherAdmin = await ok("/auth/login", undefined, "POST", {
    schoolId: 2,
    studentId: "20259999",
    password: "Demo@12345",
  });
  const otherApplication = await ok("/auth/register", undefined, "POST", {
    schoolId: 2,
    studentId: suffix + "1",
    password,
    name: "Other campus",
    college: "Test",
    major: "Test",
    grade: "2025",
    skillTags: ["Python"],
    competitionExperience: "Preparing",
    teamworkAnswer: "Testing",
  });
  createdAdmissions.push(otherApplication.id);
  const admissionPath = "/admin/admissions/" + otherApplication.id + "/audit";
  assert.equal(
    (
      await request(admissionPath, admin.token, "PATCH", {
        decision: "APPROVE",
      })
    ).status,
    404,
  );
  await ok(admissionPath, otherAdmin.token, "PATCH", { decision: "APPROVE" });
  const otherStudent = await ok("/auth/login", undefined, "POST", {
    schoolId: 2,
    studentId: suffix + "1",
    password,
  });
  createdUsers.push(otherStudent.user.id);
  await checkCardComments(request, {
    eventId: event.id,
    teamId: team.id,
    otherTeamId: otherTeam.id,
    author: applicant,
    peerToken: leader.token,
    foreignToken: otherStudent.token,
  });
  assert.notEqual(otherStudent.user.id, leader.user.id);
  assert.equal(otherStudent.user.schoolId, 2);
  assert.equal((await fetch(origin + "/competitions")).status, 400);
  assert.equal(
    (await request("/competitions", otherStudent.token, "GET", undefined, 1))
      .status,
    403,
  );
  assert.equal(
    (
      await request(
        "/competitions?keyword=" + suffix,
        undefined,
        "GET",
        undefined,
        2,
      )
    ).data.total,
    0,
  );
  for (const path of [
    "/competitions/" + event.id,
    "/teams/" + team.id,
    "/users/" + leader.user.id,
  ]) {
    assert.equal((await request(path, otherAdmin.token)).status, 404);
  }
  assert.equal(
    (await ok("/teams?competitionId=" + event.id, otherStudent.token)).total,
    0,
  );
  assert.equal(
    (
      await request(
        "/teams",
        otherStudent.token,
        "POST",
        teamData(event.id, "Cross-campus"),
      )
    ).status,
    404,
  );
  assert.equal(
    (
      await request("/applications", otherStudent.token, "POST", {
        teamId: team.id,
        intro: "Hello",
        contact: "Test",
      })
    ).status,
    404,
  );
  for (const path of [
    "/admin/competitions/" + event.id + "/audit",
    "/admin/recruits/" + team.recruit.id + "/audit",
  ]) {
    assert.equal(
      (await request(path, otherAdmin.token, "PATCH", { decision: "APPROVE" }))
        .status,
      404,
    );
  }
  assert.equal(
    (await ok("/admin/competitions?keyword=" + suffix, otherAdmin.token)).total,
    0,
  );
  const accountPath = "/admin/users/" + otherStudent.user.id;
  const root = await db.user.create({
    data: {
      schoolId: 1,
      studentId: suffix + "9",
      name: "Test site administrator",
      college: "Test",
      major: "Test",
      grade: "2025",
      role: "SUPER_ADMIN",
      passwordHash: await argon2.hash(password),
    },
  });
  createdUsers.push(root.id);
  const site = await ok("/auth/login", undefined, "POST", {
    schoolId: 1,
    studentId: root.studentId,
    password,
  });
  const grants = accountPath + "/permissions";
  await checkExchanges(origin, db, leader, applicant, rival, otherAdmin, site);
  await checkCompetitionFollows({
    origin,
    request,
    db,
    createdEvents,
    eventData,
    leader: leader.token,
    follower: applicant.token,
    member: rival.token,
    site: site.token,
    admin: admin.token,
    otherAdmin: otherAdmin.token,
  });
  const editOnly = { permissions: ["COMPETITION_EDIT"] };
  assert.equal(
    (await request(grants, otherAdmin.token, "PATCH", editOnly)).status,
    403,
  );
  assert.equal(
    (await request(grants, site.token, "PATCH", editOnly, 1)).status,
    404,
  );
  assert.equal(
    (
      await request(
        grants,
        site.token,
        "PATCH",
        { permissions: ["SUPER_ADMIN"] },
        2,
      )
    ).status,
    400,
  );
  assert.equal(
    (await request(grants, site.token, "PATCH", editOnly, 2)).data.role,
    "ADMIN",
  );
  assert.equal(
    (await request("/auth/me", site.token, "GET", undefined, 2)).data.schoolId,
    1,
  );
  assert.equal(
    (await request("/admin/users", site.token, "GET", undefined, 2147483647))
      .status,
    400,
  );
  assert.equal(
    (await request("/admin/competitions", otherStudent.token)).status,
    200,
  );
  assert.equal(
    (
      await request(
        "/admin/competitions/1/audit",
        otherStudent.token,
        "PATCH",
        { decision: "APPROVE" },
      )
    ).status,
    403,
  );
  assert.equal((await request("/admin/users", otherStudent.token)).status, 403);
  assert.equal(
    (
      await request(
        "/admin/competitions",
        otherStudent.token,
        "GET",
        undefined,
        1,
      )
    ).status,
    403,
  );
  assert.equal(
    (
      await request(
        "/admin/users/" + root.id + "/permissions",
        site.token,
        "PATCH",
        { permissions: [] },
      )
    ).status,
    404,
  );
  assert.equal(
    (await request(grants, site.token, "PATCH", { permissions: [] }, 2)).data
      .role,
    "STUDENT",
  );
  assert.equal(
    (await request("/admin/competitions", otherStudent.token)).status,
    403,
  );
  const profileEdit = {
    name: "Campus directory test",
    college: "Design",
    major: "Art",
    grade: "2025",
    skillTags: ["UI"],
  };
  const directory = await ok(
    "/admin/users?keyword=" + suffix + "1",
    otherAdmin.token,
  );
  assert.deepEqual(
    directory.items.map((row: { id: number }) => row.id),
    [otherStudent.user.id],
  );
  assert.equal(directory.items[0].passwordHash, undefined);
  assert.equal((await request("/admin/users", applicant.token)).status, 403);
  assert.equal(
    (await request(accountPath, admin.token, "PATCH", profileEdit)).status,
    404,
  );
  assert.equal(
    (
      await request(accountPath, otherAdmin.token, "PATCH", {
        ...profileEdit,
        role: "ADMIN",
      })
    ).status,
    400,
  );
  assert.equal(
    (await ok(accountPath, otherAdmin.token, "PATCH", profileEdit)).name,
    profileEdit.name,
  );
  assert.equal(
    (
      await request(accountPath + "/access", admin.token, "PATCH", {
        disabled: true,
      })
    ).status,
    404,
  );
  assert.equal(
    (
      await request(
        "/admin/users/" + otherAdmin.user.id + "/access",
        otherAdmin.token,
        "PATCH",
        { disabled: true },
      )
    ).status,
    403,
  );
  await ok(accountPath + "/access", otherAdmin.token, "PATCH", {
    disabled: true,
  });
  assert.equal((await request("/auth/me", otherStudent.token)).status, 401);
  const credentials = { schoolId: 2, studentId: suffix + "1", password };
  assert.equal(
    (await request("/auth/login", undefined, "POST", credentials)).data.code,
    "errors.accountDisabled",
  );
  await ok(accountPath + "/access", otherAdmin.token, "PATCH", {
    disabled: false,
  });
  await ok("/auth/login", undefined, "POST", credentials);
  assert.equal((await request("/auth/me", otherStudent.token)).status, 401);
  const eventPath = "/admin/competitions/" + event.id;
  const eventEdit = { ...eventData, organizer: "Revised organizer" };
  assert.equal(
    (await request(eventPath, otherAdmin.token, "PATCH", eventEdit)).status,
    404,
  );
  assert.equal(
    (await request(eventPath, applicant.token, "PATCH", eventEdit)).status,
    403,
  );
  assert.equal(
    (await ok(eventPath, admin.token, "PATCH", eventEdit)).poster,
    event.poster,
  );
  assert.equal(
    (await ok("/competitions/" + event.id)).organizer,
    eventEdit.organizer,
  );
  const editPoster = (
    token: string,
    file?: Blob,
    remove = false,
    id = event.id,
  ) => {
    const form = new FormData();
    for (const [key, value] of Object.entries(eventEdit)) form.set(key, value);
    if (file) form.set("poster", file, "poster.png");
    if (remove) form.set("removePoster", "true");
    return fetch(origin + "/admin/competitions/" + id, {
      method: "PATCH",
      headers: { Authorization: "Bearer " + token },
      body: form,
    });
  };
  const validPoster = new Blob([posterBytes], { type: "image/webp" });
  assert.equal((await editPoster(applicant.token, validPoster)).status, 403);
  assert.equal((await editPoster(otherAdmin.token, validPoster)).status, 404);
  assert.equal(
    (await editPoster(otherAdmin.token, undefined, true)).status,
    404,
  );
  assert.equal((await editPoster(admin.token, validPoster, true)).status, 400);
  assert.equal(
    (await editPoster(admin.token, new Blob(["invalid"]))).status,
    400,
  );
  const oversizedEdit = await editPoster(
    admin.token,
    new Blob([new Uint8Array(5 * 1024 * 1024 + 1)]),
  );
  assert.equal(oversizedEdit.status, 413);
  assert.equal((await oversizedEdit.json()).code, "errors.posterTooLarge");
  assert.equal((await ok("/competitions/" + event.id)).poster, event.poster);
  const replaced = await editPoster(admin.token, validPoster);
  assert.equal(replaced.status, 200);
  const replacement = (await replaced.json()).poster;
  assert.notEqual(replacement, event.poster);
  createdImages.push(basename(replacement));
  assert.equal((await fetch(new URL(event.poster, origin))).status, 404);
  assert.equal((await fetch(new URL(replacement, origin))).status, 200);
  assert.equal((await ok("/competitions/" + event.id)).poster, replacement);
  assert.equal(
    (await ok("/competitions?keyword=" + suffix)).items.find(
      (item: { id: number }) => item.id === event.id,
    )?.poster,
    replacement,
  );
  const removed = await editPoster(admin.token, undefined, true);
  assert.equal(removed.status, 200);
  assert.equal((await removed.json()).poster, null);
  assert.equal((await fetch(new URL(replacement, origin))).status, 404);
  const added = await editPoster(
    admin.token,
    validPoster,
    false,
    plainEvent.id,
  );
  assert.equal(added.status, 200);
  createdImages.push(basename((await added.json()).poster));
  const { competitionId: _competitionId, ...teamEdit } = teamData(
    event.id,
    "Updated by admin",
  );
  assert.equal(
    (await request("/teams/" + team.id, otherAdmin.token, "PATCH", teamEdit))
      .status,
    404,
  );
  assert.equal(
    (await request("/teams/" + team.id, applicant.token, "PATCH", teamEdit))
      .status,
    403,
  );
  assert.equal(
    (await ok("/teams/" + team.id, admin.token, "PATCH", teamEdit)).recruit
      .reviewStatus,
    "APPROVED",
  );
  assert.equal(
    (
      await ok("/admin/teams?keyword=Updated%20by%20admin", admin.token)
    ).items.some((item: { id: number }) => item.id === team.id),
    true,
  );
  assert.equal(
    (await request("/teams/" + team.id + "/dissolve", otherAdmin.token, "POST"))
      .status,
    404,
  );
  await ok("/auth/logout", otherAdmin.token, "POST");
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
  const losingApplicant = winner === applicant ? rival : applicant;
  const pendingApplication =
    winner === applicant ? rivalApplication : application;
  const pendingBeforeDeadline = (
    await ok("/applications/my", losingApplicant.token)
  ).find((record: { id: number }) => record.id === pendingApplication.id);
  assert.equal(pendingBeforeDeadline.status, "PENDING");
  assert.equal(pendingBeforeDeadline.endReason, null);

  await db.competition.update({
    where: { id: event.id },
    data: { signEnd: new Date(Date.now() - 1000) },
  });
  assert.equal((await ok("/teams?competitionId=" + event.id)).total, 0);
  for (const id of [team.id, otherTeam.id]) {
    const comments = "/teams/" + id + "/comments";
    assert.equal((await request(comments)).status, 404);
    assert.equal(
      (
        await request(comments, applicant.token, "POST", {
          body: "Late recruitment",
        })
      ).status,
      404,
    );
  }
  assert.equal(
    (await request("/competitions/" + event.id + "/comments")).status,
    200,
  );
  const expiredApplication = (
    await ok("/applications/my", losingApplicant.token)
  ).find((record: { id: number }) => record.id === pendingApplication.id);
  assert.equal(expiredApplication.status, "PENDING");
  assert.equal(expiredApplication.endReason, "EXPIRED");
  for (const decision of [
    { status: "ACCEPTED" },
    { status: "REJECTED", rejectReason: "Test" },
  ]) {
    const response = await request(
      "/applications/" + pendingApplication.id,
      leader.token,
      "PATCH",
      decision,
    );
    assert.equal(response.status, 409);
    assert.equal(response.data.code, "errors.teamEnded");
  }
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

  await ok("/teams/" + team.id + "/dissolve", admin.token, "POST");
  assert.equal(
    (
      await ok("/admin/teams?keyword=Updated%20by%20admin", admin.token)
    ).items.find((item: { id: number }) => item.id === team.id)?.status,
    "DISSOLVED",
  );
  assert.equal(await db.teamMember.count({ where: { teamId: team.id } }), 0);
  for (const [path, token] of [
    ["/applications/my", losingApplicant.token],
    ["/applications/team/" + team.id, leader.token],
  ]) {
    const applications = await ok(path, token);
    const dissolvedApplication = applications.find(
      (record: { id: number }) => record.id === pendingApplication.id,
    );
    assert.equal(dissolvedApplication.status, "PENDING");
    assert.equal(dissolvedApplication.endReason, "DISSOLVED");
  }
  const approvedApplication = (await ok("/applications/my", winner.token)).find(
    (record: { status: string }) => record.status === "ACCEPTED",
  );
  assert.equal(approvedApplication.endReason, null);
  const rivalCredentials = { schoolId: 1, studentId: suffix + "4", password };
  assert.equal(admin.user.sharedDemo, true);
  assert.equal(rival.user.sharedDemo, false);
  for (const [path, body] of [
    ["/auth/logout-others", undefined],
    [
      "/auth/password",
      {
        currentPassword: "irrelevant-password",
        newPassword: "AnotherPassword",
        confirmPassword: "AnotherPassword",
      },
    ],
  ] as const) {
    const result = await request(path, admin.token, "POST", body);
    assert.equal(result.status, 403);
    assert.equal(result.data.code, "errors.sharedDemo");
  }
  const extraSession = await ok(
    "/auth/login",
    undefined,
    "POST",
    rivalCredentials,
  );
  const devices = [rival.token, extraSession.token];
  const revocations = await Promise.all(
    devices.map((token) => request("/auth/logout-others", token, "POST")),
  );
  assert.deepEqual(revocations.map((r) => r.status).sort(), [201, 401]);
  const currentDevice = devices[revocations.findIndex((r) => r.status === 201)];
  for (const token of devices) {
    assert.equal(
      (await request("/auth/me", token)).status,
      token === currentDevice ? 200 : 401,
    );
  }
  const otherDevice = await ok(
    "/auth/login",
    undefined,
    "POST",
    rivalCredentials,
  );
  const newPassword = "Updated@123456";
  const change = (values: Record<string, string>) =>
    request("/auth/password", currentDevice, "POST", {
      currentPassword: password,
      newPassword,
      confirmPassword: newPassword,
      ...values,
    });
  assert.equal(
    (await change({ currentPassword: "IncorrectOldPassword" })).data.code,
    "errors.currentPassword",
  );
  assert.equal(
    (await change({ confirmPassword: "DifferentPassword" })).status,
    400,
  );
  assert.equal(
    (await change({ newPassword: password, confirmPassword: password })).status,
    400,
  );
  const concurrent = await Promise.all([change({}), change({})]);
  assert.equal(
    concurrent.filter((response) => response.status < 300).length,
    1,
  );
  assert.equal((await request("/auth/me", otherDevice.token)).status, 401);
  assert.equal(
    (await request("/auth/login", undefined, "POST", rivalCredentials)).status,
    401,
  );
  const renewed = await ok("/auth/login", undefined, "POST", {
    ...rivalCredentials,
    password: newPassword,
  });
  await ok("/auth/logout", renewed.token, "POST");
  assert.equal((await request("/auth/me", renewed.token)).status, 401);
  assert.equal((await request("/auth/me", currentDevice)).status, 401);
  console.log(
    "PASS admission validation, rejection/resubmission, concurrent approval, auth, privacy, permissions, review, filters, duplicate requests, concurrent capacity, cross-team membership, messages, expiry, dissolution, exchange media, voice, archive permissions and logout",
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
          { targetType: "ADMISSION", targetId: { in: createdAdmissions } },
          { targetType: "COMPETITION", targetId: { in: createdEvents } },
          {
            targetType: "RECRUIT",
            targetId: { in: recruits.map((recruit) => recruit.id) },
          },
        ],
      },
    }),
    db.admissionApplication.deleteMany({
      where: { id: { in: createdAdmissions } },
    }),
    db.message.deleteMany({ where: { userId: { in: createdUsers } } }),
    db.application.deleteMany({ where: { teamId: { in: ids } } }),
    db.teamMember.deleteMany({ where: { teamId: { in: ids } } }),
    db.recruit.deleteMany({ where: { teamId: { in: ids } } }),
    db.team.deleteMany({ where: { id: { in: ids } } }),
    db.competition.deleteMany({ where: { id: { in: createdEvents } } }),
    db.user.deleteMany({ where: { id: { in: createdUsers } } }),
  ]);
  for (const image of createdImages)
    await rm(join("uploads", image), { force: true });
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
