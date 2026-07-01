import { InteractiveResults } from "@/components/InteractiveResults";
import { SearchHero } from "@/components/SearchHero";
import { getRecommendedResults } from "@/lib/search";

export default async function HomePage() {
  const results = await getRecommendedResults();

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-7xl flex-col px-4 pb-20 pt-8 md:px-6">
      <SearchHero />
      <InteractiveResults
        items={results}
        title="随机推荐"
        emptyMessage="还没有可展示的素材片段。"
      />
    </main>
  );
}
