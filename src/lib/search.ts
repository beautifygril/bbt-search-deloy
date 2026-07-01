import { getSupabaseRestConfig } from "@/lib/supabase";
import { buildProxiedVideoUrl, buildThumbnailUrl } from "@/lib/video";
import type { SearchResultItem } from "@/types";

export const sampleKeywords = [
  "crazy",
  "peanut",
  "thai",
  "penny",
  "superman"
];

const fallbackThumbnail =
  "https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&w=1200&q=80";

interface SubtitleLineRow {
  id: string;
  line_index: number;
  start_time: number;
  end_time: number;
  text_en: string;
  text_zh: string | null;
  episodes:
    | {
        episode_code: string;
        video_object_key: string | null;
      }
    | {
        episode_code: string;
        video_object_key: string | null;
      }[]
    | null;
}

const fallbackResults: SearchResultItem[] = [
  {
    id: "fallback-1",
    lineIndex: 1,
    episodeCode: "S01E02",
    displayTime: "17:57",
    textEn: "So too I regret my participation in what was...",
    textZh: "我也后悔了我的加入",
    thumbnailUrl: fallbackThumbnail,
    startTime: 1077,
    endTime: 1080,
    videoObjectKey: null,
    videoUrl: null
  },
  {
    id: "fallback-2",
    lineIndex: 2,
    episodeCode: "S01E02",
    displayTime: "19:27",
    textEn: "We could put her stereo back there...",
    textZh: "我们可以把音响放这边...",
    thumbnailUrl: fallbackThumbnail,
    startTime: 1167,
    endTime: 1170,
    videoObjectKey: null,
    videoUrl: null
  },
  {
    id: "fallback-3",
    lineIndex: 3,
    episodeCode: "S01E02",
    displayTime: "19:30",
    textEn: "Run an infrared repeater.",
    textZh: "装个红外线转接器",
    thumbnailUrl: fallbackThumbnail,
    startTime: 1170,
    endTime: 1173,
    videoObjectKey: null,
    videoUrl: null
  }
];

function formatDisplayTime(seconds: number) {
  const total = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(total / 60);
  const remainder = total % 60;
  return `${minutes}:${remainder.toString().padStart(2, "0")}`;
}

function normalizeForSearch(value: string) {
  return value
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\u4e00-\u9fff]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function compactForSearch(value: string) {
  return normalizeForSearch(value).replace(/\s+/g, "");
}

function buildSearchTokens(value: string) {
  return normalizeForSearch(value).split(" ").filter(Boolean);
}

function scoreSubtitleRow(row: SubtitleLineRow, query: string) {
  const mergedText = `${row.text_en} ${row.text_zh ?? ""}`;
  const normalizedText = normalizeForSearch(mergedText);
  const compactText = compactForSearch(mergedText);
  const normalizedQuery = normalizeForSearch(query);
  const compactQuery = compactForSearch(query);
  const queryTokens = buildSearchTokens(query);
  const textTokens = new Set(buildSearchTokens(mergedText));

  if (!normalizedQuery) {
    return 0;
  }

  let score = 0;

  if (normalizedText === normalizedQuery || compactText === compactQuery) {
    score += 200;
  }

  if (normalizedText.includes(normalizedQuery)) {
    score += 120;
  }

  if (compactText.includes(compactQuery)) {
    score += 80;
  }

  let matchedTokenCount = 0;
  for (const token of queryTokens) {
    if (textTokens.has(token)) {
      matchedTokenCount += 1;
    }
  }

  if (queryTokens.length > 0) {
    score += Math.round((matchedTokenCount / queryTokens.length) * 60);
  }

  if (
    queryTokens.length > 1 &&
    matchedTokenCount >= Math.max(2, Math.ceil(queryTokens.length * 0.6))
  ) {
    score += 30;
  }

  if (normalizedText.startsWith(normalizedQuery)) {
    score += 15;
  }

  return score;
}

function mapRowToResult(row: SubtitleLineRow): SearchResultItem {
  const episode = Array.isArray(row.episodes) ? row.episodes[0] : row.episodes;

  return {
    id: row.id,
    lineIndex: row.line_index,
    episodeCode: episode?.episode_code ?? "UNKNOWN",
    displayTime: formatDisplayTime(row.start_time),
    textEn: row.text_en,
    textZh: row.text_zh ?? "",
    thumbnailUrl: episode?.episode_code
      ? buildThumbnailUrl(episode.episode_code, row.line_index)
      : fallbackThumbnail,
    startTime: row.start_time,
    endTime: row.end_time,
    videoObjectKey: episode?.video_object_key ?? null,
    videoUrl: episode?.video_object_key
      ? buildProxiedVideoUrl(episode.video_object_key)
      : null
  };
}

async function fetchSubtitleRows(query?: string, limit?: number) {
  const config = getSupabaseRestConfig();

  if (!config) {
    return null;
  }

  const params = new URLSearchParams();
  params.set(
    "select",
    "id,line_index,start_time,end_time,text_en,text_zh,episodes!inner(episode_code,video_object_key)"
  );
  params.set("order", "start_time.asc");
  params.set("limit", String(limit ?? (query ? 18 : 9)));

  if (query) {
    params.set(
      "or",
      `(search_text.ilike.*${query}*,text_en.ilike.*${query}*,text_zh.ilike.*${query}*)`
    );
  }

  const response = await fetch(`${config.restUrl}/subtitle_lines?${params}`, {
    headers: {
      apikey: config.apiKey,
      Authorization: `Bearer ${config.apiKey}`
    },
    cache: "no-store"
  });

  if (!response.ok) {
    return null;
  }

  return (await response.json()) as SubtitleLineRow[];
}

function rankRowsLocally(rows: SubtitleLineRow[], query: string, limit = 18) {
  return rows
    .map((row) => ({
      row,
      score: scoreSubtitleRow(row, query)
    }))
    .filter((entry) => entry.score > 0)
    .sort((left, right) => {
      if (right.score !== left.score) {
        return right.score - left.score;
      }

      if (left.row.start_time !== right.row.start_time) {
        return left.row.start_time - right.row.start_time;
      }

      return left.row.line_index - right.row.line_index;
    })
    .slice(0, limit)
    .map((entry) => entry.row);
}

async function fetchSubtitleRowById(id: string) {
  const config = getSupabaseRestConfig();

  if (!config) {
    return null;
  }

  const params = new URLSearchParams();
  params.set(
    "select",
    "id,line_index,start_time,end_time,text_en,text_zh,episodes!inner(episode_code,video_object_key)"
  );
  params.set("id", `eq.${id}`);
  params.set("limit", "1");

  const response = await fetch(`${config.restUrl}/subtitle_lines?${params}`, {
    headers: {
      apikey: config.apiKey,
      Authorization: `Bearer ${config.apiKey}`
    },
    cache: "no-store"
  });

  if (!response.ok) {
    return null;
  }

  const rows = (await response.json()) as SubtitleLineRow[];
  return rows[0] ?? null;
}

export async function getRecommendedResults() {
  const data = await fetchSubtitleRows();

  if (!data || data.length === 0) {
    return fallbackResults;
  }

  const mapped = data.map(mapRowToResult);
  return [...mapped].sort(() => Math.random() - 0.5).slice(0, 9);
}

export async function searchSubtitleLines(query: string) {
  const normalizedQuery = query.trim();

  if (!normalizedQuery) {
    return [];
  }

  const allRows = await fetchSubtitleRows(undefined, 1000);

  if (allRows && allRows.length > 0) {
    return rankRowsLocally(allRows, normalizedQuery).map(mapRowToResult);
  }

  if (!allRows) {
    return fallbackResults.filter((item) => {
      const mockRow: SubtitleLineRow = {
        id: item.id,
        line_index: item.lineIndex,
        start_time: item.startTime,
        end_time: item.endTime,
        text_en: item.textEn,
        text_zh: item.textZh,
        episodes: {
          episode_code: item.episodeCode,
          video_object_key: item.videoObjectKey
        }
      };

      return scoreSubtitleRow(mockRow, normalizedQuery) > 0;
    }).slice(0, 18);
  }

  return [];
}

export async function getSubtitleLineById(id: string) {
  const normalizedId = id.trim();

  if (!normalizedId) {
    return null;
  }

  const row = await fetchSubtitleRowById(normalizedId);
  return row ? mapRowToResult(row) : null;
}
