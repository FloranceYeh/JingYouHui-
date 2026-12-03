import assert from "node:assert/strict";
import type { PrismaClient } from "@prisma/client";

type Request = (
  path: string,
  token?: string,
  method?: string,
  body?: unknown,
  schoolId?: number,
) => Promise<{ status: number; data: any }>;

export async function checkCompetitionFollows({
  origin,
  request,
  db,
  createdEvents,
  eventData,
  leader,
  follower,
  member,
  site,
  admin,
  otherAdmin,
}: {
  origin: string;
  request: Request;
  db: PrismaClient;
  createdEvents: number[];
  eventData: Record<string, unknown>;
  leader: string;
  follower: string;
  member: string;
  site: string;
  admin: string;
  otherAdmin: string;
}) {
  async function ok(
    path: string,
    token: string,
    method = "GET",
    body?: unknown,
    schoolId?: number,
  ) {
    const { status, data } = await request(path, token, method, body, schoolId);
    assert.ok(status < 300, path + " " + JSON.stringify({ status, data }));
    return data;
  }
  const future = (hours: number) =>
    new Date(Date.now() + hours * 3600000).toISOString();
  const input = {
    ...eventData,
    name: "Follow test " + Date.now(),
    signEnd: future(48),
    contestStart: future(72),
  };
  const event = await ok("/competitions", leader, "POST", input);
  createdEvents.push(event.id);
  const detail = "/competitions/" + event.id;
  const follow = detail + "/follow";
  assert.equal((await request(follow, follower, "PUT")).status, 404);
  await ok("/admin" + detail + "/audit", admin, "PATCH", {
    decision: "APPROVE",
  });
  assert.equal((await request(follow, undefined, "PUT")).status, 401);
  const preflight = await fetch(origin + follow, {
    method: "OPTIONS",
    headers: {
      Origin:
        process.env.CORS_ORIGINS?.split(",")[0] || "http://localhost:1420",
      "Access-Control-Request-Method": "PUT",
    },
  });
  const allowed = preflight.headers
    .get("access-control-allow-methods")
    ?.split(/,\s*/);
  assert.ok(
    allowed?.includes("PUT") && allowed.includes("DELETE"),
    "Follow and unfollow must work across origins",
  );
  assert.equal((await request(follow, otherAdmin, "PUT")).status, 404);
  const fields = {
    name: "Follow test team",
    description: "Testing recruitment",
    maxMember: 2,
  };
  const team = await ok("/teams", leader, "POST", {
    ...fields,
    competitionId: event.id,
  });
  const teamPath = "/teams/" + team.id;
  const review = "/admin/recruits/" + team.recruit.id + "/audit";
  const approve = () => ok(review, admin, "PATCH", { decision: "APPROVE" });
  const messages = async (token: string, schoolId?: number) =>
    (
      await ok("/messages?pageSize=50", token, "GET", undefined, schoolId)
    ).items.filter(
      (m: { type: string; templateParams?: { competition?: string } }) =>
        m.type === "COMPETITION_FOLLOW" &&
        m.templateParams?.competition === input.name,
    );
  await Promise.all([ok(follow, follower, "PUT"), ok(follow, follower, "PUT")]);
  assert.equal((await ok(detail, follower)).isFollowing, true);
  assert.equal(
    (
      await ok(
        "/competitions?keyword=" + encodeURIComponent(input.name),
        follower,
      )
    ).items[0].isFollowing,
    true,
  );
  assert.equal((await messages(follower)).length, 0);
  await Promise.all([approve(), approve(), ok(follow, site, "PUT")]);
  assert.equal((await messages(follower)).length, 1);
  await ok(follow, member, "PUT");
  const snapshot = await messages(member);
  assert.equal(snapshot.length, 1);
  assert.equal(snapshot[0].relatedId, team.id);
  assert.equal(snapshot[0].targetType, "team");
  const rootMessages = await messages(site, 1);
  assert.equal(rootMessages.length, 1);
  assert.equal((await messages(site, 2)).length, 0);
  assert.equal(
    (await ok("/messages/unread-count", site, "GET", undefined, 2)).count,
    0,
  );
  assert.equal(
    (
      await request(
        "/messages/" + rootMessages[0].id + "/read",
        site,
        "PATCH",
        undefined,
        2,
      )
    ).status,
    404,
  );
  await ok(follow, member, "DELETE");
  await ok(follow, member, "PUT");
  assert.equal((await messages(member)).length, 1);
  await ok(follow, member, "DELETE");
  assert.equal((await ok(detail, member)).isFollowing, false);
  const application = await ok("/applications", member, "POST", {
    teamId: team.id,
    intro: "I want to help",
    contact: "test",
  });
  await ok("/applications/" + application.id, leader, "PATCH", {
    status: "ACCEPTED",
  });
  await ok(teamPath + "/quit", member, "POST");
  assert.equal((await messages(follower)).length, 2);
  assert.equal((await messages(member)).length, 1);
  await ok(teamPath, admin, "PATCH", { ...fields, maxMember: 1 });
  await Promise.all([
    ok(teamPath, admin, "PATCH", fields),
    ok(teamPath, admin, "PATCH", fields),
  ]);
  assert.equal((await messages(follower)).length, 3);
  await ok("/admin" + detail, admin, "PATCH", { ...input, signEnd: future(1) });
  // Run the same scheduled handler twice, as two API instances can do.
  const { CommunityService } = await import("../src/community.service");
  const { PrismaService } = await import("../src/prisma.service");
  const scheduler = new CommunityService(
    db as InstanceType<typeof PrismaService>,
  );
  await Promise.all([scheduler.remindFollowers(), scheduler.remindFollowers()]);
  const deadlines = (await messages(follower)).filter(
    (m: { targetType: string }) => m.targetType === "competition",
  );
  assert.equal(deadlines.length, 1);
  assert.equal(deadlines[0].relatedId, event.id);
  assert.equal((await messages(member)).length, 1);
  await ok(follow, follower, "DELETE");
  await ok(follow, follower, "PUT");
  assert.equal((await messages(follower)).length, 4);
  const auditEvent = "/admin" + detail + "/audit";
  await ok(follow, member, "PUT");
  const list = "/competitions/following";
  assert.equal((await request(list)).status, 401);
  assert.deepEqual((await ok(list, member)).items, [await ok(detail, member)]);
  assert.deepEqual((await ok(list, leader)).items, []);
  assert.deepEqual((await ok(list, site, "GET", undefined, 2)).items, []);
  const beforeOffline = (await messages(member)).length;
  await ok(auditEvent, admin, "PATCH", {
    decision: "OFFLINE",
    reason: "Paused",
  });
  assert.deepEqual((await ok(list, member)).items, [
    { id: event.id, name: null },
  ]);
  assert.equal((await request(detail, member)).status, 404);
  await ok(follow, member, "DELETE");
  assert.deepEqual((await ok(list, member)).items, []);
  await ok(auditEvent, admin, "PATCH", { decision: "APPROVE" });
  await ok(auditEvent, admin, "PATCH", { decision: "APPROVE" });
  assert.equal((await messages(follower)).length, 5);
  assert.equal((await messages(member)).length, beforeOffline);
  // Extending a just-expired deadline makes an otherwise open team public again.
  await db.competition.update({
    where: { id: event.id },
    data: { signEnd: new Date(Date.now() - 1000) },
  });
  await ok("/admin" + detail, admin, "PATCH", input);
  const visible = (await ok(detail + "/teams", follower)).total;
  assert.equal((await messages(follower)).length, 5 + visible);
  assert.equal((await messages(member)).length, beforeOffline);
}
