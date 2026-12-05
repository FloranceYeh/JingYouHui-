import {
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  Inject,
  NotFoundException,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
  Req,
} from "@nestjs/common";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { SchoolPublic, type AuthRequest, publicUserSelect } from "./auth";
import { PrismaService } from "./prisma.service";
import { parse, querySchema } from "./validation";
import { eventHeat, windowStart } from "./highlight-rules";

const rankingQuery = querySchema
  .pick({ page: true, pageSize: true, keyword: true, level: true, type: true })
  .extend({
    college: z.string().trim().max(100).optional(),
    window: z.enum(["all", "7d", "14d", "1m", "2m"]).default("14d"),
  });

function school(req: AuthRequest) {
  return req.user?.schoolId ?? req.schoolId;
}

function rankedPage<T>(rows: T[], page: number, pageSize: number) {
  return {
    items: rows.slice((page - 1) * pageSize, page * pageSize),
    total: rows.length,
    page,
    pageSize,
  };
}

@Controller("highlights")
export class HighlightsController {
  constructor(@Inject(PrismaService) private readonly db: PrismaService) {}

  @SchoolPublic()
  @Get("people")
  async people(@Req() req: AuthRequest, @Query() raw: unknown) {
    const q = parse(rankingQuery, raw);
    const schoolId = school(req);
    const eligible = { schoolId, disabled: false };
    const where = {
      ...eligible,
      college: q.college,
      name: q.keyword ? { contains: q.keyword } : undefined,
    };
    const [people, likes, colleges] = await this.db.$transaction([
      this.db.user.findMany({ where, select: publicUserSelect }),
      this.db.profileLike.groupBy({
        by: ["targetId"],
        where: { target: where, actor: { schoolId } },
        _sum: { weight: true },
      }),
      this.db.user.groupBy({
        by: ["college"],
        where: eligible,
        orderBy: { college: "asc" },
      }),
    ]);
    const totals = new Map(likes.map((l) => [l.targetId, l._sum.weight ?? 0]));
    const ranked = people
      .map((u) => ({ ...u, popularity: totals.get(u.id) ?? 0 }))
      .sort((a, b) => b.popularity - a.popularity || a.id - b.id);
    return {
      ...rankedPage(ranked, q.page, q.pageSize),
      colleges: colleges.map((c) => c.college),
    };
  }

  @SchoolPublic()
  @Get("events")
  async events(@Req() req: AuthRequest, @Query() raw: unknown) {
    const q = parse(rankingQuery, raw);
    const now = new Date();
    const start = windowStart(q.window, now);
    const schoolId = school(req);
    const where: Prisma.CompetitionWhereInput = {
      schoolId,
      status: "APPROVED",
      level: q.level,
      type: q.type,
      name: q.keyword ? { contains: q.keyword } : undefined,
    };
    const [events, activities] = await this.db.$transaction([
      this.db.competition.findMany({
        where,
        select: {
          id: true,
          name: true,
          type: true,
          level: true,
          signEnd: true,
          poster: true,
          _count: {
            select: {
              teams: {
                where: {
                  status: "OPEN",
                  recruit: { reviewStatus: "APPROVED" },
                },
              },
            },
          },
        },
      }),
      this.db.competitionActivity.groupBy({
        by: ["competitionId", "userId", "kind"],
        where: {
          competition: where,
          user: { schoolId },
          ...(start
            ? { createdAt: { gte: start, lte: now } }
            : { OR: [{ createdAt: null }, { createdAt: { lte: now } }] }),
        },
      }),
    ]);
    const heat = eventHeat(activities);
    const applicants = new Map<number, number>();
    for (const row of activities) {
      if (row.kind === "APPLY")
        applicants.set(
          row.competitionId,
          (applicants.get(row.competitionId) ?? 0) + 1,
        );
    }
    const ranked = events
      .map(({ _count, ...event }) => ({
        ...event,
        applicants: applicants.get(event.id) ?? 0,
        heat: heat.get(event.id) ?? 0,
        closed: event.signEnd <= now,
        recruitingTeams: event.signEnd <= now ? 0 : _count.teams,
      }))
      .sort((a, b) => b.heat - a.heat || a.id - b.id);
    return rankedPage(ranked, q.page, q.pageSize);
  }

  @Put("people/:id/like")
  like(@Req() req: AuthRequest, @Param("id", ParseIntPipe) id: number) {
    return this.setLike(req, id, true);
  }
  @Delete("people/:id/like")
  unlike(@Req() req: AuthRequest, @Param("id", ParseIntPipe) id: number) {
    return this.setLike(req, id, false);
  }
  private setLike(req: AuthRequest, targetId: number, enabled: boolean) {
    const { id: actorId, schoolId } = req.user!;
    if (targetId === actorId) throw new ConflictException("errors.selfLike");
    return this.db.$transaction(async (tx) => {
      const target = await tx.$queryRaw<
        { id: number }[]
      >`SELECT id FROM User WHERE id=${targetId} AND schoolId=${schoolId} AND disabled=false FOR UPDATE`;
      if (!target.length) throw new NotFoundException("errors.userMissing");
      const pair = { targetId, actorId };
      if (enabled) {
        const shared = await tx.team.findFirst({
          where: {
            competition: { schoolId },
            status: { not: "DISSOLVED" },
            AND: [
              { members: { some: { userId: actorId } } },
              { members: { some: { userId: targetId } } },
            ],
          },
          select: { id: true },
        });
        await tx.profileLike.createMany({
          data: [{ ...pair, weight: shared ? 2 : 1 }],
          skipDuplicates: true,
        });
      } else await tx.profileLike.deleteMany({ where: pair });
      return { liked: enabled };
    });
  }

  @Post("events/:id/view")
  async view(
    @Req() req: AuthRequest,
    @Param("id", ParseIntPipe) competitionId: number,
  ) {
    const { id: userId, schoolId } = req.user!;
    const event = await this.db.competition.findFirst({
      where: { id: competitionId, schoolId, status: "APPROVED" },
      select: { id: true },
    });
    if (!event) throw new NotFoundException("errors.competitionHidden");
    await this.db.competitionActivity.create({
      data: { competitionId, userId, kind: "VIEW" },
    });
    return { success: true };
  }

  @SchoolPublic()
  @Get("events/:id/discussion")
  async discussion(
    @Req() req: AuthRequest,
    @Param("id", ParseIntPipe) competitionId: number,
    @Query() raw: unknown,
  ) {
    const { page, pageSize } = parse(querySchema, raw);
    const schoolId = school(req);
    const where = {
      competitionId,
      kind: "DISCUSSION" as const,
      user: { schoolId },
    };
    const [event, items, total] = await this.db.$transaction([
      this.db.competition.findFirst({
        where: { id: competitionId, schoolId, status: "APPROVED" },
        select: { id: true },
      }),
      this.db.competitionActivity.findMany({
        where: { ...where, competition: { schoolId, status: "APPROVED" } },
        select: {
          id: true,
          body: true,
          createdAt: true,
          user: { select: { id: true, name: true } },
        },
        orderBy: { id: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.db.competitionActivity.count({
        where: { ...where, competition: { schoolId, status: "APPROVED" } },
      }),
    ]);
    if (!event) throw new NotFoundException("errors.competitionHidden");
    return { items, total, page, pageSize };
  }
  @Post("events/:id/discussion")
  async comment(
    @Req() req: AuthRequest,
    @Param("id", ParseIntPipe) competitionId: number,
    @Body() raw: unknown,
  ) {
    const { body } = parse(
      z.object({ body: z.string().trim().min(1).max(1000) }),
      raw,
    );
    const user = req.user!;
    return this.db.$transaction(async (tx) => {
      const event = await tx.$queryRaw<
        { id: number }[]
      >`SELECT id FROM Competition WHERE id=${competitionId} AND schoolId=${user.schoolId} AND status='APPROVED' FOR UPDATE`;
      if (!event.length)
        throw new NotFoundException("errors.competitionHidden");
      return tx.competitionActivity.create({
        data: { competitionId, userId: user.id, kind: "DISCUSSION", body },
        select: { id: true },
      });
    });
  }
}
