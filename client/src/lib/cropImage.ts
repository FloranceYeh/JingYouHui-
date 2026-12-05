import type Cropper from "cropperjs";

export type ImagePurpose = "avatar" | "poster";
export const imageSizeLimit = { avatar: 2 * 1024 ** 2, poster: 5 * 1024 ** 2 };

export async function cropImage(
  image: HTMLImageElement,
  source: File,
  area: Cropper.Data,
  purpose: ImagePurpose,
): Promise<File> {
  const { naturalWidth: width, naturalHeight: height } = image;
  const rotation = area.rotate;
  if (area.width <= 0 || area.height <= 0) throw new Error("Empty crop");
  if (
    rotation === 0 &&
    area.x === 0 &&
    area.y === 0 &&
    area.width === width &&
    area.height === height
  )
    return source;

  // Cropper coordinates are relative to the bounding box after rotation.
  const sideways = rotation % 180 !== 0;
  const centerX = (sideways ? height : width) / 2;
  const centerY = (sideways ? width : height) / 2;
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  const maxSide = purpose === "avatar" ? 1024 : 4096;
  let scale = Math.min(1, maxSide / Math.max(area.width, area.height));
  for (;;) {
    canvas.width = Math.max(1, Math.round(area.width * scale));
    canvas.height = Math.max(1, Math.round(area.height * scale));
    ctx.scale(canvas.width / area.width, canvas.height / area.height);
    ctx.translate(centerX - area.x, centerY - area.y);
    ctx.rotate((rotation * Math.PI) / 180);
    ctx.drawImage(image, -width / 2, -height / 2);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, source.type, 0.92),
    );
    if (!blob) throw new Error("Image export failed");
    if (blob.size <= imageSizeLimit[purpose]) {
      const extension =
        blob.type === "image/jpeg" ? "jpg" : blob.type.split("/")[1];
      return new File(
        [blob],
        source.name.replace(/\.[^.]*$/, "") + "." + extension,
        { type: blob.type },
      );
    }
    scale *= Math.min(0.85, Math.sqrt(imageSizeLimit[purpose] / blob.size));
  }
}
