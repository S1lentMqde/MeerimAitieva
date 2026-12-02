"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { MediaImage } from "@/components/common/media-image";
import { EmptyState } from "@/components/common/empty-state";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { CATEGORY_LABELS, GALLERY_CATEGORIES } from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { GalleryRow, WorkCategory } from "@/types/database";

type Filter = WorkCategory | "all";

export function GalleryGrid({ items, showFilters = true }: { items: GalleryRow[]; showFilters?: boolean }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  const available = useMemo(
    () => GALLERY_CATEGORIES.filter((c) => items.some((i) => i.category === c)),
    [items],
  );
  const visible = useMemo(
    () => (filter === "all" ? items : items.filter((i) => i.category === filter)),
    [items, filter],
  );
  const current = openIndex !== null ? visible[openIndex] : null;

  if (items.length === 0) {
    return <EmptyState title="Работы скоро появятся" description="Фотографии работ загружаются администратором." />;
  }

  const step = (delta: number) =>
    setOpenIndex((i) => (i === null ? i : (i + delta + visible.length) % visible.length));

  return (
    <div className="space-y-8">
      {showFilters && available.length > 1 && (
        <div role="tablist" aria-label="Категории работ" className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
          {(["all", ...available] as Filter[]).map((c) => (
            <button
              key={c}
              type="button"
              role="tab"
              aria-selected={filter === c}
              onClick={() => setFilter(c)}
              className={cn(
                "shrink-0 rounded-full border px-4 py-2 text-xs tracking-[0.08em] transition-colors",
                filter === c
                  ? "border-gold bg-gold/10 text-champagne"
                  : "border-border text-muted-foreground hover:border-gold/40 hover:text-foreground",
              )}
            >
              {c === "all" ? "Все работы" : CATEGORY_LABELS[c]}
            </button>
          ))}
        </div>
      )}

      <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {visible.map((item, index) => (
          <li key={item.id}>
            <button
              type="button"
              onClick={() => setOpenIndex(index)}
              className="group relative block aspect-square w-full overflow-hidden rounded-lg border border-border focus-visible:ring-2 focus-visible:ring-gold"
              aria-label={`Открыть фото: ${item.title ?? (item.category ? CATEGORY_LABELS[item.category] : "работа")}`}
            >
              <MediaImage
                path={item.image_path}
                alt={item.title ?? "Работа студии"}
                sizes="(min-width: 1024px) 25vw, 50vw"
                className="transition-transform duration-700 group-hover:scale-[1.05]"
              />
              {item.before_image_path && (
                <span className="absolute top-2 left-2 rounded-full bg-black/70 px-2.5 py-1 text-[0.6rem] tracking-[0.14em] text-champagne uppercase">
                  До / после
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>

      <Dialog open={current !== null} onOpenChange={(open) => !open && setOpenIndex(null)}>
        <DialogContent className="max-w-[calc(100%-1.5rem)] gap-0 overflow-hidden border-border bg-background p-0 sm:max-w-4xl">
          {current && (
            <>
              <div className={cn("grid", current.before_image_path ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1")}>
                {current.before_image_path && (
                  <figure className="relative aspect-square bg-black sm:aspect-[4/5]">
                    <MediaImage path={current.before_image_path} alt="До процедуры" sizes="(min-width: 640px) 450px, 100vw" className="object-contain" />
                    <figcaption className="absolute top-3 left-3 rounded-full bg-black/70 px-3 py-1 text-xs text-champagne">До</figcaption>
                  </figure>
                )}
                <figure className={cn("relative bg-black", current.before_image_path ? "aspect-square sm:aspect-[4/5]" : "aspect-[4/5] max-h-[75vh] sm:aspect-[4/3]")}>
                  <MediaImage path={current.image_path} alt={current.title ?? "Работа студии"} sizes="(min-width: 640px) 900px, 100vw" className="object-contain" />
                  {current.before_image_path && (
                    <figcaption className="absolute top-3 left-3 rounded-full bg-black/70 px-3 py-1 text-xs text-champagne">После</figcaption>
                  )}
                </figure>
              </div>
              <div className="flex items-center justify-between gap-4 p-4">
                <div className="min-w-0">
                  <DialogTitle className="truncate font-display text-xl">
                    {current.title ?? (current.category ? CATEGORY_LABELS[current.category] : "Работа студии")}
                  </DialogTitle>
                  <DialogDescription className="line-clamp-2">
                    {current.description ?? (current.category ? CATEGORY_LABELS[current.category] : "")}
                  </DialogDescription>
                </div>
                {visible.length > 1 && (
                  <div className="flex shrink-0 gap-2">
                    <Button variant="outline" size="icon-lg" onClick={() => step(-1)} aria-label="Предыдущее фото">
                      <ChevronLeft />
                    </Button>
                    <Button variant="outline" size="icon-lg" onClick={() => step(1)} aria-label="Следующее фото">
                      <ChevronRight />
                    </Button>
                  </div>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
