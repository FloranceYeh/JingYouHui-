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
import { loginSchema } from "./validation";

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
  disabled: true,
} satisfies Prisma.UserSelect;
export type Account = Prisma.UserGetPayload<{ select: typeof accountSelect }>;
export type AuthRequest = Request & {
  schoolId: number;
  user?: Account;
  sessionHash?: string;
};
export const Public = () => SetMetadata("public", true);
export const SchoolPublic = () => SetMetadata("public", "school");
export const Admin = () => SetMetadata("admin", true);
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
      const account = await tx.user.findUniqueOrThrow({
        where: { id: user.id },
        select: accountSelect,
      });
      if (account.disabled)
        throw new ForbiddenException("errors.accountDisabled");
      await tx.session.create({
        data: { tokenHash: tokenHash(token), userId: user.id, expiresAt },
      });
      return { token, user: account, expiresAt };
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
      const selected = request.get("X-School-Id");
      if (selected !== undefined && selected !== String(session.user.schoolId))
        throw new ForbiddenException("errors.schoolMismatch");
    } else if (isPublic === "school") {
      const schoolId = Number(request.get("X-School-Id"));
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
    if (
      this.reflector.getAllAndOverride<boolean>("admin", targets) &&
      request.user?.role !== Role.ADMIN
    ) {
      throw new ForbiddenException("errors.adminRequired");
    }
    return true;
  }
}
