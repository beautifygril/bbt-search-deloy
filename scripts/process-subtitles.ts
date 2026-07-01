import fs from "node:fs/promises";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

type ParsedSrtLine = {
  index: number;
  startTime: number;
  endTime: number;
  text: string;
};

type SubtitleJsonLine = {
  line_index: number;
  start_time: number;
  end_time: number;
  text_en: string;
  text_zh: string;
  search_text: string;
};

type EpisodeJson = {
  episode: {
    episode_code: string;
    season: number;
    episode: number;
    title_en: string;
    title_zh: string | null;
    video_file_name: string;
    video_object_key: string;
  };
  lines: SubtitleJsonLine[];
};

type EpisodeRow = {
  id: string;
  episode_code: string;
};

const PROJECT_ROOT = process.cwd();
const SUBTITLE_DIR = path.join(PROJECT_ROOT, "data", "raw", "subtitles");
const OUTPUT_DIR = path.join(PROJECT_ROOT, "data", "processed", "json");
const ENV_PATH = path.join(PROJECT_ROOT, ".env.local");
const TIME_DRIFT_WARNING_SECONDS = 0.5;
const INSERT_BATCH_SIZE = 500;

const EPISODE_META: Record<string, { titleEn: string; titleZh: string | null }> = {
  S01E01: { titleEn: "Pilot", titleZh: "试播集" },
  S01E02: { titleEn: "The Big Bran Hypothesis", titleZh: "大脑假说" }
};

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

function cleanText(text: string) {
  return text
    .replace(/\{[^}]*\}/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\\N/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function parseSrtTime(value: string) {
  const match = value.match(/^(\d{2}):(\d{2}):(\d{2}),(\d{3})$/);
  if (!match) {
    throw new Error(`Invalid SRT timestamp: ${value}`);
  }

  const [, hours, minutes, seconds, milliseconds] = match;
  return (
    Number(hours) * 3600 +
    Number(minutes) * 60 +
    Number(seconds) +
    Number(milliseconds) / 1000
  );
}

function parseSrt(content: string) {
  const normalized = content.replace(/^\uFEFF/, "").replace(/\r/g, "");
  const blocks = normalized.split(/\n{2,}/).filter((block) => block.trim().length > 0);

  return blocks.map((block) => {
    const lines = block
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);

    if (lines.length < 3) {
      throw new Error(`Invalid SRT block: ${block}`);
    }

    const index = Number(lines[0]);
    const [startText, endText] = lines[1].split(/\s+-->\s+/);
    const text = cleanText(lines.slice(2).join(" "));

    return {
      index,
      startTime: parseSrtTime(startText),
      endTime: parseSrtTime(endText),
      text
    } satisfies ParsedSrtLine;
  });
}

function buildEpisodeMeta(episodeCode: string) {
  const match = episodeCode.match(/^S(\d{2})E(\d{2})$/);
  if (!match) {
    throw new Error(`Unsupported episode code: ${episodeCode}`);
  }

  const [, season, episode] = match;
  const meta = EPISODE_META[episodeCode] ?? {
    titleEn: episodeCode,
    titleZh: null
  };

  return {
    episode_code: episodeCode,
    season: Number(season),
    episode: Number(episode),
    title_en: meta.titleEn,
    title_zh: meta.titleZh,
    video_file_name: `${episodeCode}.mp4`,
    video_object_key: `episodes/${episodeCode.toLowerCase()}.mp4`
  };
}

function alignSubtitles(
  episodeCode: string,
  enLines: ParsedSrtLine[],
  zhLines: ParsedSrtLine[]
) {
  const aligned: SubtitleJsonLine[] = [];
  const skippedEn: ParsedSrtLine[] = [];
  const skippedZh: ParsedSrtLine[] = [];
  let mismatchCount = 0;
  let i = 0;
  let j = 0;

  while (i < enLines.length && j < zhLines.length) {
    const enLine = enLines[i];
    const zhLine = zhLines[j];
    const currentDrift = Math.abs(enLine.startTime - zhLine.startTime);
    const skipZhDrift =
      j + 1 < zhLines.length
        ? Math.abs(enLine.startTime - zhLines[j + 1].startTime)
        : Number.POSITIVE_INFINITY;
    const skipEnDrift =
      i + 1 < enLines.length
        ? Math.abs(enLines[i + 1].startTime - zhLine.startTime)
        : Number.POSITIVE_INFINITY;

    if (currentDrift > TIME_DRIFT_WARNING_SECONDS) {
      if (skipZhDrift < currentDrift && skipZhDrift <= TIME_DRIFT_WARNING_SECONDS) {
        skippedZh.push(zhLine);
        j += 1;
        continue;
      }

      if (skipEnDrift < currentDrift && skipEnDrift <= TIME_DRIFT_WARNING_SECONDS) {
        skippedEn.push(enLine);
        i += 1;
        continue;
      }

      mismatchCount += 1;
      console.warn(
        `[${episodeCode}] line ${aligned.length + 1} time drift warning: en=${enLine.startTime.toFixed(3)} zh=${zhLine.startTime.toFixed(3)}`
      );
    }

    aligned.push({
      line_index: aligned.length + 1,
      start_time: Number(enLine.startTime.toFixed(3)),
      end_time: Number(enLine.endTime.toFixed(3)),
      text_en: enLine.text,
      text_zh: zhLine.text,
      search_text: `${enLine.text} ${zhLine.text}`.trim()
    });

    i += 1;
    j += 1;
  }

  if (i < enLines.length) {
    skippedEn.push(...enLines.slice(i));
  }

  if (j < zhLines.length) {
    skippedZh.push(...zhLines.slice(j));
  }

  if (skippedEn.length > 0 || skippedZh.length > 0) {
    console.warn(
      `[${episodeCode}] alignment skipped rows: en=${skippedEn.length} zh=${skippedZh.length}`
    );
  }

  return { aligned, mismatchCount, skippedEn, skippedZh };
}

async function saveJson(episodeCodeLower: string, data: EpisodeJson) {
  await fs.mkdir(OUTPUT_DIR, { recursive: true });
  const outputPath = path.join(OUTPUT_DIR, `${episodeCodeLower}.json`);
  await fs.writeFile(outputPath, `${JSON.stringify(data, null, 2)}\n`, "utf8");
  return outputPath;
}

async function getSupabaseAdminClient() {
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

async function upsertEpisode(
  supabase: Awaited<ReturnType<typeof getSupabaseAdminClient>>,
  episode: EpisodeJson["episode"]
) {
  const payload = {
    season: episode.season,
    episode: episode.episode,
    episode_code: episode.episode_code,
    title_en: episode.title_en,
    title_zh: episode.title_zh,
    video_object_key: episode.video_object_key
  };

  const { error: upsertError } = await supabase
    .from("episodes")
    .upsert(payload, { onConflict: "episode_code" });

  if (upsertError) {
    throw new Error(`[${episode.episode_code}] failed to upsert episode: ${upsertError.message}`);
  }

  const { data, error } = await supabase
    .from("episodes")
    .select("id, episode_code")
    .eq("episode_code", episode.episode_code)
    .single<EpisodeRow>();

  if (error || !data) {
    throw new Error(`[${episode.episode_code}] failed to load episode row after upsert: ${error?.message ?? "not found"}`);
  }

  return data;
}

async function replaceSubtitleLines(
  supabase: Awaited<ReturnType<typeof getSupabaseAdminClient>>,
  episodeId: string,
  episodeCode: string,
  lines: SubtitleJsonLine[]
) {
  const { error: deleteError } = await supabase
    .from("subtitle_lines")
    .delete()
    .eq("episode_id", episodeId);

  if (deleteError) {
    throw new Error(`[${episodeCode}] failed to clear old subtitle lines: ${deleteError.message}`);
  }

  for (let start = 0; start < lines.length; start += INSERT_BATCH_SIZE) {
    const batch = lines.slice(start, start + INSERT_BATCH_SIZE).map((line) => ({
      episode_id: episodeId,
      line_index: line.line_index,
      start_time: line.start_time,
      end_time: line.end_time,
      text_en: line.text_en,
      text_zh: line.text_zh
    }));

    const { error: insertError } = await supabase.from("subtitle_lines").insert(batch);
    if (insertError) {
      throw new Error(
        `[${episodeCode}] failed to insert subtitle batch starting at ${start + 1}: ${insertError.message}`
      );
    }
  }
}

async function listEpisodePrefixes() {
  const entries = await fs.readdir(SUBTITLE_DIR, { withFileTypes: true });
  const prefixes = new Set<string>();

  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const match = entry.name.match(/^(s\d{2}e\d{2})\.en\.srt$/i);
    if (match) {
      prefixes.add(match[1].toLowerCase());
    }
  }

  return [...prefixes].sort();
}

async function buildEpisodeJson(episodeCodeLower: string) {
  const episodeCode = episodeCodeLower.toUpperCase();
  const enPath = path.join(SUBTITLE_DIR, `${episodeCodeLower}.en.srt`);
  const zhPath = path.join(SUBTITLE_DIR, `${episodeCodeLower}.zh.srt`);

  const [enContent, zhContent] = await Promise.all([
    fs.readFile(enPath, "utf8"),
    fs.readFile(zhPath, "utf8")
  ]);

  const enLines = parseSrt(enContent);
  const zhLines = parseSrt(zhContent);
  const { aligned, mismatchCount, skippedEn, skippedZh } = alignSubtitles(
    episodeCode,
    enLines,
    zhLines
  );
  const episode = buildEpisodeMeta(episodeCode);

  const json: EpisodeJson = {
    episode,
    lines: aligned
  };

  return {
    json,
    outputPath: await saveJson(episodeCodeLower, json),
    enCount: enLines.length,
    zhCount: zhLines.length,
    alignedCount: aligned.length,
    mismatchCount,
    skippedEnCount: skippedEn.length,
    skippedZhCount: skippedZh.length
  };
}

async function main() {
  await ensureEnvLoaded();
  const supabase = await getSupabaseAdminClient();
  const episodePrefixes = await listEpisodePrefixes();

  if (episodePrefixes.length === 0) {
    throw new Error(`No subtitle pairs found in ${SUBTITLE_DIR}`);
  }

  for (const episodeCodeLower of episodePrefixes) {
    const result = await buildEpisodeJson(episodeCodeLower);
    const episodeRow = await upsertEpisode(supabase, result.json.episode);
    await replaceSubtitleLines(
      supabase,
      episodeRow.id,
      result.json.episode.episode_code,
      result.json.lines
    );

    console.log(
      `[${result.json.episode.episode_code}] en=${result.enCount} zh=${result.zhCount} aligned=${result.alignedCount} mismatch=${result.mismatchCount} skippedEn=${result.skippedEnCount} skippedZh=${result.skippedZhCount} json=${path.relative(PROJECT_ROOT, result.outputPath)}`
    );
  }

  console.log("Subtitle processing and Supabase import completed.");
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
