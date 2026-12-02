import {
  CanActivate,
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
  id: true,
  name: true,
  college: true,
  major: true,
  grade: true,
  avatar: true,
  skillTags: true,
} satisfies Prisma.UserSelect;
const accountSelect = {
  ...publicUserSelect,
  studentId: true,
  role: true,
} satisfies Prisma.UserSelect;
export type Account = Prisma.UserGetPayload<{ select: typeof accountSelect }>;
export type AuthRequest = Request & { user?: Account; sessionHash?: string };
export const Public = () => SetMetadata("public", true);
export const Admin = () => SetMetadata("admin", true);
export const tokenHash = (token: string) =>
  createHash("sha256").update(token).digest("hex");

@Injectable()
export class AuthService {
  constructor(@Inject(PrismaService) private readonly db: PrismaService) {}

  async login(data: z.infer<typeof loginSchema>) {
    const user = await this.db.user.findUnique({
      where: { studentId: data.studentId },
    });
    if (!user) {
      const application = await this.db.admissionApplication.findUnique({
        where: { studentId: data.studentId },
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
    const account = await this.db.user.findUniqueOrThrow({
      where: { id: user.id },
      select: accountSelect,
    });
    return this.createSession(account);
  }

  private async createSession(user: Account) {
    const token = randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + 7 * 86400000);
    await this.db.session.create({
      data: { tokenHash: tokenHash(token), userId: user.id, expiresAt },
    });
    return { token, user, expiresAt };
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
    const isPublic = this.reflector.getAllAndOverride<boolean>(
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
      if (!session || session.expiresAt <= new Date())
        throw new UnauthorizedException("errors.sessionExpired");
      request.user = session.user;
      request.sessionHash = hash;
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
