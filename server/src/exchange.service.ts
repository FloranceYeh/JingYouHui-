import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Interval } from "@nestjs/schedule";
import type { ExchangeRoom, Prisma } from "@prisma/client";
import { t } from "./i18n";
import { PrismaService } from "./prisma.service";
import type { AuthRequest } from "./auth";

const person = { id: true, name: true, avatar: true } as const;
type Classification = {
  roomType?: "free" | "activity";
  associationType?: "none" | "competition" | "activity" | "custom";
  associationId?: number;
  associationLabel?: string;
};
const eventSelection = {
  id: true,
  name: true,
  status: true,
  schoolId: true,
  poster: true,
} as const;
const summary = {
  host: { select: person },
  speaker: { select: person },
  _count: { select: { registrations: true } },
  competition: { select: eventSelection },
  activity: {
    select: {
      id: true,
      title: true,
      roomType: true,
      schoolId: true,
      competition: { select: eventSelection },
    },
  },
  media: {
    select: { id: true, kind: true, name: true },
    orderBy: { id: "asc" },
  },
} satisfies Prisma.ExchangeRoomInclude;

type Room = Prisma.ExchangeRoomGetPayload<{ include: typeof summary }>;
type Tx = Prisma.TransactionClient;
const missing = () => new NotFoundException("errors.recordMissing");
const ok = { success: true };
const audioLifetimeMs = 10000;

function present(room: Room) {
  const live = room.endsAt.getTime() > Date.now();
  const event =
    room.competition?.schoolId === room.schoolId &&
    room.competition.status === "APPROVED"
      ? room.competition
      : null;
  const activity =
    room.activity?.schoolId === room.schoolId &&
    room.activity.roomType === "activity"
      ? room.activity
      : null;
  const linked = activity?.competition;
  const poster =
    event?.poster ||
    (linked?.schoolId === room.schoolId && linked.status === "APPROVED"
      ? linked.poster
      : null);
  // Inline media references are one-based. Older posts keep their upload order.
  const image =
    Array.from(
      room.body.matchAll(/\[\[media:(\d+)\]\]/g),
      (match) => room.media[Number(match[1]) - 1],
    ).find((item) => item?.kind === "image") ??
    room.media.find((m) => m.kind === "image");
  return {
    roomType: room.roomType,
    registrationCount: room._count.registrations,
    association: event
      ? { type: "competition", id: event.id, label: event.name }
      : activity
        ? { type: "activity", id: activity.id, label: activity.title }
        : room.customAssociation
          ? { type: "custom", id: null, label: room.customAssociation }
          : { type: "none", id: null, label: "" },
    coverUrl:
      poster || (image ? `/api/exchanges/${room.id}/media/${image.id}` : null),
    id: room.id,
    schoolId: room.schoolId,
    title: room.title,
    body: room.body,
    host: room.host,
    createdAt: room.createdAt,
    durationMinutes: room.durationMinutes,
    endsAt: room.endsAt,
    status: live ? "live" : "archived",
    voiceEnabled: live && room.voiceEnabled,
    speaker: live && room.voiceEnabled ? room.speaker : null,
    media: room.media.map((item) => ({
      ...item,
      url: `/api/exchanges/${room.id}/media/${item.id}`,
    })),
  };
}
function host(room: ExchangeRoom, userId: number) {
  if (room.hostId !== userId)
    throw new ForbiddenException("errors.exchangeHost");
}
function live(room: ExchangeRoom) {
  if (room.endsAt.getTime() <= Date.now())
    throw new ConflictException("errors.exchangeEnded");
}
function voice(room: ExchangeRoom) {
  live(room);
  if (!room.voiceEnabled) throw new ConflictException("errors.exchangeSilent");
}

@Injectable()
export class ExchangeService {
  constructor(@Inject(PrismaService) private db: PrismaService) {}

  list(
    schoolId: number,
    query: {
      roomType?: "free" | "activity";
      q?: string;
      status?: "live" | "archived";
      page: number;
      pageSize: number;
    },
  ) {
    const { q, status, page, pageSize } = query;
    const now = new Date();
    // MySQL LIKE interprets wildcards in "contains"; search for the typed characters.
    const keyword = q?.replace(/[\\%_]/g, "\\$&");
    const where: Prisma.ExchangeRoomWhereInput = {
      schoolId,
      roomType: query.roomType,
      endsAt:
        status === "live"
          ? { gt: now }
          : status === "archived"
            ? { lte: now }
            : undefined,
      OR: keyword
        ? [
            { title: { contains: keyword } },
            { body: { contains: keyword } },
            { customAssociation: { contains: keyword } },
            {
              competition: {
                schoolId,
                status: "APPROVED",
                name: { contains: keyword },
              },
            },
            {
              activity: {
                schoolId,
                roomType: "activity",
                title: { contains: keyword },
              },
            },
            { host: { name: { contains: keyword } } },
          ]
        : undefined,
    };
    return this.db.$transaction(async (tx) => {
      const total = await tx.exchangeRoom.count({ where });
      const rooms = await tx.exchangeRoom.findMany({
        where,
        include: summary,
        orderBy: { id: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      });
      return { items: rooms.map(present), total, page, pageSize };
    });
  }

  async detail(req: AuthRequest, id: number) {
    const uid = req.user?.id;
    const room = await this.db.exchangeRoom.findFirst({
      where: { id, schoolId: req.schoolId },
      include: {
        ...summary,
        registrations: {
          where: { userId: uid ?? -1 },
          select: { userId: true },
        },
        comments: {
          where: { hidden: false },
          select: {
            id: true,
            body: true,
            createdAt: true,
            author: { select: person },
          },
          orderBy: { id: "asc" },
        },
        requests: {
          where: {
            OR: [{ userId: uid ?? -1 }, { room: { hostId: uid ?? -1 } }],
          },
          select: { user: { select: person } },
          orderBy: { userId: "asc" },
        },
      },
    });
    if (!room) throw missing();
    const result = present(room);
    return {
      ...result,
      registered: room.registrations.length > 0,
      comments: room.comments,
      requests:
        result.voiceEnabled && uid === room.hostId
          ? room.requests.map((r) => r.user)
          : [],
      requested:
        result.voiceEnabled && room.requests.some((r) => r.user.id === uid),
    };
  }

  async create(
    req: AuthRequest,
    input: Classification & {
      title: string;
      body: string;
      durationMinutes: number;
      voiceEnabled: boolean;
    },
    media: { filename: string; kind: string }[],
  ) {
    const createdAt = new Date();
    const room = await this.db.$transaction(async (tx) =>
      tx.exchangeRoom.create({
        data: {
          title: input.title,
          body: input.body,
          durationMinutes: input.durationMinutes,
          voiceEnabled: input.voiceEnabled,
          roomType: input.roomType,
          ...(await this.associationData(tx, req.schoolId, input)),
          schoolId: req.schoolId,
          hostId: req.user!.id,
          createdAt,
          endsAt: new Date(+createdAt + input.durationMinutes * 60000),
          media: { create: media },
        },
        include: summary,
      }),
    );
    return {
      ...present(room),
      registered: false,
      comments: [],
      requests: [],
      requested: false,
    };
  }

  async media(schoolId: number, roomId: number, id: number) {
    const file = await this.db.exchangeMedia.findFirst({
      where: { id, roomId, room: { schoolId } },
      select: { filename: true, kind: true, name: true },
    });
    if (!file) throw missing();
    return file;
  }

  async associations(schoolId: number, q: string, excludeId?: number) {
    const keyword = q.replace(/[\\%_]/g, "\\$&");
    const [events, activities] = await Promise.all([
      this.db.competition.findMany({
        where: { schoolId, status: "APPROVED", name: { contains: keyword } },
        select: { id: true, name: true },
        take: 30,
        orderBy: { id: "desc" },
      }),
      this.db.exchangeRoom.findMany({
        where: {
          schoolId,
          roomType: "activity",
          title: { contains: keyword },
          id: excludeId ? { not: excludeId } : undefined,
        },
        select: { id: true, title: true },
        take: 30,
        orderBy: { id: "desc" },
      }),
    ]);
    return {
      items: [
        ...events.map((e) => ({
          type: "competition",
          id: e.id,
          label: e.name,
        })),
        ...activities.map((a) => ({
          type: "activity",
          id: a.id,
          label: a.title,
        })),
      ],
    };
  }

  private async associationData(
    tx: Tx,
    schoolId: number,
    input: Classification,
    roomId?: number,
  ) {
    const { associationType, associationId, associationLabel } = input;
    if (!associationType) {
      if (associationId || associationLabel)
        throw new BadRequestException("errors.exchangeAssociation");
      return {};
    }
    const result: {
      competitionId: number | null;
      activityId: number | null;
      customAssociation: string | null;
    } = { competitionId: null, activityId: null, customAssociation: null };
    if (associationType === "custom") {
      if (!associationLabel)
        throw new BadRequestException("errors.exchangeAssociation");
      result.customAssociation = associationLabel;
    } else if (associationType === "competition") {
      if (
        !associationId ||
        !(await tx.competition.findFirst({
          where: { schoolId, id: associationId, status: "APPROVED" },
          select: { id: true },
        }))
      )
        throw missing();
      result.competitionId = associationId;
    } else if (associationType === "activity") {
      if (
        !associationId ||
        associationId === roomId ||
        !(await tx.exchangeRoom.findFirst({
          where: { schoolId, id: associationId, roomType: "activity" },
          select: { id: true },
        }))
      )
        throw missing();
      result.activityId = associationId;
    }
    return result;
  }

  register(req: AuthRequest, id: number) {
    return this.locked(req, id, async (tx, room, uid) => {
      const existing = await tx.exchangeRegistration.findUnique({
        where: { roomId_userId: { roomId: id, userId: uid } },
      });
      if (existing) return ok;
      live(room);
      if (room.roomType !== "activity")
        throw new BadRequestException("errors.exchangeNotActivity");
      await tx.exchangeRegistration.create({
        data: { roomId: id, userId: uid },
      });
      const values = { room: room.title };
      await tx.message.create({
        data: {
          userId: uid,
          type: "SYSTEM",
          followSchoolId: room.schoolId,
          targetType: "EXCHANGE",
          relatedId: id,
          title: t("exchangeNotice.title"),
          content: t("exchangeNotice.content", values),
        },
      });
      return ok;
    });
  }

  private locked<T>(
    req: AuthRequest,
    id: number,
    apply: (tx: Tx, room: ExchangeRoom, uid: number) => Promise<T>,
  ) {
    return this.db.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<
        { id: number }[]
      >`SELECT id FROM ExchangeRoom WHERE id=${id} AND schoolId=${req.schoolId} FOR UPDATE`;
      if (!rows.length) throw missing();
      const room = await tx.exchangeRoom.findUniqueOrThrow({ where: { id } });
      return apply(tx, room, req.user!.id);
    });
  }

  edit(
    req: AuthRequest,
    id: number,
    input: Classification & {
      durationMinutes?: number;
      voiceEnabled?: boolean;
    },
    end = false,
  ) {
    return this.locked(req, id, async (tx, room, uid) => {
      host(room, uid);
      live(room);
      const endsAt = end
        ? new Date()
        : input.durationMinutes === undefined
          ? room.endsAt
          : new Date(+room.createdAt + input.durationMinutes * 60000);
      const enabled =
        +endsAt > Date.now() && (input.voiceEnabled ?? room.voiceEnabled);
      if (!enabled) {
        await tx.exchangeMicRequest.deleteMany({ where: { roomId: id } });
        await tx.exchangeAudio.deleteMany({ where: { roomId: id } });
      }
      await tx.exchangeRoom.update({
        where: { id },
        data: {
          roomType: input.roomType,
          ...(await this.associationData(tx, req.schoolId, input, id)),
          durationMinutes: input.durationMinutes,
          endsAt,
          voiceEnabled: enabled,
          ...(!enabled ? { speakerId: null } : {}),
        },
      });
      return ok;
    });
  }

  async comment(req: AuthRequest, id: number, body: string) {
    const inserted = await this.db.$executeRaw`
      INSERT INTO ExchangeComment (roomId, authorId, body)
      SELECT id, ${req.user!.id}, ${body} FROM ExchangeRoom
      WHERE id = ${id} AND schoolId = ${req.schoolId}
    `;
    if (!inserted) throw missing();
    return ok;
  }
  hide(req: AuthRequest, id: number, commentId: number) {
    return this.locked(req, id, async (tx, room, uid) => {
      host(room, uid);
      const result = await tx.exchangeComment.updateMany({
        where: { id: commentId, roomId: id },
        data: { hidden: true },
      });
      if (!result.count) throw missing();
      return ok;
    });
  }

  requestMic(req: AuthRequest, id: number) {
    return this.locked(req, id, async (tx, room, uid) => {
      voice(room);
      if (room.hostId === uid || room.speakerId === uid)
        throw new ConflictException("errors.exchangeOnMic");
      await tx.exchangeMicRequest.upsert({
        where: { roomId_userId: { roomId: id, userId: uid } },
        create: { roomId: id, userId: uid },
        update: {},
      });
      return ok;
    });
  }
  approve(req: AuthRequest, id: number, userId: number) {
    return this.locked(req, id, async (tx, room, uid) => {
      host(room, uid);
      voice(room);
      if (room.speakerId !== null)
        throw new ConflictException("errors.exchangeMicFull");
      await tx.exchangeMicRequest.delete({
        where: { roomId_userId: { roomId: id, userId } },
      });
      await tx.exchangeRoom.update({
        where: { id },
        data: { speakerId: userId },
      });
      return ok;
    });
  }
  removeMic(req: AuthRequest, id: number, userId: number) {
    return this.locked(req, id, async (tx, room, uid) => {
      if (uid !== userId) host(room, uid);
      voice(room);
      await tx.exchangeMicRequest.deleteMany({ where: { roomId: id, userId } });
      if (userId === room.speakerId) {
        await tx.exchangeRoom.update({
          where: { id },
          data: { speakerId: null },
        });
        await tx.exchangeAudio.deleteMany({ where: { roomId: id, userId } });
      }
      return ok;
    });
  }

  publishAudio(req: AuthRequest, id: number, file?: Express.Multer.File) {
    return this.locked(req, id, async (tx, room, uid) => {
      voice(room);
      if (uid !== room.hostId && uid !== room.speakerId)
        throw new ForbiddenException("errors.exchangeMic");
      const mime = file?.mimetype.split(";")[0];
      if (
        !file?.size ||
        !mime ||
        !["audio/webm", "audio/mp4", "audio/ogg"].includes(mime)
      )
        throw new BadRequestException("errors.exchangeAudioType");
      const recent = await tx.exchangeAudio.count({
        where: {
          roomId: id,
          userId: uid,
          createdAt: { gte: new Date(Date.now() - 1000) },
        },
      });
      if (recent >= 4) throw new ConflictException("errors.exchangeAudioRate");
      await tx.exchangeAudio.create({
        data: {
          roomId: id,
          userId: uid,
          mime,
          data: new Uint8Array(file.buffer),
        },
      });
      return ok;
    });
  }

  listen(schoolId: number, id: number, after?: number) {
    return this.db.$transaction(async (tx) => {
      const room = await tx.exchangeRoom.findFirst({ where: { id, schoolId } });
      if (!room) throw missing();
      voice(room);
      const where = {
        roomId: id,
        createdAt: { gte: new Date(Date.now() - audioLifetimeMs) },
      };
      if (after === undefined) {
        const latest = await tx.exchangeAudio.findFirst({
          where,
          orderBy: { seq: "desc" },
          select: { seq: true },
        });
        return { chunks: [], cursor: latest?.seq ?? 0 };
      }
      const rows = await tx.exchangeAudio.findMany({
        where: { ...where, seq: { gt: after } },
        orderBy: { seq: "asc" },
        take: 8,
        select: { seq: true, userId: true, mime: true, data: true },
      });
      return {
        chunks: rows.map((r) => ({
          ...r,
          data: Buffer.from(r.data).toString("base64"),
        })),
        cursor: rows.at(-1)?.seq ?? after,
      };
    });
  }

  @Interval(10000)
  async discardOldAudio() {
    await this.db.exchangeAudio.deleteMany({
      where: { createdAt: { lt: new Date(Date.now() - audioLifetimeMs) } },
    });
  }
}
