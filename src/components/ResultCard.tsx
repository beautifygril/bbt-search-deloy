"use client";

import type { SearchResultItem } from "@/types";

interface ResultCardProps {
  item: SearchResultItem;
  onSelect: () => void;
}

export function ResultCard({ item, onSelect }: ResultCardProps) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className="block w-full overflow-hidden rounded-2xl border border-[#d9e0f3] bg-[#0f172a] text-left shadow-[0_20px_50px_rgba(15,23,42,0.08)] transition hover:-translate-y-1 hover:shadow-[0_24px_55px_rgba(15,23,42,0.14)]"
    >
      <div className="relative aspect-video bg-slate-200">
        <img
          src={item.thumbnailUrl}
          alt={`${item.episodeCode} ${item.textEn}`}
          className="absolute inset-0 h-full w-full object-cover"
          onError={(event) => {
            event.currentTarget.src =
              "https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&w=1200&q=80";
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/18 to-transparent" />
        <div className="absolute left-3 top-3 rounded-md bg-black/65 px-2 py-1 text-xs font-medium text-white">
          {item.episodeCode}
        </div>
        <div className="absolute right-3 top-3 text-xs text-white/90">
          {item.displayTime}
        </div>
        <div className="absolute inset-x-0 bottom-0 p-4 text-white">
          <div className="line-clamp-2 text-lg font-medium drop-shadow-[0_2px_6px_rgba(0,0,0,0.55)]">
            {item.textEn}
          </div>
          <div className="mt-1 line-clamp-2 text-sm text-[#ffd86b] drop-shadow-[0_2px_6px_rgba(0,0,0,0.55)]">
            {item.textZh}
          </div>
        </div>
      </div>
    </button>
  );
}
