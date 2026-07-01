"use client";

import { ResultCard } from "@/components/ResultCard";
import type { SearchResultItem } from "@/types";

interface ResultGridProps {
  items: SearchResultItem[];
  onSelect: (index: number) => void;
}

export function ResultGrid({ items, onSelect }: ResultGridProps) {
  return (
    <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
      {items.map((item, index) => (
        <ResultCard key={item.id} item={item} onSelect={() => onSelect(index)} />
      ))}
    </div>
  );
}
