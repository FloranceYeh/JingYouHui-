import type { Competition, Prisma, Team } from "@prisma/client";
import { t } from "./i18n";

type Transaction = Prisma.TransactionClient;
type Event = Pick<
  Competition,
  "id" | "schoolId" | "name" | "status" | "signEnd"
>;
type RecruitingTeam = Pick<Team, "id" | "name" | "recruitmentVersion">;

export function deadlineWindow(now = new Date()) {
  return { gt: now, lte: new Date(now.getTime() + 24 * 60 * 60 * 1000) };
}

function followMessage(
  event: Event,
  key: string,
  params: Record<string, string>,
  eventKey: string,
  targetType: "team" | "competition",
  relatedId: number,
) {
  const values = { competition: event.name, ...params };
  return {
    type: "COMPETITION_FOLLOW" as const,
    targetType,
    relatedId,
    templateKey: key,
    templateParams: values,
    title: t(key + ".title"),
    content: t(key + ".content", values),
    followSchoolId: event.schoolId,
    followEventKey: eventKey,
  };
}

function recruitmentMessage(event: Event, team: RecruitingTeam) {
  return followMessage(
    event,
    "notifications.followRecruit",
    { team: team.name },
    `recruit:${team.id}:${team.recruitmentVersion}`,
    "team",
    team.id,
  );
}

// Call under the competition lock when a recruitment becomes public.
export async function publishRecruitment(
  tx: Transaction,
  event: Event,
  teamId: number,
) {
  const team = await tx.team.update({
    where: { id: teamId },
    data: { recruitmentVersion: { increment: 1 } },
    select: { id: true, name: true, recruitmentVersion: true },
  });
  const followers = await tx.competitionFollow.findMany({
    where: { competitionId: event.id },
    select: { userId: true },
  });
  if (followers.length) {
    const message = recruitmentMessage(event, team);
    await tx.message.createMany({
      data: followers.map(({ userId }) => ({ ...message, userId })),
      skipDuplicates: true,
    });
  }
}

export async function notifyCurrentRecruitments(
  tx: Transaction,
  event: Event,
  userId: number,
) {
  if (event.signEnd <= new Date()) return;
  const teams = await tx.team.findMany({
    where: {
      competitionId: event.id,
      status: "OPEN",
      recruit: { reviewStatus: "APPROVED" },
    },
    select: { id: true, name: true, recruitmentVersion: true },
  });
  if (teams.length) {
    await tx.message.createMany({
      data: teams.map((team) => ({
        ...recruitmentMessage(event, team),
        userId,
      })),
      skipDuplicates: true,
    });
  }
}

export async function notifyReopenedCompetition(
  tx: Transaction,
  previous: Pick<Event, "status" | "signEnd">,
  event: Event,
) {
  const now = new Date();
  if (
    (previous.status === "APPROVED" && previous.signEnd > now) ||
    event.status !== "APPROVED" ||
    event.signEnd <= now
  )
    return;
  const teams = await tx.team.findMany({
    where: {
      competitionId: event.id,
      status: "OPEN",
      recruit: { reviewStatus: "APPROVED" },
    },
    select: { id: true },
  });
  for (const team of teams) await publishRecruitment(tx, event, team.id);
}

export async function notifyDeadline(
  tx: Transaction,
  event: Event,
  userId?: number,
) {
  const { gt, lte } = deadlineWindow();
  if (event.status !== "APPROVED" || event.signEnd <= gt || event.signEnd > lte)
    return;
  const where = { competitionId: event.id, deadlineNotified: false, userId };
  const followers = await tx.competitionFollow.findMany({
    where,
    select: { userId: true },
  });
  if (!followers.length) return;
  const message = followMessage(
    event,
    "notifications.followDeadline",
    {},
    `deadline:${event.id}`,
    "competition",
    event.id,
  );
  await tx.message.createMany({
    data: followers.map(({ userId }) => ({ ...message, userId })),
    skipDuplicates: true,
  });
  await tx.competitionFollow.updateMany({
    where,
    data: { deadlineNotified: true },
  });
}
