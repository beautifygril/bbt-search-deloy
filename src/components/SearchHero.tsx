import { KeywordChips } from "@/components/KeywordChips";
import { SearchBar } from "@/components/SearchBar";
import { sampleKeywords } from "@/lib/search";

interface SearchHeroProps {
  defaultValue?: string;
}

export function SearchHero({ defaultValue = "" }: SearchHeroProps) {
  return (
    <section className="mx-auto mt-12 flex w-full max-w-5xl flex-col items-center text-center md:mt-20">
      <div className="bg-gradient-to-r from-[#ff8d6a] via-[#ff5f8f] to-[#8b5cf6] bg-clip-text text-5xl font-bold text-transparent md:text-7xl">
        The Big Bang Theory
      </div>
      <div className="mt-3 text-sm tracking-[0.45em] text-slate-400 md:text-base">
        生 活 大 爆 炸
      </div>
      <p className="mt-5 max-w-2xl text-sm italic text-slate-500 md:text-base">
        &quot;I&apos;m not crazy, my mother had me tested.&quot; - Sheldon
        Cooper
      </p>
      <div className="mt-9 w-full max-w-3xl">
        <SearchBar defaultValue={defaultValue} />
      </div>
      <div className="mt-5 flex flex-col items-center gap-3">
        <div className="text-sm text-slate-400">试试这些关键词</div>
        <KeywordChips keywords={sampleKeywords} />
      </div>
    </section>
  );
}
