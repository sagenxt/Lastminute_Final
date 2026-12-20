import sharp from "sharp";

export async function prepareItemImage(input: Buffer) {
  const processor = sharp(input, { limitInputPixels: 40_000_000, failOn: "warning" });
  const metadata = await processor.metadata();
  if (!["jpeg", "png", "webp"].includes(metadata.format ?? "") || (metadata.pages ?? 1) > 1) {
    throw new Error("Choose a non-animated JPEG, PNG or WebP image.");
  }
  return processor.rotate().resize(1600, 1600, { fit: "inside", withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
}
