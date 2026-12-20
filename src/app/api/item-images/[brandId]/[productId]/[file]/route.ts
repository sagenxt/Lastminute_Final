import { z } from "zod";

const uuid = z.string().uuid();

export async function GET(_request: Request, { params }: { params: Promise<{ brandId: string; productId: string; file: string }> }) {
  const { brandId, productId, file } = await params;
  if (!uuid.safeParse(brandId).success || !uuid.safeParse(productId).success || !/^[0-9a-f-]{36}\.webp$/.test(file) || !uuid.safeParse(file.slice(0, -5)).success) {
    return new Response("Not found", { status: 404 });
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!url) {
    console.error("Supabase URL is required to serve item images");
    return new Response("Image service unavailable", { status: 503 });
  }
  try {
    const image = await fetch(`${url.replace(/\/$/, "")}/storage/v1/object/public/catalogue-images/${brandId}/${productId}/${file}`);
    if (!image.ok) {
      if (image.status !== 404) console.error("Item image fetch failed", image.status);
      return new Response("Image unavailable", { status: image.status === 404 ? 404 : 502 });
    }
    return new Response(image.body, { headers: { "Content-Type": "image/webp", "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" } });
  } catch (error) {
    console.error("Item image fetch failed", error);
    return new Response("Image unavailable", { status: 502 });
  }
}
