import fs from "node:fs/promises";
import path from "node:path";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { createClient } from "@supabase/supabase-js";

const PROJECT_ROOT = process.cwd();
const ENV_PATH = path.join(PROJECT_ROOT, ".env.local");
const RAW_VIDEO_DIR = path.join(PROJECT_ROOT, "data", "raw", "videos");
const PROCESSED_VIDEO_DIR = path.join(PROJECT_ROOT, "data", "processed", "videos");

function loadEnvFile(content: string) {
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const separatorIndex = line.indexOf("=");
    if (separatorIndex === -1) continue;

    const key = line.slice(0, separatorIndex).trim();
    let value = line.slice(separatorIndex + 1).trim();

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    if (!process.env[key]) {
      process.env[key] = value;
    }
  }
}

async function ensureEnvLoaded() {
  const envFile = await fs.readFile(ENV_PATH, "utf8");
  loadEnvFile(envFile);
}

function requireEnv(name: string) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }

  return value;
}

function validateR2Credentials() {
  const accessKeyId = requireEnv("R2_ACCESS_KEY_ID");
  const secretAccessKey = requireEnv("R2_SECRET_ACCESS_KEY");

  if (accessKeyId.length !== 32) {
    throw new Error(
      `R2_ACCESS_KEY_ID length is ${accessKeyId.length}, expected 32. Please re-copy it from Cloudflare R2.`
    );
  }

  if (secretAccessKey.length !== 64) {
    throw new Error(
      `R2_SECRET_ACCESS_KEY length is ${secretAccessKey.length}, expected 64. Please re-copy it from Cloudflare R2.`
    );
  }
}

function buildObjectKey(fileName: string) {
  const match = fileName.match(/^(S\d{2}E\d{2})\.mp4$/i);
  if (!match) {
    throw new Error(`Unsupported video file name: ${fileName}`);
  }

  return `episodes/${match[1].toLowerCase()}.mp4`;
}

async function pickVideoDir() {
  const processedEntries = await fs.readdir(PROCESSED_VIDEO_DIR, { withFileTypes: true }).catch(() => []);
  const hasProcessedMp4 = processedEntries.some(
    (entry) => entry.isFile() && entry.name.toLowerCase().endsWith(".mp4")
  );

  return hasProcessedMp4 ? PROCESSED_VIDEO_DIR : RAW_VIDEO_DIR;
}

async function listMp4Files() {
  const videoDir = await pickVideoDir();
  const entries = await fs.readdir(videoDir, { withFileTypes: true });
  const files = entries
    .filter((entry) => entry.isFile() && /^S\d{2}E\d{2}\.mp4$/i.test(entry.name))
    .map((entry) => path.join(videoDir, entry.name))
    .sort();

  return { videoDir, files };
}

async function createR2Client() {
  await ensureEnvLoaded();
  const accountId = requireEnv("R2_ACCOUNT_ID");
  const accessKeyId = requireEnv("R2_ACCESS_KEY_ID");
  const secretAccessKey = requireEnv("R2_SECRET_ACCESS_KEY");

  return new S3Client({
    region: "auto",
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId,
      secretAccessKey
    }
  });
}

async function createSupabaseAdminClient() {
  await ensureEnvLoaded();
  const url = requireEnv("NEXT_PUBLIC_SUPABASE_URL");
  const serviceRoleKey = requireEnv("SUPABASE_SERVICE_ROLE_KEY");

  return createClient(url, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false
    }
  });
}

async function uploadFile(
  r2: S3Client,
  bucket: string,
  filePath: string,
  objectKey: string
) {
  const body = await fs.readFile(filePath);

  await r2.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: objectKey,
      Body: body,
      ContentType: "video/mp4"
    })
  );
}

async function updateEpisodeVideoKey(
  supabase: Awaited<ReturnType<typeof createSupabaseAdminClient>>,
  episodeCode: string,
  objectKey: string
) {
  const { error } = await supabase
    .from("episodes")
    .update({ video_object_key: objectKey })
    .eq("episode_code", episodeCode);

  if (error) {
    throw new Error(`[${episodeCode}] failed to update video_object_key: ${error.message}`);
  }
}

async function main() {
  await ensureEnvLoaded();
  validateR2Credentials();
  const bucket = requireEnv("R2_BUCKET");
  const publicBaseUrl = requireEnv("R2_PUBLIC_BASE_URL").replace(/\/+$/, "");
  const r2 = await createR2Client();
  const supabase = await createSupabaseAdminClient();
  const { videoDir, files } = await listMp4Files();

  if (files.length === 0) {
    throw new Error(`No MP4 files found in ${videoDir}`);
  }

  console.log(`Using video directory: ${path.relative(PROJECT_ROOT, videoDir)}`);

  for (const filePath of files) {
    const fileName = path.basename(filePath);
    const episodeCode = fileName.replace(/\.mp4$/i, "").toUpperCase();
    const objectKey = buildObjectKey(fileName);

    await uploadFile(r2, bucket, filePath, objectKey);
    await updateEpisodeVideoKey(supabase, episodeCode, objectKey);

    console.log(
      `[${episodeCode}] uploaded -> ${objectKey} -> ${publicBaseUrl}/${objectKey}`
    );
  }

  console.log("R2 upload and Supabase video_object_key sync completed.");
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
