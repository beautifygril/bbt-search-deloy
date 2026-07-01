"use client";

import { useEffect, useMemo, useState } from "react";
import { ResultGrid } from "@/components/ResultGrid";
import { VideoModal } from "@/components/VideoModal";
import type { SearchResultItem } from "@/types";

interface InteractiveResultsProps {
  items: SearchResultItem[];
  title: string;
  emptyMessage: string;
  initialActiveId?: string;
}

export function InteractiveResults({
  items,
  title,
  emptyMessage,
  initialActiveId
}: InteractiveResultsProps) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [hasAutoOpened, setHasAutoOpened] = useState(false);

  useEffect(() => {
    setHasAutoOpened(false);
  }, [initialActiveId]);

  const activeItem = useMemo(() => {
    if (activeIndex === null) {
      return null;
    }

    return items[activeIndex] ?? null;
  }, [activeIndex, items]);

  useEffect(() => {
    if (!initialActiveId || activeIndex !== null || hasAutoOpened) {
      return;
    }

    const nextIndex = items.findIndex((item) => item.id === initialActiveId);
    if (nextIndex >= 0) {
      setActiveIndex(nextIndex);
      setHasAutoOpened(true);
    }
  }, [activeIndex, hasAutoOpened, initialActiveId, items]);

  const openItem = (index: number) => {
    setActiveIndex(index);
  };

  const closeModal = () => {
    setActiveIndex(null);
  };

  const showPrevious = () => {
    setActiveIndex((current) => {
      if (current === null || items.length === 0) {
        return current;
      }

      return current === 0 ? items.length - 1 : current - 1;
    });
  };

  const showNext = () => {
    setActiveIndex((current) => {
      if (current === null || items.length === 0) {
        return current;
      }

      return current === items.length - 1 ? 0 : current + 1;
    });
  };

  return (
    <>
      <section className="mt-12">
        <div className="mb-6 text-center text-sm font-medium text-slate-500">
          {title}
        </div>
        {items.length > 0 ? (
          <ResultGrid items={items} onSelect={openItem} />
        ) : (
          <div className="rounded-3xl border border-[#dde3f4] bg-white/90 px-6 py-12 text-center text-slate-500 shadow-[0_18px_55px_rgba(15,23,42,0.06)]">
            {emptyMessage}
          </div>
        )}
      </section>

      <VideoModal
        item={activeItem}
        currentIndex={activeIndex}
        total={items.length}
        onClose={closeModal}
        onPrevious={showPrevious}
        onNext={showNext}
      />
    </>
  );
}
