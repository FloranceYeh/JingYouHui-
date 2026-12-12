import {
  CanActivate,
  BadRequestException,
  ExecutionContext,
  Inject,
  Injectable,
  SetMetadata,
  UnauthorizedException,
  ForbiddenException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { Prisma, Role } from "@prisma/client";
import { randomBytes, createHash } from "node:crypto";
import * as argon2 from "argon2";
import type { Request } from "express";
import type { z } from "zod";
import { PrismaService } from "./prisma.service";
import {
  type AdminPermission,
  changePasswordSchema,
  loginSchema,
} from "./validation";

export const publicUserSelect = {
  schoolId: true,
  school: { select: { id: true, name: true } },
  id: true,
  name: true,
  college: true,
  major: true,
  grade: true,
  avatar: true,
  skillTags: true,
} satisfies Prisma.UserSelect;
export const accountSelect = {
  ...publicUserSelect,
  studentId: true,
  role: true,
  permissions: true,
  disabled: true,
  sharedDemo: true,
} satisfies Prisma.UserSelect;
export const portfolioSelect = {
  contactMethods: true,
  achievements: true,
  experience: true,
  portfolioImages: {
    select: { id: true, section: true },
    orderBy: { id: "asc" },
  },
} satisfies Prisma.UserSelect;
export const ownProfileSelect = {
  ...accountSelect,
  ...portfolioSelect,
} satisfies Prisma.UserSelect;
export type Account = Prisma.UserGetPayload<{ select: typeof accountSelect }>;
export type AuthRequest = Request & {
  schoolId: number;
  user?: Account;
  sessionHash?: string;
};
export const Public = () => SetMetadata("public", true);
export const SchoolPublic = () => SetMetadata("public", "school");
export const Admin = (...permissions: AdminPermission[]) =>
  SetMetadata("admin", permissions);
export function canManage(
  user: Account | undefined,
  ...permissions: AdminPermission[]
) {
  if (user?.role === Role.SUPER_ADMIN) return true;
  const grants = user?.permissions;
  return (
    user?.role === Role.ADMIN &&
    Array.isArray(grants) &&
    permissions.some((permission) => grants.includes(permission))
  );
}
export const tokenHash = (token: string) =>
  createHash("sha256").update(token).digest("hex");

@Injectable()
export class AuthService {
  constructor(@Inject(PrismaService) private readonly db: PrismaService) {}

  async login(data: z.infer<typeof loginSchema>) {
    const where = {
      schoolId_studentId: {
        schoolId: data.schoolId,
        studentId: data.studentId,
      },
    };
    const user = await this.db.user.findUnique({
      where,
    });
    if (!user) {
      const application = await this.db.admissionApplication.findUnique({
        where,
      });
      if (
        !application ||
        !(await argon2.verify(application.passwordHash, data.password))
      ) {
        throw new UnauthorizedException("errors.invalidCredentials");
      }
      if (application.status === "PENDING") {
        throw new ForbiddenException("errors.admissionPending");
      }
      if (application.status === "REJECTED") {
        throw new ForbiddenException({
          code: "errors.admissionRejected",
          params: { reason: application.rejectReason ?? "" },
        });
      }
      throw new UnauthorizedException("errors.invalidCredentials");
    }
    if (!(await argon2.verify(user.passwordHash, data.password))) {
      throw new UnauthorizedException("errors.invalidCredentials");
    }
    const token = randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + 7 * 86400000);
    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM User WHERE id = ${user.id} FOR UPDATE`;
      const { passwordHash, ...account } = await tx.user.findUniqueOrThrow({
        where: { id: user.id },
        select: { ...ownProfileSelect, passwordHash: true },
      });
      if (passwordHash !== user.passwordHash)
        throw new UnauthorizedException("errors.invalidCredentials");
      if (account.disabled)
        throw new ForbiddenException("errors.accountDisabled");
      await tx.session.create({
        data: { tokenHash: tokenHash(token), userId: user.id, expiresAt },
      });
      return { token, user: account, expiresAt };
    });
  }

  async changePassword(
    user: Account,
    sessionHash: string,
    data: z.infer<typeof changePasswordSchema>,
  ) {
    if (user.sharedDemo) throw new ForbiddenException("errors.sharedDemo");
    const stored = await this.db.user.findUniqueOrThrow({
      where: { id: user.id },
      select: { passwordHash: true },
    });
    if (!(await argon2.verify(stored.passwordHash, data.currentPassword)))
      throw new BadRequestException("errors.currentPassword");
    const passwordHash = await argon2.hash(data.newPassword, {
      type: argon2.argon2id,
    });
    return this.db.$transaction(async (tx) => {
      await this.lockActiveSession(tx, user.id, sessionHash);
      const updated = await tx.user.updateMany({
        where: {
          id: user.id,
          passwordHash: stored.passwordHash,
          disabled: false,
        },
        data: { passwordHash },
      });
      if (!updated.count)
        throw new BadRequestException("errors.currentPassword");
      await tx.admissionApplication.updateMany({
        where: {
          schoolId: user.schoolId,
          studentId: user.studentId,
          status: "APPROVED",
        },
        data: { passwordHash },
      });
      await tx.session.deleteMany({ where: { userId: user.id } });
      return { success: true };
    });
  }

  private async lockActiveSession(
    tx: Prisma.TransactionClient,
    userId: number,
    sessionHash: string,
  ) {
    await tx.$queryRaw`SELECT id FROM User WHERE id = ${userId} FOR UPDATE`;
    const session = await tx.session.findUnique({
      where: { tokenHash: sessionHash },
      select: { userId: true, expiresAt: true },
    });
    if (session?.userId !== userId || session.expiresAt <= new Date())
      throw new UnauthorizedException("errors.sessionExpired");
  }

  async logoutOthers(user: Account, sessionHash: string) {
    if (user.sharedDemo) throw new ForbiddenException("errors.sharedDemo");
    return this.db.$transaction(async (tx) => {
      await this.lockActiveSession(tx, user.id, sessionHash);
      await tx.session.deleteMany({
        where: { userId: user.id, tokenHash: { not: sessionHash } },
      });
      return { success: true };
    });
  }
}

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    @Inject(PrismaService) private readonly db: PrismaService,
    @Inject(Reflector) private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<AuthRequest>();
    const targets = [context.getHandler(), context.getClass()];
    const isPublic = this.reflector.getAllAndOverride<true | "school">(
      "public",
      targets,
    );
    const authorization = request.headers.authorization;
    const selected = request.get("X-School-Id");
    if (authorization) {
      const match = /^Bearer ([a-f0-9]{64})$/.exec(authorization);
      if (!match) throw new UnauthorizedException("errors.invalidToken");
      const hash = tokenHash(match[1]);
      const session = await this.db.session.findUnique({
        where: { tokenHash: hash },
        include: { user: { select: accountSelect } },
      });
      if (!session || session.user.disabled || session.expiresAt <= new Date())
        throw new UnauthorizedException("errors.sessionExpired");
      request.user = session.user;
      request.sessionHash = hash;
      request.schoolId = session.user.schoolId;
      if (
        session.user.role !== Role.SUPER_ADMIN &&
        selected !== undefined &&
        selected !== String(session.user.schoolId)
      )
        throw new ForbiddenException("errors.schoolMismatch");
    }
    if (
      (!request.user && isPublic === "school") ||
      (request.user?.role === Role.SUPER_ADMIN &&
        selected !== undefined &&
        selected !== String(request.schoolId))
    ) {
      const schoolId = Number(selected);
      if (
        !Number.isSafeInteger(schoolId) ||
        schoolId <= 0 ||
        schoolId > 2147483647 ||
        !(await this.db.school.findUnique({ where: { id: schoolId } }))
      ) {
        throw new BadRequestException("errors.schoolRequired");
      }
      request.schoolId = schoolId;
    }
    if (!request.user && !isPublic)
      throw new UnauthorizedException("errors.loginRequired");
    const required = this.reflector.getAllAndOverride<AdminPermission[]>(
      "admin",
      targets,
    );
    if (required && !canManage(request.user, ...required))
      throw new ForbiddenException("errors.adminRequired");
    return true;
  }
}
