import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import sharp from "sharp";
import ts from "typescript";

const source = (await readFile(new URL("../src/lib/item-images.ts", import.meta.url), "utf8"))
  .replace('"sharp"', JSON.stringify(import.meta.resolve("sharp")));
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } }).outputText;
const { prepareItemImage } = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`);

test("valid images are resized to WebP and metadata is removed", async () => {
  const input = await sharp({ create: { width: 2000, height: 1000, channels: 3, background: "#bc7845" } })
    .jpeg().withMetadata({ orientation: 1 }).toBuffer();
  const output = await prepareItemImage(input);
  const metadata = await sharp(output).metadata();
  assert.equal(metadata.format, "webp");
  assert.equal(metadata.width, 1600);
  assert.equal(metadata.height, 800);
  assert.equal(metadata.exif, undefined);
});

test("invalid files and images in other formats are rejected", async () => {
  await assert.rejects(prepareItemImage(Buffer.from("not an image")));
  const gif = await sharp({ create: { width: 2, height: 2, channels: 3, background: "#fff" } }).gif().toBuffer();
  await assert.rejects(prepareItemImage(gif), /JPEG, PNG or WebP/);
});
