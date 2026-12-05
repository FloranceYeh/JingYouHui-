import {
  BadRequestException,
  Logger,
  PayloadTooLargeException,
} from "@nestjs/common";
import { FilesInterceptor } from "@nestjs/platform-express";
import { randomUUID } from "node:crypto";
import { copyFile, mkdir, readFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import sharp from "sharp";

export const exchangeMediaRoot = join(process.cwd(), "private-exchange-media");
export const exchangeUploads = FilesInterceptor("media", 6, {
  dest: join(tmpdir(), "ccc-exchange-uploads"),
  limits: { files: 6, fileSize: 30 * 1024 ** 2, fields: 8, fieldSize: 32768 },
});

export interface ExchangeUpload {
  filename: string;
  kind: string;
  name: string;
}
const logger = new Logger("ExchangeMedia");

async function removeUpload(path: string) {
  const maxAttempts = 4;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      await rm(path, { force: true });
      return;
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code !== "EBUSY" || attempt === maxAttempts) {
        logger.warn(
          `Upload cleanup failed for ${path} after ${attempt} attempt(s): ${code ?? error}`,
        );
        return;
      }
      await delay(50 * attempt);
    }
  }
}
function displayName(original: string) {
  // Multipart filenames from browsers are UTF-8 bytes interpreted as Latin-1 by Busboy.
  const decoded = Buffer.from(original, "latin1").toString("utf8");
  return (
    basename(decoded.includes("�") ? original : decoded)
      .replace(/[\/\\:"*?<>|\x00-\x1f\x7f]/g, "_")
      .slice(0, 180) || "attachment"
  );
}

export async function publishExchangeMedia<T>(
  files: Express.Multer.File[],
  publish: (media: ExchangeUpload[]) => Promise<T>,
) {
  const prepared: ExchangeUpload[] = [];
  try {
    const { fileTypeFromFile } = await import("file-type");
    if (files.length) await mkdir(exchangeMediaRoot, { recursive: true });
    for (const file of files) {
      const type = await fileTypeFromFile(file.path).catch(() => undefined);
      const video = type?.mime === "video/mp4";
      if (video && prepared.some((item) => item.kind === "video"))
        throw new BadRequestException("errors.exchangeMediaType");
      const image = ["image/png", "image/jpeg", "image/webp"].includes(
        type?.mime ?? "",
      );
      const name = displayName(file.originalname);
      const attachment = !image && !video;
      if (
        attachment &&
        (/^(image|video)\//.test(file.mimetype) ||
          /\.(mp4|png|jpe?g|webp)$/i.test(name))
      )
        throw new BadRequestException("errors.exchangeMediaType");
      if (
        (image && file.size > 5 * 1024 ** 2) ||
        (attachment && file.size > 10 * 1024 ** 2)
      )
        throw new PayloadTooLargeException("errors.exchangeMediaSize");
      const filename =
        randomUUID() + (video ? ".mp4" : image ? ".webp" : ".bin");
      const path = join(exchangeMediaRoot, filename);
      prepared.push({
        filename,
        kind: video ? "video" : image ? "image" : "file",
        name,
      });
      if (!image) await copyFile(file.path, path);
      else {
        // libvips may cache a file input and keep its Windows handle open after encoding.
        await sharp(await readFile(file.path), {
          limitInputPixels: 50_000_000,
          failOn: "warning",
        })
          .autoOrient()
          .resize(2560, 2560, { fit: "inside", withoutEnlargement: true })
          .webp({ quality: 85 })
          .timeout({ seconds: 10 })
          .toFile(path)
          .catch(() => {
            throw new BadRequestException("errors.exchangeMediaType");
          });
        if ((await stat(path)).size > 5 * 1024 ** 2)
          throw new PayloadTooLargeException("errors.exchangeMediaSize");
      }
    }
    return await publish(prepared);
  } catch (error) {
    await Promise.all(
      prepared.map((item) =>
        removeUpload(join(exchangeMediaRoot, item.filename)),
      ),
    );
    throw error;
  } finally {
    await Promise.all(files.map((file) => removeUpload(file.path)));
  }
}
