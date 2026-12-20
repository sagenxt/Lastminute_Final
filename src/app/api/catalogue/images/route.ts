import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prepareItemImage } from "@/lib/item-images";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const maxBytes = 4 * 1024 * 1024;
const bucket = "catalogue-images";
const imagePrefix = "/api/item-images/";
type ImageTarget = { brand_id: string; image_path: string | null };

function dbError(error: { code?: string; message: string }) {
  if (error.code === "PGRST202") return NextResponse.json({ error: "Item images require a database update." }, { status: 503 });
  if (error.code === "42501") return NextResponse.json({ error: "Business-wide Owner or Admin permission required." }, { status: 403 });
  if (error.code === "40001" || error.code === "23505" || error.code === "22023") {
    return NextResponse.json({ error: error.message }, { status: 409 });
  }
  console.error("Item image database error", error);
  return NextResponse.json({ error: "Could not update the item image." }, { status: 500 });
}

export async function GET() {
  try {
    const supabase = await createSupabaseServerClient();
    const { data: user, error: authError } = await supabase.auth.getUser();
    if (authError || !user.user) return NextResponse.json({ error: "Sign in to manage item images." }, { status: 401 });
    const { data, error } = await supabase.rpc("managed_item_images");
    if (error) return dbError(error);
    return NextResponse.json({ products: data }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("Item image list failed", error);
    return NextResponse.json({ error: "Item image service is unavailable." }, { status: 503 });
  }
}

export async function POST(request: Request) {
  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > maxBytes + 65536) {
    return NextResponse.json({ error: "Choose an image no larger than 4 MB." }, { status: 413 });
  }
  try {
    const supabase = await createSupabaseServerClient();
    const { data: user, error: authError } = await supabase.auth.getUser();
    if (authError || !user.user) return NextResponse.json({ error: "Sign in to manage item images." }, { status: 401 });
    const reader = request.body?.getReader();
    const contentType = request.headers.get("content-type");
    if (!reader || !contentType?.toLowerCase().startsWith("multipart/form-data;")) {
      return NextResponse.json({ error: "Choose a valid image." }, { status: 400 });
    }
    const chunks: Buffer[] = [];
    let received = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      received += value.byteLength;
      if (received > maxBytes + 65536) {
        await reader.cancel();
        return NextResponse.json({ error: "Choose an image no larger than 4 MB." }, { status: 413 });
      }
      chunks.push(Buffer.from(value));
    }
    let form: FormData;
    try {
      form = await new Request(request.url, { method: "POST", headers: { "Content-Type": contentType }, body: Uint8Array.from(Buffer.concat(chunks)) }).formData();
    } catch {
      return NextResponse.json({ error: "Choose a valid image." }, { status: 400 });
    }
    const productId = z.string().uuid().safeParse(form.get("productId"));
    const file = form.get("image");
    if (!productId.success || !(file instanceof File) || !file.size || file.size > maxBytes) {
      return NextResponse.json({ error: "Choose a JPEG, PNG or WebP image no larger than 4 MB." }, { status: 400 });
    }
    const target = await supabase.rpc("item_image_target", { p_product_id: productId.data });
    if (target.error) return dbError(target.error);
    const previous = target.data as ImageTarget;

    let image: Buffer;
    try {
      image = await prepareItemImage(Buffer.from(await file.arrayBuffer()));
    } catch (error) {
      console.error("Invalid item image", error instanceof Error ? error.message : error);
      return NextResponse.json({ error: "Choose a valid, non-animated JPEG, PNG or WebP image under 40 megapixels." }, { status: 400 });
    }
    if (image.length > maxBytes) return NextResponse.json({ error: "The processed image is too large. Choose a smaller image." }, { status: 400 });

    const objectName = `${previous.brand_id}/${productId.data}/${randomUUID()}.webp`;
    const upload = await supabase.storage.from(bucket).upload(objectName, image, { contentType: "image/webp", upsert: false });
    if (upload.error) {
      console.error("Item image upload failed", upload.error);
      return NextResponse.json({ error: "Could not upload the image. Please try again." }, { status: 500 });
    }
    const saved = await supabase.rpc("set_item_image", {
      p_product_id: productId.data, p_object_name: objectName, p_expected_path: previous.image_path,
    });
    const imagePath = `${imagePrefix}${objectName}`;
    let warning = "";
    if (saved.error) {
      const check = await supabase.rpc("item_image_target", { p_product_id: productId.data });
      if (check.error) {
        console.error("Could not verify item image after update failure", saved.error, check.error);
        return NextResponse.json({ error: "The image may have been saved. Refresh Items before trying again." }, { status: 503 });
      }
      if ((check.data as ImageTarget).image_path !== imagePath) {
        const cleanup = await supabase.storage.from(bucket).remove([objectName]);
        const response = dbError(saved.error);
        if (!cleanup.error) return response;
        console.error("Could not clean up an unused item image", cleanup.error);
        const details = (await response.json()) as { error: string };
        return NextResponse.json({ error: `${details.error} The unused upload could not be removed from storage.` }, { status: response.status });
      }
      warning = "Image saved, but the save confirmation was delayed.";
    }
    if (previous.image_path?.startsWith(`${imagePrefix}${previous.brand_id}/${productId.data}/`)) {
      const cleanup = await supabase.storage.from(bucket).remove([previous.image_path.slice(imagePrefix.length)]);
      if (cleanup.error) {
        console.error("Could not clean up the previous item image", cleanup.error);
        warning = `${warning} Image saved, but the previous image could not be removed from storage.`.trim();
      }
    }
    return NextResponse.json({ imagePath, warning });
  } catch (error) {
    console.error("Item image request failed", error);
    return NextResponse.json({ error: "The item image service is unavailable. Refresh Items before retrying." }, { status: 503 });
  }
}
