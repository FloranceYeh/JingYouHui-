import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Cron } from "@nestjs/schedule";
import { Prisma, Role } from "@prisma/client";
import type { z } from "zod";
import { Account, canManage, publicUserSelect } from "./auth";
import { PrismaService } from "./prisma.service";
import {
  deadlineWindow,
  notifyCurrentRecruitments,
  notifyDeadline,
  notifyReopenedCompetition,
  publishRecruitment,
} from "./competition-follow";
import { t } from "./i18n";
import { notifyReviewers } from "./review-notifications";
import {
  ApplicationDecision,
  AuditInput,
  competitionSchema,
  ListQuery,
  TeamEditInput,
  TeamInput,
  applicationSchema,
} from "./validation";

type Transaction = Prisma.TransactionClient;
const teamInclude = {
  competition: true,
  recruit: true,
  leader: { select: publicUserSelect },
  members: { include: { user: { select: publicUserSelect } } },
} satisfies Prisma.TeamInclude;
type DetailedTeam = Prisma.TeamGetPayload<{ include: typeof teamInclude }>;
const applicationInclude = {
  user: { select: publicUserSelect },
  team: { include: { competition: true, recruit: true } },
} satisfies Prisma.ApplicationInclude;

function applicationEndReason(
  team: { status: string; competition: { signEnd: Date } },
  now: Date,
) {
  if (team.status === "DISSOLVED") return "DISSOLVED";
  if (team.status === "EXPIRED" || team.competition.signEnd <= now)
    return "EXPIRED";
  return null;
}

type CommentTarget = "competition" | "team";
const commentPageSize = 10;

function publicTeamWhere(schoolId: number) {
  return {
    competition: { schoolId, status: "APPROVED", signEnd: { gt: new Date() } },
    recruit: { reviewStatus: "APPROVED" },
    status: "OPEN",
  } satisfies Prisma.TeamWhereInput;
}

function pageOptions(query: ListQuery) {
  return { skip: (query.page - 1) * query.pageSize, take: query.pageSize };
}

@Injectable()
export class CommunityService {
  constructor(@Inject(PrismaService) private readonly db: PrismaService) {}

  private async inCompetition<T>(
    id: number,
    work: (tx: Transaction) => Promise<T>,
  ): Promise<T> {
    return this.db.$transaction(
      async (tx) => {
        const rows = await tx.$queryRaw<
          Array<{ id: number }>
        >`SELECT id FROM Competition WHERE id = ${id} FOR UPDATE`;
        if (rows.length === 0)
          throw new NotFoundException("errors.competitionMissing");
        return work(tx);
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
        maxWait: 10000,
        timeout: 20000,
      },
    );
  }

  private async competitionForTeam(teamId: number) {
    const team = await this.db.team.findUnique({
      where: { id: teamId },
      select: { competitionId: true },
    });
    if (!team) throw new NotFoundException("errors.teamMissing");
    return team.competitionId;
  }

  private async getTeam(tx: Transaction, id: number, schoolId: number) {
    const team = await tx.team.findUnique({
      where: { id, competition: { schoolId } },
      include: teamInclude,
    });
    if (!team) throw new NotFoundException("errors.teamMissing");
    return team;
  }

  private leader(team: DetailedTeam, userId: number) {
    if (team.leaderId !== userId)
      throw new ForbiddenException("errors.leaderOnly");
  }

  private competitionOpen(competition: { status: string; signEnd: Date }) {
    if (
      competition.status !== "APPROVED" ||
      competition.signEnd <= new Date()
    ) {
      throw new ConflictException("errors.competitionUnavailable");
    }
  }

  private isPublicTeam(team: DetailedTeam) {
    return (
      team.competition.status === "APPROVED" &&
      team.competition.signEnd > new Date() &&
      team.recruit?.reviewStatus === "APPROVED" &&
      team.status === "OPEN"
    );
  }

  private async assertNoTeam(
    tx: Transaction,
    competitionId: number,
    userId: number,
  ) {
    const membership = await tx.teamMember.findFirst({
      where: { userId, team: { competitionId } },
    });
    if (membership) throw new ConflictException("errors.alreadyMember");
  }

  private async notify(
    tx: Transaction,
    userIds: number[],
    type: "APPLY" | "AUDIT_RESULT" | "TEAM_UPDATE",
    key: string,
    values: Record<string, string | number>,
    relatedId: number,
    target:
      "team" | "application" | "competition" | "recruit" | "teamManagement",
  ) {
    await tx.message.createMany({
      data: [...new Set(userIds)].map((userId) => ({
        userId,
        type,
        relatedId,
        title: t(key + ".title"),
        content: t(key + ".content", values),
        templateKey: key,
        templateParams: values,
        targetType: target,
      })),
    });
  }

  async comments(
    target: CommentTarget,
    id: number,
    schoolId: number,
    before?: number,
  ) {
    const select = {
      comments: {
        where: { id: before ? { lt: before } : undefined },
        orderBy: { id: "desc" as const },
        take: commentPageSize + 1,
        select: {
          id: true,
          body: true,
          createdAt: true,
          author: { select: { id: true, name: true, avatar: true } },
        },
      },
    };
    const parent =
      target === "competition"
        ? await this.db.competition.findUnique({
            where: { id, schoolId, status: "APPROVED" },
            select,
          })
        : await this.db.team.findUnique({
            where: { id, ...publicTeamWhere(schoolId) },
            select,
          });
    if (!parent) throw new NotFoundException("errors.recordMissing");
    const items = parent.comments.slice(0, commentPageSize);
    return {
      items,
      nextBefore:
        parent.comments.length > commentPageSize
          ? items[commentPageSize - 1].id
          : null,
    };
  }

  async deleteComment(
    target: CommentTarget,
    id: number,
    schoolId: number,
    authorId: number,
    commentId: number,
  ) {
    const where = { id: commentId, authorId };
    const result =
      target === "competition"
        ? await this.db.competitionComment.deleteMany({
            where: {
              ...where,
              competitionId: id,
              competition: { schoolId, status: "APPROVED" },
            },
          })
        : await this.db.teamComment.deleteMany({
            where: { ...where, teamId: id, team: publicTeamWhere(schoolId) },
          });
    if (!result.count) throw new NotFoundException("errors.recordMissing");
    return { success: true };
  }

  async addComment(
    target: CommentTarget,
    id: number,
    schoolId: number,
    authorId: number,
    body: string,
  ) {
    const competitionId =
      target === "competition" ? id : await this.competitionForTeam(id);
    // Moderation and roster changes acquire the same competition lock.
    return this.inCompetition(competitionId, async (tx) => {
      const create = { body, author: { connect: { id: authorId } } };
      if (target === "competition") {
        await tx.competition.update({
          where: { id, schoolId, status: "APPROVED" },
          data: { comments: { create } },
          select: { id: true },
        });
        await tx.competitionActivity.create({
          data: { competitionId: id, userId: authorId, kind: "DISCUSSION" },
        });
      } else {
        await tx.team.update({
          where: { id, ...publicTeamWhere(schoolId) },
          data: { comments: { create } },
          select: { id: true },
        });
      }
      return { success: true };
    });
  }

  async competitions(
    schoolId: number,
    query: ListQuery,
    admin = false,
    userId?: number,
  ) {
    const where: Prisma.CompetitionWhereInput = {
      schoolId,
      status: admin ? query.status : "APPROVED",
      name: query.keyword ? { contains: query.keyword } : undefined,
      level: query.level,
      type: query.type,
    };
    const [items, total] = await this.db.$transaction([
      this.db.competition.findMany({
        where,
        include: {
          _count: { select: { follows: { where: { userId: userId ?? 0 } } } },
        },
        ...pageOptions(query),
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      }),
      this.db.competition.count({ where }),
    ]);
    return {
      items: items.map(({ _count, ...event }) => ({
        ...event,
        isFollowing: _count.follows > 0,
      })),
      total,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  async competition(id: number, schoolId: number, user?: Account) {
    const competition = await this.db.competition.findUnique({
      where: { id, schoolId },
      include: {
        _count: { select: { follows: { where: { userId: user?.id ?? 0 } } } },
      },
    });
    if (
      !competition ||
      (competition.status !== "APPROVED" &&
        competition.submitterId !== user?.id &&
        !canManage(user, "COMPETITION_EDIT", "COMPETITION_REVIEW"))
    ) {
      throw new NotFoundException("errors.competitionHidden");
    }
    const { _count, ...event } = competition;
    return { ...event, isFollowing: _count.follows > 0 };
  }

  async followedCompetitions(
    schoolId: number,
    userId: number,
    query: ListQuery,
  ) {
    const where = { schoolId, follows: { some: { userId } } };
    const [rows, total] = await this.db.$transaction([
      this.db.competition.findMany({
        where,
        orderBy: { id: "desc" },
        ...pageOptions(query),
      }),
      this.db.competition.count({ where }),
    ]);
    const items = rows.map((event) =>
      event.status === "APPROVED"
        ? { ...event, isFollowing: true }
        : { id: event.id, name: null },
    );
    return { items, total, page: query.page, pageSize: query.pageSize };
  }

  setFollow(id: number, schoolId: number, userId: number, following: boolean) {
    return this.inCompetition(id, async (tx) => {
      const event = await tx.competition.findUnique({
        where: { id, schoolId },
      });
      if (!event || (following && event.status !== "APPROVED"))
        throw new NotFoundException("errors.competitionHidden");
      const where = { competitionId: id, userId };
      if (following) {
        const added = await tx.competitionFollow.createMany({
          data: [where],
          skipDuplicates: true,
        });
        if (added.count) {
          await tx.competitionActivity.create({
            data: { ...where, kind: "FOLLOW" },
          });
          await notifyCurrentRecruitments(tx, event, userId);
          await notifyDeadline(tx, event, userId);
        }
      } else {
        await tx.competitionFollow.deleteMany({ where });
      }
      return { isFollowing: following };
    });
  }

  createCompetition(
    user: Account,
    schoolId: number,
    data: z.infer<typeof competitionSchema>,
    poster?: string,
  ) {
    return this.db.$transaction(async (tx) => {
      const event = await tx.competition.create({
        data: {
          ...data,
          poster,
          signEnd: new Date(data.signEnd),
          contestStart: new Date(data.contestStart),
          submitterId: user.id,
          schoolId,
        },
      });
      await notifyReviewers(tx, schoolId, "competitionReview", event.id, {
        name: event.name,
        organizer: event.organizer,
        description: event.description,
      });
      return event;
    });
  }

  editCompetition(
    id: number,
    schoolId: number,
    data: z.infer<typeof competitionSchema>,
    poster?: string | null,
  ) {
    return this.inCompetition(id, async (tx) => {
      const where = { id, schoolId };
      const previous = await tx.competition.findUniqueOrThrow({
        where,
        select: { poster: true, status: true, signEnd: true },
      });
      const event = await tx.competition.update({
        where,
        data: { ...data, poster },
      });
      await notifyReopenedCompetition(tx, previous, event);
      return {
        event,
        replacedPoster:
          previous.poster !== event.poster ? previous.poster : null,
      };
    });
  }

  async teams(schoolId: number, query: ListQuery, admin = false) {
    const needle = {
      contains: (query.keyword ?? "").replace(/[\\%_]/g, "\\$&"),
    };
    const fields = {
      team: { name: needle },
      leader: { leader: { name: needle } },
      member: { members: { some: { user: { name: needle } } } },
      competition: { competition: { name: needle } },
      school: { competition: { school: { name: needle } } },
    } satisfies Record<string, Prisma.TeamWhereInput>;
    const categories = Object.keys(fields) as (keyof typeof fields)[];
    const active = admin
      ? ["team" as const]
      : query.matchField
        ? [query.matchField]
        : categories;
    const where: Prisma.TeamWhereInput = {
      ...(admin ? { competition: { schoolId } } : publicTeamWhere(schoolId)),
      competitionId: query.competitionId,
      OR: query.keyword ? active.map((key) => fields[key]) : undefined,
      needMajor: query.major ? { array_contains: query.major } : undefined,
      needSkills: query.skill ? { array_contains: query.skill } : undefined,
    };
    return this.db.$transaction(async (tx) => {
      const items = await tx.team.findMany({
        where,
        include: teamInclude,
        ...pageOptions(query),
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      });
      const total = await tx.team.count({ where });
      const page = { items, total, page: query.page, pageSize: query.pageSize };
      if (!query.keyword || admin || !items.length) return page;
      if (active.length === 1)
        return {
          ...page,
          items: items.map((team) => ({ ...team, matchedFields: active })),
        };
      // Evaluate all labels for this page with the same MySQL LIKE semantics as the filter.
      const ids = items.map((team) => team.id);
      const pattern = `%${needle.contains}%`;
      const rows = await tx.$queryRaw<
        ({ id: number } & Record<keyof typeof fields, number | bigint>)[]
      >`
        SELECT t.id, t.name LIKE ${pattern} AS team,
               leader.name LIKE ${pattern} AS leader,
               EXISTS (
                 SELECT 1 FROM TeamMember tm JOIN User u ON u.id = tm.userId
                 WHERE tm.teamId = t.id AND u.name LIKE ${pattern}
               ) AS \`member\`,
               c.name LIKE ${pattern} AS competition, s.name LIKE ${pattern} AS school
        FROM Team t
        JOIN User leader ON leader.id = t.leaderId
        JOIN Competition c ON c.id = t.competitionId
        JOIN School s ON s.id = c.schoolId
        WHERE t.id IN (${Prisma.join(ids)})
      `;
      const matches = new Map(
        rows.map((row) => [row.id, categories.filter((field) => row[field])]),
      );
      return {
        ...page,
        items: items.map((team) => ({
          ...team,
          matchedFields: matches.get(team.id) ?? [],
        })),
      };
    });
  }

  myTeams(userId: number) {
    return this.db.team.findMany({
      where: { OR: [{ leaderId: userId }, { members: { some: { userId } } }] },
      include: teamInclude,
      orderBy: { createdAt: "desc" },
    });
  }

  async team(id: number, schoolId: number, user?: Account) {
    const team = await this.getTeam(this.db, id, schoolId);
    const isMember = team.members.some((member) => member.userId === user?.id);
    if (
      !this.isPublicTeam(team) &&
      !isMember &&
      team.leaderId !== user?.id &&
      !canManage(user, "TEAMS", "RECRUITS")
    ) {
      throw new NotFoundException("errors.teamHidden");
    }
    return team;
  }

  createTeam(user: Account, schoolId: number, data: TeamInput) {
    return this.inCompetition(data.competitionId, async (tx) => {
      const competition = await tx.competition.findUniqueOrThrow({
        where: { id: data.competitionId, schoolId },
      });
      this.competitionOpen(competition);
      await this.assertNoTeam(tx, data.competitionId, user.id);
      const team = await tx.team.create({
        data: {
          ...data,
          leaderId: user.id,
          status: data.maxMember === 1 ? "FULL" : "OPEN",
          members: { create: { userId: user.id } },
          recruit: { create: {} },
        },
        include: teamInclude,
      });
      await tx.competitionActivity.create({
        data: {
          competitionId: data.competitionId,
          userId: user.id,
          kind: "JOIN",
        },
      });
      await notifyReviewers(tx, schoolId, "recruitReview", team.recruit!.id, {
        name: team.name,
        description: team.description ?? "",
        requireText: team.requireText ?? "",
      });
      return team;
    });
  }

  async updateTeam(
    id: number,
    user: Account,
    schoolId: number,
    data: TeamEditInput,
  ) {
    const competitionId = await this.competitionForTeam(id);
    return this.inCompetition(competitionId, async (tx) => {
      const team = await this.getTeam(tx, id, schoolId);
      const admin = canManage(user, "TEAMS");
      if (!admin) {
        this.leader(team, user.id);
        this.competitionOpen(team.competition);
      }
      if (["DISSOLVED", "EXPIRED"].includes(team.status))
        throw new ConflictException("errors.teamEnded");
      if (data.maxMember < team.members.length)
        throw new ConflictException("errors.capacityTooSmall");
      const updated = await tx.team.update({
        where: { id },
        data: {
          ...data,
          status:
            team.status === "CLOSED"
              ? "CLOSED"
              : team.members.length >= data.maxMember
                ? "FULL"
                : "OPEN",
          recruit: admin
            ? undefined
            : {
                upsert: {
                  create: {},
                  update: {
                    reviewStatus: "PENDING",
                    rejectReason: null,
                    reviewedAt: null,
                  },
                },
              },
        },
        include: teamInclude,
      });
      if (!admin && team.recruit?.reviewStatus !== "PENDING")
        await notifyReviewers(
          tx,
          schoolId,
          "recruitReview",
          updated.recruit!.id,
          {
            name: updated.name,
            description: updated.description ?? "",
            requireText: updated.requireText ?? "",
          },
        );
      if (!this.isPublicTeam(team) && this.isPublicTeam(updated))
        await publishRecruitment(tx, team.competition, id);
      return updated;
    });
  }

  async resubmitRecruit(id: number, user: Account, schoolId: number) {
    const competitionId = await this.competitionForTeam(id);
    return this.inCompetition(competitionId, async (tx) => {
      const team = await this.getTeam(tx, id, schoolId);
      this.leader(team, user.id);
      this.competitionOpen(team.competition);
      if (["DISSOLVED", "EXPIRED"].includes(team.status))
        throw new ConflictException("errors.teamEnded");
      const recruit = await tx.recruit.upsert({
        where: { teamId: id },
        create: { teamId: id },
        update: {
          reviewStatus: "PENDING",
          rejectReason: null,
          reviewedAt: null,
        },
      });
      if (team.recruit?.reviewStatus !== "PENDING")
        await notifyReviewers(tx, schoolId, "recruitReview", recruit.id, {
          name: team.name,
          description: team.description ?? "",
          requireText: team.requireText ?? "",
        });
      return recruit;
    });
  }

  async quit(id: number, user: Account, schoolId: number) {
    const competitionId = await this.competitionForTeam(id);
    return this.inCompetition(competitionId, async (tx) => {
      const team = await this.getTeam(tx, id, schoolId);
      if (team.leaderId === user.id)
        throw new ConflictException("errors.leaderMustDissolve");
      const membership = team.members.find(
        (member) => member.userId === user.id,
      );
      if (!membership) throw new ConflictException("errors.alreadyLeft");
      await tx.teamMember.delete({ where: { id: membership.id } });
      if (team.status === "FULL") {
        const updated = await tx.team.update({
          where: { id },
          data: {
            status:
              team.competition.signEnd <= new Date()
                ? "EXPIRED"
                : team.competition.status === "APPROVED"
                  ? "OPEN"
                  : "CLOSED",
          },
        });
        if (this.isPublicTeam({ ...team, status: updated.status }))
          await publishRecruitment(tx, team.competition, id);
      }
      await this.notify(
        tx,
        team.members.map((member) => member.userId),
        "TEAM_UPDATE",
        "notifications.memberLeft",
        { name: user.name, team: team.name },
        id,
        "team",
      );
      return { success: true };
    });
  }

  async dissolve(id: number, user: Account, schoolId: number) {
    const competitionId = await this.competitionForTeam(id);
    return this.inCompetition(competitionId, async (tx) => {
      const team = await this.getTeam(tx, id, schoolId);
      if (!canManage(user, "TEAMS")) this.leader(team, user.id);
      if (team.status === "DISSOLVED") return { success: true };
      await tx.team.update({ where: { id }, data: { status: "DISSOLVED" } });
      await tx.teamMember.deleteMany({ where: { teamId: id } });
      await this.notify(
        tx,
        team.members.map((member) => member.userId),
        "TEAM_UPDATE",
        "notifications.dissolved",
        { team: team.name },
        id,
        "team",
      );
      return { success: true };
    });
  }

  async apply(user: Account, data: z.infer<typeof applicationSchema>) {
    if (user.role !== Role.STUDENT)
      throw new ForbiddenException("errors.studentOnly");
    const competitionId = await this.competitionForTeam(data.teamId);
    return this.inCompetition(competitionId, async (tx) => {
      const team = await this.getTeam(tx, data.teamId, user.schoolId);
      if (!this.isPublicTeam(team))
        throw new ConflictException("errors.recruitUnavailable");
      if (team.leaderId === user.id)
        throw new ConflictException("errors.selfApplication");
      await this.assertNoTeam(tx, competitionId, user.id);
      const existing = await tx.application.findUnique({
        where: { teamId_userId: { teamId: team.id, userId: user.id } },
      });
      if (existing?.status === "PENDING")
        throw new ConflictException("errors.pendingApplication");
      const application = await tx.application.upsert({
        where: { teamId_userId: { teamId: team.id, userId: user.id } },
        create: { ...data, userId: user.id },
        update: { ...data, status: "PENDING", rejectReason: null },
      });
      await tx.competitionActivity.create({
        data: { competitionId, userId: user.id, kind: "APPLY" },
      });
      await this.notify(
        tx,
        [team.leaderId],
        "APPLY",
        "notifications.applicationReceived",
        {
          name: user.name,
          team: team.name,
          intro: application.intro,
          advantage: application.advantage ?? "",
        },
        team.id,
        "teamManagement",
      );
      return application;
    });
  }

  private async listApplications(where: Prisma.ApplicationWhereInput) {
    const applications = await this.db.application.findMany({
      where,
      include: applicationInclude,
      orderBy: { updatedAt: "desc" },
    });
    const now = new Date();
    return applications.map((application) => ({
      ...application,
      endReason:
        application.status === "PENDING"
          ? applicationEndReason(application.team, now)
          : null,
    }));
  }

  myApplications(userId: number) {
    return this.listApplications({ userId });
  }

  async teamApplications(teamId: number, user: Account, schoolId: number) {
    const team = await this.getTeam(this.db, teamId, schoolId);
    if (user.role !== Role.SUPER_ADMIN) this.leader(team, user.id);
    return this.listApplications({ teamId });
  }

  async decideApplication(
    id: number,
    user: Account,
    schoolId: number,
    data: ApplicationDecision,
  ) {
    const record = await this.db.application.findUnique({
      where: { id },
      select: { teamId: true },
    });
    if (!record) throw new NotFoundException("errors.applicationMissing");
    const competitionId = await this.competitionForTeam(record.teamId);
    return this.inCompetition(competitionId, async (tx) => {
      const application = await tx.application.findUniqueOrThrow({
        where: { id },
      });
      const team = await this.getTeam(tx, application.teamId, schoolId);
      if (user.role !== Role.SUPER_ADMIN) this.leader(team, user.id);
      if (application.status !== "PENDING")
        throw new ConflictException("errors.applicationProcessed");
      if (applicationEndReason(team, new Date()))
        throw new ConflictException("errors.teamEnded");
      if (data.status === "ACCEPTED") {
        if (!this.isPublicTeam(team))
          throw new ConflictException("errors.teamUnavailable");
        if (team.members.length >= team.maxMember)
          throw new ConflictException("errors.teamFull");
        await this.assertNoTeam(tx, competitionId, application.userId);
        await tx.teamMember.create({
          data: { teamId: team.id, userId: application.userId },
        });
        await tx.competitionActivity.create({
          data: { competitionId, userId: application.userId, kind: "JOIN" },
        });
        if (team.members.length + 1 >= team.maxMember) {
          await tx.team.update({
            where: { id: team.id },
            data: { status: "FULL" },
          });
        }
        await this.notify(
          tx,
          team.members.map((member) => member.userId),
          "TEAM_UPDATE",
          "notifications.memberJoined",
          { team: team.name },
          team.id,
          "team",
        );
      }
      const result = await tx.application.update({
        where: { id },
        data: {
          status: data.status,
          rejectReason: data.status === "REJECTED" ? data.rejectReason : null,
        },
      });
      await this.notify(
        tx,
        [application.userId],
        "AUDIT_RESULT",
        data.status === "ACCEPTED"
          ? "notifications.applicationAccepted"
          : "notifications.applicationRejected",
        { team: team.name, reason: data.rejectReason ?? "" },
        id,
        "application",
      );
      return result;
    });
  }

  async recruits(schoolId: number, query: ListQuery) {
    const where = {
      team: { competition: { schoolId } },
      reviewStatus: query.reviewStatus,
    };
    const [items, total] = await this.db.$transaction([
      this.db.recruit.findMany({
        where,
        include: { team: { include: teamInclude } },
        ...pageOptions(query),
        orderBy: { id: "desc" },
      }),
      this.db.recruit.count({ where }),
    ]);
    return { items, total, page: query.page, pageSize: query.pageSize };
  }

  auditCompetition(
    id: number,
    user: Account,
    schoolId: number,
    data: AuditInput,
  ) {
    return this.inCompetition(id, async (tx) => {
      const competition = await tx.competition.findUniqueOrThrow({
        where: { id, schoolId },
      });
      if (data.decision === "APPROVE")
        this.competitionOpen({ ...competition, status: "APPROVED" });
      const status = {
        APPROVE: "APPROVED",
        REJECT: "REJECTED",
        OFFLINE: "OFFLINE",
      } as const;
      const result = await tx.competition.update({
        where: { id },
        data: {
          status: status[data.decision],
          rejectReason: data.reason ?? null,
        },
      });
      await notifyReopenedCompetition(tx, competition, result);
      await tx.auditLog.create({
        data: {
          targetType: "COMPETITION",
          targetId: id,
          actorId: user.id,
          decision: data.decision,
          reason: data.reason,
        },
      });
      await this.notify(
        tx,
        [competition.submitterId],
        "AUDIT_RESULT",
        "notifications.competitionReviewed",
        {
          name: competition.name,
          decision: t("decisions." + data.decision),
          reason: data.reason ?? "",
          decisionCode: data.decision,
        },
        id,
        "competition",
      );
      return result;
    });
  }

  async auditRecruit(
    id: number,
    user: Account,
    schoolId: number,
    data: AuditInput,
  ) {
    const recruit = await this.db.recruit.findUnique({
      where: { id },
      select: { teamId: true },
    });
    if (!recruit) throw new NotFoundException("errors.recruitMissing");
    const competitionId = await this.competitionForTeam(recruit.teamId);
    return this.inCompetition(competitionId, async (tx) => {
      const team = await this.getTeam(tx, recruit.teamId, schoolId);
      if (["DISSOLVED", "EXPIRED"].includes(team.status))
        throw new ConflictException("errors.teamEnded");
      if (data.decision === "APPROVE") this.competitionOpen(team.competition);
      const reviewStatus =
        data.decision === "APPROVE" ? "APPROVED" : "REJECTED";
      const result = await tx.recruit.update({
        where: { id },
        data: {
          reviewStatus,
          rejectReason: data.reason ?? null,
          reviewedAt: new Date(),
        },
      });
      const updatedTeam = await tx.team.update({
        where: { id: team.id },
        data: {
          status:
            data.decision === "APPROVE"
              ? team.members.length >= team.maxMember
                ? "FULL"
                : "OPEN"
              : "CLOSED",
        },
      });
      if (
        !this.isPublicTeam(team) &&
        this.isPublicTeam({
          ...team,
          status: updatedTeam.status,
          recruit: result,
        })
      )
        await publishRecruitment(tx, team.competition, team.id);
      await tx.auditLog.create({
        data: {
          targetType: "RECRUIT",
          targetId: id,
          actorId: user.id,
          decision: data.decision,
          reason: data.reason,
        },
      });
      await this.notify(
        tx,
        [team.leaderId],
        "AUDIT_RESULT",
        "notifications.recruitReviewed",
        {
          team: team.name,
          decision: t("decisions." + data.decision),
          reason: data.reason ?? "",
          decisionCode: data.decision,
        },
        id,
        "recruit",
      );
      return result;
    });
  }

  @Cron("0 * * * * *")
  async remindFollowers() {
    const events = await this.db.competition.findMany({
      where: {
        status: "APPROVED",
        signEnd: deadlineWindow(),
        follows: { some: { deadlineNotified: false } },
      },
      select: { id: true },
      orderBy: { id: "asc" },
    });
    for (const { id } of events) {
      await this.inCompetition(id, async (tx) => {
        const event = await tx.competition.findUniqueOrThrow({ where: { id } });
        await notifyDeadline(tx, event);
      });
    }
  }

  @Cron("0 * * * * *")
  async expireTeams() {
    const competitions = await this.db.competition.findMany({
      where: {
        signEnd: { lte: new Date() },
        teams: { some: { status: { in: ["OPEN", "FULL"] } } },
      },
      select: { id: true },
      orderBy: { id: "asc" },
    });
    for (const { id } of competitions) {
      await this.inCompetition(id, async (tx) => {
        await tx.team.updateMany({
          where: {
            competitionId: id,
            competition: { signEnd: { lte: new Date() } },
            status: { in: ["OPEN", "FULL"] },
          },
          data: { status: "EXPIRED" },
        });
      });
    }
    await this.db.session.deleteMany({
      where: { expiresAt: { lte: new Date() } },
    });
  }
}
