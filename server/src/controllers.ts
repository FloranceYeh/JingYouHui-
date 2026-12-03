import { t } from "./i18n";
import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Inject,
  NotFoundException,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
  UploadedFile,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import type {} from "multer";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { randomUUID } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import {
  Admin,
  AuthRequest,
  AuthService,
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
  decisionSchema,
  loginSchema,
  profileSchema,
  querySchema,
  registerSchema,
  teamEditSchema,
  teamSchema,
} from "./validation";

async function withUploadedImage<T>(
  file: Express.Multer.File,
  typeError: string,
  save: (path: string) => Promise<T>,
): Promise<T> {
  const { fileTypeFromBuffer } = await import("file-type");
  const type = await fileTypeFromBuffer(file.buffer).catch(() => undefined);
  if (!type || !["image/png", "image/jpeg", "image/webp"].includes(type.mime)) {
    throw new BadRequestException(typeError);
  }
  const directory = join(process.cwd(), "uploads");
  const filename = randomUUID() + "." + type.ext;
  const destination = join(directory, filename);
  await mkdir(directory, { recursive: true });
  await writeFile(destination, file.buffer);
  try {
    return await save("/uploads/" + filename);
  } catch (error) {
    await unlink(destination);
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
    return req.user;
  }
  @Post("logout")
  async logout(@Req() req: AuthRequest) {
    await this.db.session.deleteMany({
      where: { tokenHash: req.sessionHash! },
    });
    return { success: true };
  }
}

@ApiTags(t("docs.users"))
@Controller("users")
export class UsersController {
  constructor(@Inject(PrismaService) private readonly db: PrismaService) {}
  @Patch("profile")
  update(@Req() req: AuthRequest, @Body() body: unknown) {
    return this.db.user.update({
      where: { id: req.user!.id },
      data: parse(profileSchema, body),
      select: { ...publicUserSelect, studentId: true, role: true },
    });
  }
  @SchoolPublic()
  @Get(":id")
  async detail(@Req() req: AuthRequest, @Param("id", ParseIntPipe) id: number) {
    const user = await this.db.user.findUnique({
      where: { id, schoolId: req.schoolId },
      select: publicUserSelect,
    });
    if (!user) throw new NotFoundException("errors.userMissing");
    return user;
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
    return this.community.competitions(req.schoolId, parse(querySchema, query));
  }
  @Post()
  @UseInterceptors(
    FileInterceptor("poster", {
      limits: { files: 1, fileSize: 5 * 1024 * 1024, fields: 7 },
    }),
  )
  create(
    @Req() req: AuthRequest,
    @Body() body: unknown,
    @UploadedFile() poster?: Express.Multer.File,
  ) {
    const data = parse(competitionSchema, body);
    const save = (path?: string) =>
      this.community.createCompetition(req.user!, data, path);
    return poster
      ? withUploadedImage(poster, "errors.posterType", save)
      : save();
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
    return this.community.competition(id, req.schoolId, req.user);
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
    return this.community.createTeam(req.user!, parse(teamSchema, body));
  }
  @SchoolPublic()
  @Get(":id")
  detail(@Req() req: AuthRequest, @Param("id", ParseIntPipe) id: number) {
    return this.community.team(id, req.schoolId, req.user);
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
      parse(teamEditSchema, body),
    );
  }
  @Post(":id/recruit")
  recruit(@Req() req: AuthRequest, @Param("id", ParseIntPipe) id: number) {
    return this.community.resubmitRecruit(id, req.user!);
  }
  @Post(":id/quit")
  quit(@Req() req: AuthRequest, @Param("id", ParseIntPipe) id: number) {
    return this.community.quit(id, req.user!);
  }
  @Post(":id/dissolve")
  dissolve(@Req() req: AuthRequest, @Param("id", ParseIntPipe) id: number) {
    return this.community.dissolve(id, req.user!);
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
    return this.community.teamApplications(id, req.user!);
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
      parse(decisionSchema, body),
    );
  }
}

@ApiTags(t("docs.messages"))
@Controller("messages")
export class MessagesController {
  constructor(@Inject(PrismaService) private readonly db: PrismaService) {}
  @Get()
  async list(@Req() req: AuthRequest, @Query() query: unknown) {
    const { page, pageSize } = parse(querySchema, query);
    const where = { userId: req.user!.id };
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
  @Get("unread-count")
  async unread(@Req() req: AuthRequest) {
    return {
      count: await this.db.message.count({
        where: { userId: req.user!.id, isRead: false },
      }),
    };
  }
  @Patch(":id/read")
  async read(@Req() req: AuthRequest, @Param("id", ParseIntPipe) id: number) {
    const result = await this.db.message.updateMany({
      where: { id, userId: req.user!.id },
      data: { isRead: true },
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
    @Inject(CommunityService) private readonly community: CommunityService,
    @Inject(AdmissionService) private readonly admissions: AdmissionService,
  ) {}
  @Get("admissions")
  admissionsList(@Req() req: AuthRequest, @Query() query: unknown) {
    return this.admissions.list(
      req.schoolId,
      parse(admissionQuerySchema, query),
    );
  }
  @Patch("admissions/:id/audit")
  admission(
    @Req() req: AuthRequest,
    @Param("id", ParseIntPipe) id: number,
    @Body() body: unknown,
  ) {
    return this.admissions.review(
      id,
      req.user!,
      parse(admissionAuditSchema, body),
    );
  }
  @Get("competitions")
  competitions(@Req() req: AuthRequest, @Query() query: unknown) {
    return this.community.competitions(
      req.schoolId,
      parse(querySchema, query),
      true,
    );
  }
  @Patch("competitions/:id/audit")
  competition(
    @Req() req: AuthRequest,
    @Param("id", ParseIntPipe) id: number,
    @Body() body: unknown,
  ) {
    return this.community.auditCompetition(
      id,
      req.user!,
      parse(auditSchema, body),
    );
  }
  @Get("recruits")
  recruits(@Req() req: AuthRequest, @Query() query: unknown) {
    return this.community.recruits(req.schoolId, parse(querySchema, query));
  }
  @Patch("recruits/:id/audit")
  recruit(
    @Req() req: AuthRequest,
    @Param("id", ParseIntPipe) id: number,
    @Body() body: unknown,
  ) {
    return this.community.auditRecruit(id, req.user!, parse(auditSchema, body));
  }
}

@ApiTags(t("docs.upload"))
@Controller("uploads")
export class UploadController {
  constructor(@Inject(PrismaService) private readonly db: PrismaService) {}
  @Post("avatar")
  @UseInterceptors(
    FileInterceptor("file", {
      limits: { fileSize: 2 * 1024 * 1024, files: 1 },
    }),
  )
  async avatar(
    @Req() req: AuthRequest,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    if (!file) throw new BadRequestException("errors.avatarRequired");
    return withUploadedImage(file, "errors.avatarType", async (avatar) => {
      await this.db.user.update({
        where: { id: req.user!.id },
        data: { avatar },
      });
      return { avatar };
    });
  }
}
