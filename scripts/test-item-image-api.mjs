import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import sharp from "sharp";
import ts from "typescript";

const compile = (source) => ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } }).outputText;
const dataUrl = (source) => `data:text/javascript;base64,${Buffer.from(source).toString("base64")}`;
const imageSource = (await readFile(new URL("../src/lib/item-images.ts", import.meta.url), "utf8"))
  .replace('"sharp"', JSON.stringify(import.meta.resolve("sharp")));
const serverMock = dataUrl("export async function createSupabaseServerClient() { return globalThis.testImageSupabase; }");
const routeSource = (await readFile(new URL("../src/app/api/catalogue/images/route.ts", import.meta.url), "utf8"))
  .replace('"next/server"', JSON.stringify(import.meta.resolve("next/server.js")))
  .replace('"zod"', JSON.stringify(import.meta.resolve("zod")))
  .replace('"@/lib/item-images"', JSON.stringify(dataUrl(compile(imageSource))))
  .replace('"@/lib/supabase/server"', JSON.stringify(serverMock));
const { POST } = await import(dataUrl(compile(routeSource)));

const brand = "22222222-2222-4222-8222-222222222222";
const product = "44444444-4444-4444-8444-444444444444";
const oldObject = `${brand}/${product}/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.webp`;
const oldPath = `/api/item-images/${oldObject}`;
const validImage = await sharp({ create: { width: 10, height: 10, channels: 3, background: "#abc" } }).png().toBuffer();

function request(bytes = validImage) {
  const form = new FormData();
  form.set("productId", product);
  form.set("image", new File([bytes], "item.png", { type: "image/png" }));
  return new Request("http://localhost/api/catalogue/images", { method: "POST", body: form });
}

function client({ saveError = null, verifyError = null, cleanupError = null } = {}) {
  const calls = { uploads: [], deletes: [], targets: 0 };
  const supabase = {
    auth: { getUser: async () => ({ data: { user: { id: product } }, error: null }) },
    rpc: async (name) => {
      if (name === "item_image_target") {
        calls.targets++;
        if (calls.targets > 1 && verifyError) return { error: verifyError };
        return { data: { brand_id: brand, image_path: oldPath }, error: null };
      }
      if (name === "set_item_image") return { error: saveError };
      throw new Error(`Unexpected RPC: ${name}`);
    },
    storage: { from: () => ({
      upload: async (name, image, options) => { calls.uploads.push({ name, image, options }); return { error: null }; },
      remove: async (names) => { calls.deletes.push(names); return { error: cleanupError }; },
    }) },
  };
  return { supabase, calls };
}

test("upload converts the image and cleans up the replaced image", async () => {
  const mock = client();
  globalThis.testImageSupabase = mock.supabase;
  const response = await POST(request());
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.match(body.imagePath, new RegExp(`^/api/item-images/${brand}/${product}/[0-9a-f-]+\\.webp$`));
  assert.equal(mock.calls.uploads[0].options.contentType, "image/webp");
  assert.equal((await sharp(mock.calls.uploads[0].image).metadata()).format, "webp");
  assert.deepEqual(mock.calls.deletes, [[oldObject]]);
});

test("invalid image content is rejected before upload", async () => {
  const mock = client();
  globalThis.testImageSupabase = mock.supabase;
  const response = await POST(request(Buffer.from("not an image")));
  assert.equal(response.status, 400);
  assert.equal(mock.calls.uploads.length, 0);
});

test("a conflicting update cleans the new upload and reports cleanup failures", async () => {
  const mock = client({ saveError: { code: "40001", message: "The item image changed" }, cleanupError: { message: "cleanup failed" } });
  globalThis.testImageSupabase = mock.supabase;
  const response = await POST(request());
  assert.equal(response.status, 409);
  assert.match((await response.json()).error, /image changed.*could not be removed/);
  assert.deepEqual(mock.calls.deletes, [[mock.calls.uploads[0].name]]);
});

test("an uncertain update is not deleted when the saved path cannot be verified", async () => {
  const mock = client({ saveError: { message: "connection lost" }, verifyError: { message: "connection lost" } });
  globalThis.testImageSupabase = mock.supabase;
  const response = await POST(request());
  assert.equal(response.status, 503);
  assert.match((await response.json()).error, /may have been saved/);
  assert.equal(mock.calls.deletes.length, 0);
});

test("chunked oversized uploads are rejected before processing", async () => {
  const mock = client();
  globalThis.testImageSupabase = mock.supabase;
  const stream = new ReadableStream({ start(controller) { controller.enqueue(new Uint8Array(4 * 1024 * 1024 + 65537)); controller.close(); } });
  const response = await POST(new Request("http://localhost/api/catalogue/images", {
    method: "POST", headers: { "content-type": "multipart/form-data; boundary=test" }, body: stream, duplex: "half",
  }));
  assert.equal(response.status, 413);
  assert.equal(mock.calls.uploads.length, 0);
});
