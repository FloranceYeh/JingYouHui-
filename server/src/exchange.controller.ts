import {
  Body,
  CanActivate,
  Controller,
  Delete,
  ExecutionContext,
  ForbiddenException,
  Get,
  Header,
  Inject,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Put,
  Req,
  Res,
  UploadedFile,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import type { Response } from "express";
import { z } from "zod";
import { AuthRequest, SchoolPublic } from "./auth";
import { ExchangeService } from "./exchange.service";
import {
  exchangeMediaRoot,
  exchangeUploads,
  publishExchangeMedia,
} from "./exchange-media";
import { parse } from "./validation";

class OwnSchoolGuard implements CanActivate {
  canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<AuthRequest>();
    if (req.user && req.user.schoolId !== req.schoolId)
      throw new ForbiddenException("errors.schoolMismatch");
    return true;
  }
}
const duration = z.coerce.number().int().min(1).max(1440);
const classification = {
  roomType: z.enum(["free", "activity"]).optional(),
  associationType: z
    .enum(["none", "competition", "activity", "custom"])
    .optional(),
  associationId: z.coerce.number().int().positive().max(2147483647).optional(),
  associationLabel: z.string().trim().max(120).optional(),
};
const create = z
  .object({
    ...classification,
    title: z.string().trim().min(1).max(100),
    body: z.string().trim().max(8000).default(""),
    durationMinutes: duration,
    voiceEnabled: z
      .union([
        z.boolean(),
        z.enum(["true", "false"]).transform((v) => v === "true"),
      ])
      .default(false),
  })
  .strict();
const edit = z
  .object({
    ...classification,
    durationMinutes: duration.optional(),
    voiceEnabled: z.boolean().optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0);
const list = z.object({
  roomType: classification.roomType,
  q: z.string().trim().max(100).optional(),
  status: z.enum(["live", "archived"]).optional(),
  page: z.coerce.number().int().min(1).max(1000000).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(12),
});
const audioUpload = FileInterceptor("audio", {
  limits: { files: 1, fields: 0, fileSize: 256 * 1024 },
});
@Controller("exchanges")
@UseGuards(OwnSchoolGuard)
export class ExchangeController {
  constructor(@Inject(ExchangeService) private rooms: ExchangeService) {}
  @Get()
  @SchoolPublic()
  list(@Req() req: AuthRequest, @Query() query: unknown) {
    return this.rooms.list(req.schoolId, parse(list, query));
  }
  @Get("associations")
  @SchoolPublic()
  associations(@Req() req: AuthRequest, @Query() query: unknown) {
    const { q, excludeId } = parse(
      z.object({
        q: z.string().trim().max(100).default(""),
        excludeId: z.coerce.number().int().positive().optional(),
      }),
      query,
    );
    return this.rooms.associations(req.schoolId, q, excludeId);
  }
  @Put(":id/registration")
  register(@Req() req: AuthRequest, @Param("id", ParseIntPipe) id: number) {
    return this.rooms.register(req, id);
  }
  @Get(":id")
  @SchoolPublic()
  detail(@Req() req: AuthRequest, @Param("id", ParseIntPipe) id: number) {
    return this.rooms.detail(req, id);
  }
  @Post()
  @UseInterceptors(exchangeUploads)
  create(
    @Req() req: AuthRequest,
    @Body() body: unknown,
    @UploadedFiles() files: Express.Multer.File[] = [],
  ) {
    return publishExchangeMedia(files, (media) =>
      this.rooms.create(req, parse(create, body), media),
    );
  }
  @Patch(":id")
  edit(
    @Req() req: AuthRequest,
    @Param("id", ParseIntPipe) id: number,
    @Body() body: unknown,
  ) {
    return this.rooms.edit(req, id, parse(edit, body));
  }
  @Post(":id/end")
  end(@Req() req: AuthRequest, @Param("id", ParseIntPipe) id: number) {
    return this.rooms.edit(req, id, {}, true);
  }
  @Get(":id/media/:mediaId")
  @SchoolPublic()
  async media(
    @Req() req: AuthRequest,
    @Param("id", ParseIntPipe) id: number,
    @Param("mediaId", ParseIntPipe) mediaId: number,
    @Res() res: Response,
  ) {
    const file = await this.rooms.media(req.schoolId, id, mediaId);
    res.set({
      "Cache-Control": "private, no-store",
      "Content-Disposition": "inline",
    });
    if (file.kind === "file") {
      res.attachment(file.name || "attachment");
      res.type("application/octet-stream");
    }
    return res.sendFile(file.filename, {
      root: exchangeMediaRoot,
      cacheControl: false,
    });
  }
  @Post(":id/comments")
  comment(
    @Req() req: AuthRequest,
    @Param("id", ParseIntPipe) id: number,
    @Body() body: unknown,
  ) {
    return this.rooms.comment(
      req,
      id,
      parse(
        z.object({ body: z.string().trim().min(1).max(1000) }).strict(),
        body,
      ).body,
    );
  }
  @Delete(":id/comments/:commentId")
  hide(
    @Req() req: AuthRequest,
    @Param("id", ParseIntPipe) id: number,
    @Param("commentId", ParseIntPipe) commentId: number,
  ) {
    return this.rooms.hide(req, id, commentId);
  }
  @Post(":id/mic/request")
  requestMic(@Req() req: AuthRequest, @Param("id", ParseIntPipe) id: number) {
    return this.rooms.requestMic(req, id);
  }
  @Post(":id/mic/:userId/approve")
  approve(
    @Req() req: AuthRequest,
    @Param("id", ParseIntPipe) id: number,
    @Param("userId", ParseIntPipe) uid: number,
  ) {
    return this.rooms.approve(req, id, uid);
  }
  @Delete(":id/mic/:userId")
  removeMic(
    @Req() req: AuthRequest,
    @Param("id", ParseIntPipe) id: number,
    @Param("userId", ParseIntPipe) uid: number,
  ) {
    return this.rooms.removeMic(req, id, uid);
  }
  @Post(":id/audio")
  @UseInterceptors(audioUpload)
  audio(
    @Req() req: AuthRequest,
    @Param("id", ParseIntPipe) id: number,
    @UploadedFile() file: Express.Multer.File | undefined,
  ) {
    return this.rooms.publishAudio(req, id, file);
  }
  @Get(":id/audio")
  @SchoolPublic()
  @Header("Cache-Control", "private, no-store")
  listen(
    @Req() req: AuthRequest,
    @Param("id", ParseIntPipe) id: number,
    @Query("after") after?: string,
  ) {
    return this.rooms.listen(
      req.schoolId,
      id,
      parse(z.coerce.number().int().min(0).max(2147483647).optional(), after),
    );
  }
}
