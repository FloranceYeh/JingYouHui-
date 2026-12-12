import { t } from "./i18n";
import "reflect-metadata";
import "dotenv/config";
import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  Logger,
  Module,
} from "@nestjs/common";
import { APP_GUARD, NestFactory } from "@nestjs/core";
import { NestExpressApplication } from "@nestjs/platform-express";
import { ScheduleModule } from "@nestjs/schedule";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { Prisma } from "@prisma/client";
import type { NextFunction, Request, Response } from "express";
import helmet from "helmet";
import { join } from "node:path";
import { AuthGuard, AuthService } from "./auth";
import { AdmissionService } from "./admission.service";
import { CommunityService } from "./community.service";
import {
  AdminController,
  ApplicationsController,
  AuthController,
  CompetitionsController,
  MessagesController,
  SchoolsController,
  TeamsController,
  UploadController,
  UsersController,
} from "./controllers";
import { ExchangeController } from "./exchange.controller";
import { ExchangeService } from "./exchange.service";
import { HighlightsController } from "./highlights";
import { PrismaService } from "./prisma.service";

@Catch()
class ErrorFilter implements ExceptionFilter {
  catch(error: unknown, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>();
    if (error instanceof HttpException) {
      const body = error.getResponse();
      const raw =
        typeof body === "string"
          ? { message: body }
          : (body as { message?: string; [key: string]: unknown });
      const requestPath: string = host
        .switchToHttp()
        .getRequest()
        .originalUrl.split("?")[0];
      const fallbackCodes: Record<number, string> = {
        400: "validation.invalid",
        401: "errors.loginRequired",
        403: "errors.adminRequired",
        404: "errors.recordMissing",
        413: requestPath.startsWith("/api/exchanges")
          ? "errors.exchangeMediaSize"
          : requestPath.startsWith("/api/users/profile/images/")
            ? "errors.portfolioTooLarge"
            : requestPath.replace(/\/$/, "") === "/api/uploads/avatar"
              ? "errors.avatarTooLarge"
              : "errors.posterTooLarge",
      };
      const code =
        typeof raw.code === "string"
          ? raw.code
          : raw.message?.startsWith("errors.")
            ? raw.message
            : (fallbackCodes[error.getStatus()] ?? "errors.unavailable");
      response.status(error.getStatus()).json({
        ...raw,
        code,
        message: t(code, (raw.params ?? {}) as Record<string, string | number>),
      });
      return;
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      const status =
        error.code === "P2025"
          ? 404
          : ["P2002", "P2034", "P2028"].includes(error.code)
            ? 409
            : 500;
      if (status !== 500) {
        const code =
          status === 404 ? "errors.recordMissing" : "errors.conflict";
        response.status(status).json({ code, message: t(code) });
        return;
      }
    }
    Logger.error(error, "Request");
    response
      .status(500)
      .json({ code: "errors.unavailable", message: t("errors.unavailable") });
  }
}

@Module({
  imports: [ScheduleModule.forRoot()],
  controllers: [
    HighlightsController,
    SchoolsController,
    ExchangeController,
    AuthController,
    UsersController,
    CompetitionsController,
    TeamsController,
    ApplicationsController,
    MessagesController,
    AdminController,
    UploadController,
  ],
  providers: [
    PrismaService,
    AuthService,
    CommunityService,
    ExchangeService,
    AdmissionService,
    { provide: APP_GUARD, useClass: AuthGuard },
  ],
})
class AppModule {}

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.setGlobalPrefix("api");
  app.use(
    "/api/exchanges",
    (_req: Request, res: Response, next: NextFunction) => {
      res.setHeader("Cache-Control", "private, no-store");
      next();
    },
  );
  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginResourcePolicy: { policy: "cross-origin" },
    }),
  );
  app.enableCors({
    origin: (
      process.env.CORS_ORIGINS ??
      "http://localhost:1420,http://127.0.0.1:1420,tauri://localhost,http://tauri.localhost"
    ).split(","),
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  });
  app.useGlobalFilters(new ErrorFilter());
  app.useStaticAssets(join(process.cwd(), "uploads"), {
    prefix: "/uploads/",
    dotfiles: "deny",
  });
  const config = new DocumentBuilder()
    .setTitle(t("docs.title"))
    .setDescription(t("docs.description"))
    .setVersion("0.1.0")
    .addBearerAuth()
    .build();
  SwaggerModule.setup(
    "api/docs",
    app,
    SwaggerModule.createDocument(app, config),
  );
  app.enableShutdownHooks();
  await app.listen(
    Number(process.env.PORT ?? 3000),
    process.env.HOST ?? "127.0.0.1",
  );
}

bootstrap().catch((error) => {
  Logger.error(error, "Bootstrap");
  process.exitCode = 1;
});
