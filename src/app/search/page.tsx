import { InteractiveResults } from "@/components/InteractiveResults";
import { SearchHero } from "@/components/SearchHero";
import {
  getRecommendedResults,
  getSubtitleLineById,
  searchSubtitleLines
} from "@/lib/search";

interface SearchPageProps {
  searchParams?: Promise<{
    q?: string;
    line?: string;
  }>;
}

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const params = searchParams ? await searchParams : undefined;
  const query = params?.q?.trim() ?? "";
  const lineId = params?.line?.trim() ?? "";
  let results = query
    ? await searchSubtitleLines(query)
    : await getRecommendedResults();
  const sharedItem = lineId ? await getSubtitleLineById(lineId) : null;

  if (sharedItem && !results.some((item) => item.id === sharedItem.id)) {
    results = [sharedItem, ...results];
  }

  if (!query && sharedItem) {
    results = [sharedItem];
  }

  return (
    <main className="mx-auto min-h-screen w-full max-w-7xl px-4 pb-20 pt-8 md:px-6">
      <SearchHero defaultValue={query} />
      <InteractiveResults
        items={results}
        initialActiveId={sharedItem?.id}
        title={query ? `搜索结果：${query}` : "随机推荐"}
        emptyMessage={
          query
            ? "没有查到结果，换个关键词试试。"
            : "还没有可展示的素材片段。"
        }
      />
    </main>
  );
}
