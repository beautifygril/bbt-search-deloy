interface KeywordChipsProps {
  keywords: string[];
}

export function KeywordChips({ keywords }: KeywordChipsProps) {
  return (
    <div className="flex flex-wrap justify-center gap-3">
      {keywords.map((keyword) => (
        <a
          key={keyword}
          href={`/search?q=${encodeURIComponent(keyword)}`}
          className="rounded-full border border-[#d6dcf8] bg-white px-4 py-2 text-sm text-slate-600 shadow-[0_8px_18px_rgba(15,23,42,0.05)] transition hover:border-[#bcc7ff] hover:text-slate-900"
        >
          {keyword}
        </a>
      ))}
    </div>
  );
}
