import fs from "node:fs/promises";
import path from "node:path";
import { execFile } from "node:child_process";
import ffmpegInstaller from "@ffmpeg-installer/ffmpeg";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";

type EpisodeJson = {
  episode: {
    episode_code: string;
    video_file_name: string;
  };
  lines: Array<{
    line_index: number;
    start_time: number;
  }>;
};

const PROJECT_ROOT = process.cwd();
const ENV_PATH = path.join(PROJECT_ROOT, ".env.local");
const JSON_DIR = path.join(PROJECT_ROOT, "data", "processed", "json");
const THUMBNAIL_DIR = path.join(PROJECT_ROOT, "data", "processed", "thumbnails");
const RAW_VIDEO_DIR = path.join(PROJECT_ROOT, "data", "raw", "videos");
const PROCESSED_VIDEO_DIR = path.join(PROJECT_ROOT, "data", "processed", "videos");
const THUMB_WIDTH = 960;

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

function buildThumbnailObjectKey(episodeCode: string, lineIndex: number) {
  return `thumbnails/${episodeCode.toLowerCase()}/${lineIndex
    .toString()
    .padStart(4, "0")}.jpg`;
}

function findLocalVideoPath(fileName: string) {
  const processedPath = path.join(PROCESSED_VIDEO_DIR, fileName);
  const rawPath = path.join(RAW_VIDEO_DIR, fileName);
  return fs
    .access(processedPath)
    .then(() => processedPath)
    .catch(async () => {
      await fs.access(rawPath);
      return rawPath;
    });
}

async function ensureRunnableFfmpegPath() {
  const resolvedPath = ffmpegInstaller?.path;
  if (!resolvedPath) {
    throw new Error("No runnable ffmpeg binary found.");
  }

  await fs.access(resolvedPath);
  return resolvedPath;
}

function runFfmpeg(
  executablePath: string,
  inputPath: string,
  timeInSeconds: number,
  outputPath: string
) {
  return new Promise<void>((resolve, reject) => {
    const ffmpegArgs = [
      "-ss",
      timeInSeconds.toFixed(3),
      "-i",
      inputPath,
      "-frames:v",
      "1",
      "-vf",
      `scale=${THUMB_WIDTH}:-1`,
      "-q:v",
      "3",
      "-y",
      outputPath
    ];

    execFile(executablePath, ffmpegArgs, (error, _stdout, stderr) => {
      if (error) {
        reject(new Error(`ffmpeg failed for ${outputPath}: ${stderr || error.message}`));
        return;
      }

      resolve();
    });
  });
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

async function uploadThumbnail(
  r2: S3Client,
  bucket: string,
  localPath: string,
  objectKey: string
) {
  const body = await fs.readFile(localPath);
  await r2.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: objectKey,
      Body: body,
      ContentType: "image/jpeg"
    })
  );
}

async function loadEpisodeJsonFiles() {
  const entries = await fs.readdir(JSON_DIR, { withFileTypes: true });
  const files = entries
    .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith(".json"))
    .map((entry) => path.join(JSON_DIR, entry.name))
    .sort();

  const loaded: EpisodeJson[] = [];
  for (const filePath of files) {
    const content = await fs.readFile(filePath, "utf8");
    loaded.push(JSON.parse(content) as EpisodeJson);
  }

  return loaded;
}

async function main() {
  await ensureEnvLoaded();
  const bucket = requireEnv("R2_BUCKET");
  const r2 = await createR2Client();
  const episodes = await loadEpisodeJsonFiles();
  const ffmpegExecutablePath = await ensureRunnableFfmpegPath();

  if (episodes.length === 0) {
    throw new Error("No processed episode JSON files found.");
  }

  await fs.mkdir(THUMBNAIL_DIR, { recursive: true });

  for (const episode of episodes) {
    const episodeCode = episode.episode.episode_code;
    const videoPath = await findLocalVideoPath(episode.episode.video_file_name);
    const localEpisodeDir = path.join(THUMBNAIL_DIR, episodeCode.toLowerCase());
    await fs.mkdir(localEpisodeDir, { recursive: true });

    console.log(`[${episodeCode}] generating ${episode.lines.length} thumbnails...`);

    for (const line of episode.lines) {
      const fileName = `${line.line_index.toString().padStart(4, "0")}.jpg`;
      const localThumbPath = path.join(localEpisodeDir, fileName);
      const objectKey = buildThumbnailObjectKey(episodeCode, line.line_index);

      await runFfmpeg(
        ffmpegExecutablePath,
        videoPath,
        Math.max(0, line.start_time),
        localThumbPath
      );
      await uploadThumbnail(r2, bucket, localThumbPath, objectKey);
    }

    console.log(`[${episodeCode}] thumbnails uploaded.`);
  }

  console.log("Thumbnail generation and R2 upload completed.");
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
