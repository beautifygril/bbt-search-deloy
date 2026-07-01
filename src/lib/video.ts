export function buildVideoUrl(objectKey: string) {
  const baseUrl =
    process.env.NEXT_PUBLIC_R2_PUBLIC_BASE_URL ?? process.env.R2_PUBLIC_BASE_URL;
  return baseUrl ? `${baseUrl}/${objectKey}` : objectKey;
}

export function buildProxiedVideoUrl(objectKey: string) {
  return `/api/video?key=${encodeURIComponent(objectKey)}`;
}

export function buildAssetUrl(objectKey: string) {
  const baseUrl =
    process.env.NEXT_PUBLIC_R2_PUBLIC_BASE_URL ?? process.env.R2_PUBLIC_BASE_URL;
  return baseUrl ? `${baseUrl}/${objectKey}` : objectKey;
}

export function buildThumbnailObjectKey(episodeCode: string, lineIndex: number) {
  return `thumbnails/${episodeCode.toLowerCase()}/${lineIndex
    .toString()
    .padStart(4, "0")}.jpg`;
}

export function buildThumbnailUrl(episodeCode: string, lineIndex: number) {
  return buildAssetUrl(buildThumbnailObjectKey(episodeCode, lineIndex));
}
