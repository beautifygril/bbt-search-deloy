import { buildVideoUrl } from "@/lib/video";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const objectKey = searchParams.get("key");

  if (!objectKey) {
    return new Response("Missing key", { status: 400 });
  }

  const targetUrl = buildVideoUrl(objectKey);
  const rangeHeader = request.headers.get("range");

  const upstream = await fetch(targetUrl, {
    headers: rangeHeader ? { range: rangeHeader } : undefined,
    cache: "no-store"
  });

  if (!upstream.ok && upstream.status !== 206) {
    return new Response("Failed to load video", { status: upstream.status });
  }

  const responseHeaders = new Headers();
  const contentType = upstream.headers.get("content-type");
  const contentLength = upstream.headers.get("content-length");
  const contentRange = upstream.headers.get("content-range");
  const acceptRanges = upstream.headers.get("accept-ranges");

  if (contentType) responseHeaders.set("content-type", contentType);
  if (contentLength) responseHeaders.set("content-length", contentLength);
  if (contentRange) responseHeaders.set("content-range", contentRange);
  if (acceptRanges) responseHeaders.set("accept-ranges", acceptRanges);
  responseHeaders.set("cache-control", "public, max-age=60");

  return new Response(upstream.body, {
    status: upstream.status,
    headers: responseHeaders
  });
}
