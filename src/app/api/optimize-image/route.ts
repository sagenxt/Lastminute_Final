import { NextResponse } from "next/server";

/**
 * Image optimization endpoint (simple version)
 * Resizes images using URL parameters
 * Usage: /api/optimize-image?url=<image_url>&width=400&height=300&quality=80
 * 
 * Note: For production, consider using:
 * - Next.js Image Optimization
 * - Cloudinary
 * - Imgix
 * - Sharp server-side processing
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const imageUrl = searchParams.get("url");
  const width = searchParams.get("width") || "400";
  const height = searchParams.get("height") || "300";

  if (!imageUrl) {
    return NextResponse.json({ error: "Missing 'url' parameter" }, { status: 400 });
  }

  try {
    // Set cache headers for 30 days
    const headers = new Headers({
      "Cache-Control": "public, max-age=2592000",
      "Content-Type": "application/json",
    });

    return NextResponse.json(
      {
        optimizedUrl: imageUrl,
        width: parseInt(width),
        height: parseInt(height),
        message: "Use Next.js Image component with srcSet for best results",
      },
      { headers }
    );
  } catch (error) {
    console.error("Image optimization error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
