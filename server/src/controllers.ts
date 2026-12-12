import { t } from "./i18n";
import {
  BadRequestException,
  ForbiddenException,
  Logger,
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  NotFoundException,
  Param,
  PayloadTooLargeException,
  ParseIntPipe,
  Patch,
  Post,
  Put,
  Query,
  Req,
  Res,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import type {} from "multer";
import type { Response } from "express";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { randomUUID } from "node:crypto";
import { mkdir, open, unlink, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
import sharp from "sharp";
import {
  Admin,
  AuthRequest,
  AuthService,
  accountSelect,
  ownProfileSelect,
  portfolioSelect,
  Public,
  SchoolPublic,
  publicUserSelect,
} from "./auth";
import { AdmissionService } from "./admission.service";
import { CommunityService } from "./community.service";
import { PrismaService } from "./prisma.service";
import {
  parse,
  applicationSchema,
  admissionQuerySchema,
  admissionAuditSchema,
  auditSchema,
  competitionSchema,
  commentSchema,
  commentCursorSchema,
  adminCompetitionEditSchema,
  accessSchema,
  permissionSchema,
  decisionSchema,
  loginSchema,
  changePasswordSchema,
  profileSchema,
  basicProfileSchema,
  messageBatchSchema,
  notificationQuerySchema,
  querySchema,
  registerSchema,
  teamEditSchema,
  teamSchema,
} from "./validation";

// A highlights link always follows the signed-in user's home school, including
// when a site administrator has selected a different school for management.
function publicDetailSchool(req: AuthRequest) {
  return req.query.scope === "campus"
    ? (req.user?.schoolId ?? req.schoolId)
    : req.schoolId;
}

const imageLimits = {
  avatar: { bytes: 2 * 1024 ** 2, side: 512 },
  poster: { bytes: 5 * 1024 ** 2, side: 2560 },
  portfolio: { bytes: 5 * 1024 ** 2, side: 2560 },
};
const competitionPosterUpload = FileInterceptor("poster", {
  limits: { files: 1, fileSize: imageLimits.poster.bytes, fields: 8 },
});

const portfolioDirectory = join(process.cwd(), "portfolio-uploads");
const portfolioLimit = 6;

function withUploadedImage<T>(
  file: Express.Multer.File,
  purpose: keyof typeof imageLimits,
  save: (path: string) => Promise<T>,
) {
  return storeImage(file, purpose, join(process.cwd(), "uploads"), (filename) =>
    save("/uploads/" + filename),
  );
}

async function storeImage<T>(
  file: Express.Multer.File,
  purpose: keyof typeof imageLimits,
  directory: string,
  save: (filename: string) => Promise<T>,
): Promise<T> {
  const { fileTypeFromBuffer } = await import("file-type");
  const typeError =
    purpose === "portfolio"
      ? "errors.portfolioFileType"
      : `errors.${purpose}Type`;
  const type = await fileTypeFromBuffer(file.buffer).catch(() => undefined);
  if (!type || !["image/png", "image/jpeg", "image/webp"].includes(type.mime)) {
    throw new BadRequestException(typeError);
  }
  const { bytes, side } = imageLimits[purpose];
  // Publish only pixels decoded from the first frame. Sharp drops input metadata
  // by default, and original container bytes never reach the uploads directory.
  const encoded = await sharp(file.buffer, {
    limitInputPixels: 50_000_000,
    failOn: "warning",
  })
    .autoOrient()
    .resize(side, side, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 90 })
    .timeout({ seconds: 10 })
    .toBuffer()
    .catch((error: Error) => {
      throw new BadRequestException(
        error.message === "Input image exceeds pixel limit"
          ? "errors.imagePixels"
          : typeError,
      );
    });
  if (encoded.length > bytes)
    throw new PayloadTooLargeException(`errors.${purpose}TooLarge`);
  const filename = randomUUID() + ".webp";
  const destination = join(directory, filename);
  await mkdir(directory, { recursive: true });
  try {
    await writeFile(destination, encoded);
    return await save(filename);
  } catch (error) {
    await unlink(destination).catch((cleanupError: NodeJS.ErrnoException) => {
      if (cleanupError.code !== "ENOENT")
        Logger.warn(cleanupError.message, "Upload cleanup");
    });
    throw error;
  }
}

@Controller("schools")
export class SchoolsController {
  constructor(@Inject(PrismaService) private readonly db: PrismaService) {}
  @Public()
  @Get()
  list() {
    return this.db.school.findMany({ orderBy: { id: "asc" } });
  }
}

@ApiTags(t("docs.account"))
@Controller("auth")
export class AuthController {
  constructor(
    @Inject(AuthService) private readonly auth: AuthService,
    @Inject(AdmissionService) private readonly admissions: AdmissionService,
    @Inject(PrismaService) private readonly db: PrismaService,
  ) {}
  @Public()
  @Post("register")
  register(@Body() body: unknown) {
    return this.admissions.submit(parse(registerSchema, body));
  }
  @Public()
  @Post("login")
  login(@Body() body: unknown) {
    return this.auth.login(parse(loginSchema, body));
  }
  @ApiBearerAuth()
  @Get("me")
  me(@Req() req: AuthRequest) {
    return this.db.user.findUniqueOrThrow({
      where: { id: req.user!.id },
      select: ownProfileSelect,
    });
  }
  @Post("logout")
  async logout(@Req() req: AuthRequest) {
    await this.db.session.deleteMany({
      where: { tokenHash: req.sessionHash! },
    });
    return { success: true };
  }
  @Post("password")
  changePassword(@Req() req: AuthRequest, @Body() body: unknown) {
    return this.auth.changePassword(
      req.user!,
      req.sessionHash!,
      parse(changePasswordSchema, body),
    );
  }
  @Post("logout-others")
  logoutOthers(@Req() req: AuthRequest) {
    return this.auth.logoutOthers(req.user!, req.sessionHash!);
  }
}

@ApiTags(t("docs.users"))
@Controller("users")
export class UsersController {
  constructor(@Inject(PrismaService) private readonly db: PrismaService) {}
  @Post("profile/images/:section")
  @UseInterceptors(
    FileInterceptor("file", {
      limits: { files: 1, fields: 0, fileSize: imageLimits.portfolio.bytes },
    }),
  )
  async addImage(
    @Req() req: AuthRequest,
    @Param("section") section: string,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    if (section !== "achievements" && section !== "experience")
      throw new BadRequestException("errors.portfolioSection");
    if (!file) throw new BadRequestException("errors.portfolioFileRequired");
    const userId = req.user!.id;
    return storeImage(file, "portfolio", portfolioDirectory, (filename) =>
      this.db.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM User WHERE id = ${userId} FOR UPDATE`;
        if (
          (await tx.portfolioImage.count({ where: { userId, section } })) >=
          portfolioLimit
        )
          throw new BadRequestException("errors.portfolioLimit");
        return tx.portfolioImage.create({
          data: { userId, section, filename },
          select: { id: true, section: true },
        });
      }),
    );
  }

  @Delete("profile/images/:imageId")
  async removeImage(
    @Req() req: AuthRequest,
    @Param("imageId", ParseIntPipe) id: number,
  ) {
    const { filename } = await this.db.portfolioImage.delete({
      where: { id, userId: req.user!.id },
      select: { filename: true },
    });
    await unlink(join(portfolioDirectory, basename(filename))).catch(
      (error: NodeJS.ErrnoException) => {
        if (error.code !== "ENOENT")
          Logger.warn(error.message, "Portfolio image cleanup");
      },
    );
    return { success: true };
  }

  @SchoolPublic()
  @Get(":id/images/:imageId")
  async image(
    @Req() req: AuthRequest,
    @Param("id", ParseIntPipe) userId: number,
    @Param("imageId", ParseIntPipe) id: number,
    @Res({ passthrough: true }) res: Response,
  ) {
    const image = await this.db.portfolioImage.findFirstOrThrow({
      where: { id, userId, user: { schoolId: req.schoolId } },
      select: { filename: true },
    });
    const file = await open(
      join(portfolioDirectory, basename(image.filename)),
      "r",
    ).catch((error: NodeJS.ErrnoException) => {
      if (error.code === "ENOENT")
        throw new NotFoundException("errors.recordMissing");
      throw error;
    });
    res.set("Cache-Control", "private, no-store");
    res.type(image.filename);
    return new StreamableFile(file.createReadStream());
  }

  @Patch("profile")
  update(@Req() req: AuthRequest, @Body() body: unknown) {
    return this.db.user.update({
      where: { id: req.user!.id },
      data: parse(profileSchema, body),
      select: ownProfileSelect,
    });
  }
  @SchoolPublic()
  @Get(":id")
  async detail(@Req() req: AuthRequest, @Param("id", ParseIntPipe) id: number) {
    const user = await this.db.user.findUnique({
      where: { id, schoolId: publicDetailSchool(req) },
      select: { ...publicUserSelect, ...portfolioSelect },
    });
    if (!user) throw new NotFoundException("errors.userMissing");
    const [score, like] = await this.db.$transaction([
      this.db.profileLike.aggregate({
        where: { targetId: id, actor: { schoolId: user.schoolId } },
        _sum: { weight: true },
      }),
      this.db.profileLike.findUnique({
        where: {
          actorId_targetId: { actorId: req.user?.id ?? 0, targetId: id },
        },
        select: { weight: true },
      }),
    ]);
    return { ...user, popularity: score._sum.weight ?? 0, liked: !!like };
  }
}

@ApiTags(t("docs.competitions"))
@Controller("competitions")
export class CompetitionsController {
  constructor(
    @Inject(CommunityService) private readonly community: CommunityService,
  ) {}
  @SchoolPublic()
  @Get()
  list(@Req() req: AuthRequest, @Query() query: unknown) {
    return this.community.competitions(
      req.schoolId,
      parse(querySchema, query),
      false,
      req.user?.id,
    );
  }
  @Get("following")
  following(@Req() req: AuthRequest, @Query() query: unknown) {
    return this.community.followedCompetitions(
      req.schoolId,
      req.user!.id,
      parse(querySchema, query),
    );
  }
  @Put(":id/follow")
  follow(@Req() req: AuthRequest, @Param("id", ParseIntPipe) id: number) {
    return this.community.setFollow(
      id,
      publicDetailSchool(req),
      req.user!.id,
      true,
    );
  }
  @Delete(":id/follow")
  unfollow(@Req() req: AuthRequest, @Param("id", ParseIntPipe) id: number) {
    return this.community.setFollow(
      id,
      publicDetailSchool(req),
      req.user!.id,
      false,
    );
  }
  @Post()
  @UseInterceptors(competitionPosterUpload)
  create(
    @Req() req: AuthRequest,
    @Body() body: unknown,
    @UploadedFile() poster?: Express.Multer.File,
  ) {
    const data = parse(competitionSchema, body);
    const save = (path?: string) =>
      this.community.createCompetition(req.user!, req.schoolId, data, path);
    return poster ? withUploadedImage(poster, "poster", save) : save();
  }
  @SchoolPublic()
  @Get(":id/teams")
  teams(
    @Req() req: AuthRequest,
    @Param("id", ParseIntPipe) id: number,
    @Query() query: unknown,
  ) {
    return this.community.teams(req.schoolId, {
      ...parse(querySchema, query),
      competitionId: id,
    });
  }
  @SchoolPublic()
  @Get(":id")
  detail(@Req() req: AuthRequest, @Param("id", ParseIntPipe) id: number) {
    return this.community.competition(id, publicDetailSchool(req), req.user);
  }
  @SchoolPublic()
  @Get(":id/comments")
  comments(
    @Req() req: AuthRequest,
    @Param("id", ParseIntPipe) id: number,
    @Query() query: unknown,
  ) {
    return this.community.comments(
      "competition",
      id,
      req.schoolId,
      parse(commentCursorSchema, query).before,
    );
  }
  @Delete(":id/comments/:commentId")
  deleteComment(
    @Req() req: AuthRequest,
    @Param("id", ParseIntPipe) id: number,
    @Param("commentId", ParseIntPipe) commentId: number,
  ) {
    return this.community.deleteComment(
      "competition",
      id,
      req.schoolId,
      req.user!.id,
      commentId,
    );
  }
  @Post(":id/comments")
  addComment(
    @Req() req: AuthRequest,
    @Param("id", ParseIntPipe) id: number,
    @Body() body: unknown,
  ) {
    return this.community.addComment(
      "competition",
      id,
      req.schoolId,
      req.user!.id,
      parse(commentSchema, body).body,
    );
  }
}

@ApiTags(t("docs.teams"))
@Controller("teams")
export class TeamsController {
  constructor(
    @Inject(CommunityService) private readonly community: CommunityService,
  ) {}
  @SchoolPublic()
  @Get()
  list(@Req() req: AuthRequest, @Query() query: unknown) {
    return this.community.teams(req.schoolId, parse(querySchema, query));
  }
  @Get("my")
  mine(@Req() req: AuthRequest) {
    return this.community.myTeams(req.user!.id);
  }
  @Post()
  create(@Req() req: AuthRequest, @Body() body: unknown) {
    return this.community.createTeam(
      req.user!,
      req.schoolId,
      parse(teamSchema, body),
    );
  }
  @SchoolPublic()
  @Get(":id")
  detail(@Req() req: AuthRequest, @Param("id", ParseIntPipe) id: number) {
    return this.community.team(id, req.schoolId, req.user);
  }
  @SchoolPublic()
  @Get(":id/comments")
  comments(
    @Req() req: AuthRequest,
    @Param("id", ParseIntPipe) id: number,
    @Query() query: unknown,
  ) {
    return this.community.comments(
      "team",
      id,
      req.schoolId,
      parse(commentCursorSchema, query).before,
    );
  }
  @Delete(":id/comments/:commentId")
  deleteComment(
    @Req() req: AuthRequest,
    @Param("id", ParseIntPipe) id: number,
    @Param("commentId", ParseIntPipe) commentId: number,
  ) {
    return this.community.deleteComment(
      "team",
      id,
      req.schoolId,
      req.user!.id,
      commentId,
    );
  }
  @Post(":id/comments")
  addComment(
    @Req() req: AuthRequest,
    @Param("id", ParseIntPipe) id: number,
    @Body() body: unknown,
  ) {
    return this.community.addComment(
      "team",
      id,
      req.schoolId,
      req.user!.id,
      parse(commentSchema, body).body,
    );
  }
  @Patch(":id")
  update(
    @Req() req: AuthRequest,
    @Param("id", ParseIntPipe) id: number,
    @Body() body: unknown,
  ) {
    return this.community.updateTeam(
      id,
      req.user!,
      req.schoolId,
      parse(teamEditSchema, body),
    );
  }
  @Post(":id/recruit")
  recruit(@Req() req: AuthRequest, @Param("id", ParseIntPipe) id: number) {
    return this.community.resubmitRecruit(id, req.user!, req.schoolId);
  }
  @Post(":id/quit")
  quit(@Req() req: AuthRequest, @Param("id", ParseIntPipe) id: number) {
    return this.community.quit(id, req.user!, req.schoolId);
  }
  @Post(":id/dissolve")
  dissolve(@Req() req: AuthRequest, @Param("id", ParseIntPipe) id: number) {
    return this.community.dissolve(id, req.user!, req.schoolId);
  }
}

@ApiTags(t("docs.applications"))
@Controller("applications")
export class ApplicationsController {
  constructor(
    @Inject(CommunityService) private readonly community: CommunityService,
  ) {}
  @Post()
  create(@Req() req: AuthRequest, @Body() body: unknown) {
    return this.community.apply(req.user!, parse(applicationSchema, body));
  }
  @Get("my")
  mine(@Req() req: AuthRequest) {
    return this.community.myApplications(req.user!.id);
  }
  @Get("team/:id")
  team(@Req() req: AuthRequest, @Param("id", ParseIntPipe) id: number) {
    return this.community.teamApplications(id, req.user!, req.schoolId);
  }
  @Patch(":id")
  decide(
    @Req() req: AuthRequest,
    @Param("id", ParseIntPipe) id: number,
    @Body() body: unknown,
  ) {
    return this.community.decideApplication(
      id,
      req.user!,
      req.schoolId,
      parse(decisionSchema, body),
    );
  }
}

@ApiTags(t("docs.messages"))
@Controller("messages")
export class MessagesController {
  constructor(@Inject(PrismaService) private readonly db: PrismaService) {}
  private inbox(req: AuthRequest) {
    return {
      userId: req.user!.id,
      OR: [{ schoolId: null }, { schoolId: req.schoolId }],
    };
  }
  @Get()
  async list(@Req() req: AuthRequest, @Query() query: unknown) {
    const { page, pageSize } = parse(querySchema, query);
    const where = { ...this.inbox(req), isDeleted: false };
    const [items, total] = await this.db.$transaction([
      this.db.message.findMany({
        where,
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      }),
      this.db.message.count({ where }),
    ]);
    return { items, total, page, pageSize };
  }
  @Get("notifications")
  async notifications(@Req() req: AuthRequest, @Query() query: unknown) {
    const { since } = parse(notificationQuerySchema, query);
    const checkedAt = Date.now();
    if (since === undefined || since >= checkedAt)
      return { items: [], checkedAt };
    const items = await this.db.message.findMany({
      where: {
        ...this.inbox(req),
        isRead: false,
        isDeleted: false,
        createdAt: {
          gte: new Date(Math.max(since, checkedAt - 86400000)),
          lte: new Date(checkedAt),
        },
      },
      take: 100,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    });
    return { items, checkedAt };
  }
  @Get("unread-count")
  async unread(@Req() req: AuthRequest) {
    return {
      count: await this.db.message.count({
        where: { ...this.inbox(req), isRead: false, isDeleted: false },
      }),
    };
  }

  @Patch("batch")
  async batch(@Req() req: AuthRequest, @Body() body: unknown) {
    const { ids, action } = parse(messageBatchSchema, body);
    await this.db.message.updateMany({
      where: { id: { in: ids }, ...this.inbox(req), isDeleted: false },
      data: action === "read" ? { isRead: true } : { isDeleted: true },
    });
    return { success: true };
  }

  @Patch(":id/read")
  async read(@Req() req: AuthRequest, @Param("id", ParseIntPipe) id: number) {
    const result = await this.db.message.updateMany({
      where: { id, ...this.inbox(req), isDeleted: false },
      data: { isRead: true },
    });
    if (!result.count) throw new NotFoundException("errors.messageMissing");
    return { success: true };
  }

  @Delete(":id")
  async remove(@Req() req: AuthRequest, @Param("id", ParseIntPipe) id: number) {
    // Preserve followEventKey so the same event cannot recreate the message.
    const result = await this.db.message.updateMany({
      where: { id, ...this.inbox(req) },
      data: { isDeleted: true },
    });
    if (!result.count) throw new NotFoundException("errors.messageMissing");
    return { success: true };
  }
}

@ApiTags(t("docs.admin"))
@ApiBearerAuth()
@Admin()
@Controller("admin")
export class AdminController {
  constructor(
    @Inject(PrismaService) private readonly db: PrismaService,
    @Inject(CommunityService) private readonly community: CommunityService,
    @Inject(AdmissionService) private readonly admissions: AdmissionService,
  ) {}
  @Admin("USER_PROFILE", "USER_ACCESS")
  @Get("users")
  async users(@Req() req: AuthRequest, @Query() query: unknown) {
    const { keyword, page, pageSize } = parse(querySchema, query);
    const where = {
      schoolId: req.schoolId,
      OR: keyword
        ? [
            { name: { contains: keyword } },
            { studentId: { contains: keyword } },
          ]
        : undefined,
    };
    const [items, total] = await this.db.$transaction([
      this.db.user.findMany({
        where,
        select: accountSelect,
        orderBy: { id: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.db.user.count({ where }),
    ]);
    return { items, total, page, pageSize };
  }
  // The class-level @Admin() with no delegated permissions requires SUPER_ADMIN.
  @Patch("users/:id/permissions")
  setPermissions(
    @Req() req: AuthRequest,
    @Param("id", ParseIntPipe) id: number,
    @Body() body: unknown,
  ) {
    const { permissions } = parse(permissionSchema, body);
    return this.db.user.update({
      where: { id, schoolId: req.schoolId, role: { not: "SUPER_ADMIN" } },
      data: { role: permissions.length ? "ADMIN" : "STUDENT", permissions },
      select: accountSelect,
    });
  }
  @Admin("USER_PROFILE")
  @Patch("users/:id")
  editUser(
    @Req() req: AuthRequest,
    @Param("id", ParseIntPipe) id: number,
    @Body() body: unknown,
  ) {
    return this.db.user.update({
      where: {
        id,
        schoolId: req.schoolId,
        role:
          req.user!.role === "SUPER_ADMIN" ? undefined : { not: "SUPER_ADMIN" },
      },
      data: parse(basicProfileSchema, body),
      select: accountSelect,
    });
  }
  @Admin("USER_ACCESS")
  @Patch("users/:id/access")
  setAccess(
    @Req() req: AuthRequest,
    @Param("id", ParseIntPipe) id: number,
    @Body() body: unknown,
  ) {
    const { disabled } = parse(accessSchema, body);
    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM User WHERE id = ${id} AND schoolId = ${req.schoolId} FOR UPDATE`;
      const target = await tx.user.findUniqueOrThrow({
        where: { id, schoolId: req.schoolId },
        select: { role: true },
      });
      if (
        target.role === "SUPER_ADMIN" ||
        (target.role === "ADMIN" && req.user!.role !== "SUPER_ADMIN")
      )
        throw new ForbiddenException("errors.adminAccountAccess");
      const user = await tx.user.update({
        where: { id, schoolId: req.schoolId },
        data: { disabled },
        select: accountSelect,
      });
      if (disabled) await tx.session.deleteMany({ where: { userId: id } });
      return user;
    });
  }
  @Admin("TEAMS")
  @Get("teams")
  teams(@Req() req: AuthRequest, @Query() query: unknown) {
    return this.community.teams(req.schoolId, parse(querySchema, query), true);
  }
  @Admin("COMPETITION_EDIT")
  @Patch("competitions/:id")
  @UseInterceptors(competitionPosterUpload)
  async editCompetition(
    @Req() req: AuthRequest,
    @Param("id", ParseIntPipe) id: number,
    @Body() body: unknown,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    const { removePoster, ...data } = parse(adminCompetitionEditSchema, body);
    if (file && removePoster)
      throw new BadRequestException("validation.invalid");
    const save = (poster?: string | null) =>
      this.community.editCompetition(id, req.schoolId, data, poster);
    const { event, replacedPoster } = file
      ? await withUploadedImage(file, "poster", save)
      : await save(removePoster ? null : undefined);
    // Demo images are shared seed assets; only remove files allocated by this uploader.
    if (
      replacedPoster &&
      /^\/uploads\/[\da-f-]{36}\.(png|jpg|webp)$/.test(replacedPoster)
    ) {
      await unlink(join(process.cwd(), replacedPoster)).catch(
        (error: NodeJS.ErrnoException) => {
          if (error.code !== "ENOENT")
            Logger.warn(error.message, "Competition poster cleanup");
        },
      );
    }
    return event;
  }
  @Admin("ADMISSIONS")
  @Get("admissions")
  admissionsList(@Req() req: AuthRequest, @Query() query: unknown) {
    return this.admissions.list(
      req.schoolId,
      parse(admissionQuerySchema, query),
    );
  }
  @Admin("ADMISSIONS")
  @Patch("admissions/:id/audit")
  admission(
    @Req() req: AuthRequest,
    @Param("id", ParseIntPipe) id: number,
    @Body() body: unknown,
  ) {
    return this.admissions.review(
      id,
      req.user!,
      req.schoolId,
      parse(admissionAuditSchema, body),
    );
  }
  @Admin("COMPETITION_EDIT", "COMPETITION_REVIEW")
  @Get("competitions")
  competitions(@Req() req: AuthRequest, @Query() query: unknown) {
    return this.community.competitions(
      req.schoolId,
      parse(querySchema, query),
      true,
      req.user!.id,
    );
  }
  @Admin("COMPETITION_REVIEW")
  @Patch("competitions/:id/audit")
  competition(
    @Req() req: AuthRequest,
    @Param("id", ParseIntPipe) id: number,
    @Body() body: unknown,
  ) {
    return this.community.auditCompetition(
      id,
      req.user!,
      req.schoolId,
      parse(auditSchema, body),
    );
  }
  @Admin("RECRUITS")
  @Get("recruits")
  recruits(@Req() req: AuthRequest, @Query() query: unknown) {
    return this.community.recruits(req.schoolId, parse(querySchema, query));
  }
  @Admin("RECRUITS")
  @Patch("recruits/:id/audit")
  recruit(
    @Req() req: AuthRequest,
    @Param("id", ParseIntPipe) id: number,
    @Body() body: unknown,
  ) {
    return this.community.auditRecruit(
      id,
      req.user!,
      req.schoolId,
      parse(auditSchema, body),
    );
  }
}

@ApiTags(t("docs.upload"))
@Controller("uploads")
export class UploadController {
  constructor(@Inject(PrismaService) private readonly db: PrismaService) {}
  @Post("avatar")
  @UseInterceptors(
    FileInterceptor("file", {
      limits: { fileSize: imageLimits.avatar.bytes, files: 1 },
    }),
  )
  async avatar(
    @Req() req: AuthRequest,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    if (!file) throw new BadRequestException("errors.avatarRequired");
    return withUploadedImage(file, "avatar", async (avatar) => {
      await this.db.user.update({
        where: { id: req.user!.id },
        data: { avatar },
      });
      return { avatar };
    });
  }
}
