"use client";

import { ChevronRight, Clock } from "lucide-react";
import { EmptyState } from "@/components/common/empty-state";
import { StepHeader } from "@/components/booking/step-header";
import type { BookingCatalog } from "@/features/booking/catalog";
import { CATEGORY_LABELS } from "@/lib/constants";
import { formatDuration } from "@/lib/datetime";
import { formatKgs } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { ServiceRow } from "@/types/database";

function priceRange(prices: number[]): string | null {
  if (prices.length === 0) return null;
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  return min === max ? formatKgs(min) : `от ${formatKgs(min)}`;
}

export function StepService({
  services,
  catalog,
  bookableIds,
  onSelect,
}: {
  services: ServiceRow[];
  catalog: BookingCatalog;
  bookableIds: Set<string>;
  onSelect: (slug: string) => void;
}) {
  if (services.length === 0) {
    return (
      <>
        <StepHeader index={1} title="Выберите процедуру" />
        <EmptyState
          title="Онлайн-запись пока недоступна"
          description="Студия ещё настраивает услуги и расписание мастеров. Свяжитесь с администратором на странице контактов."
        />
      </>
    );
  }

  return (
    <>
      <StepHeader index={1} title="Выберите процедуру" />
      <ul className="grid gap-3 sm:grid-cols-2">
        {services.map((s) => {
          const bookable = bookableIds.has(s.id);
          const prices = (catalog.mastersByService[s.id] ?? [])
            .filter((m) => m.bookable && m.price_kgs !== null)
            .map((m) => m.price_kgs as number);
          return (
            <li key={s.id}>
              <button
                type="button"
                disabled={!bookable}
                onClick={() => onSelect(s.slug)}
                className={cn(
                  "group flex w-full items-center gap-3 rounded-xl border border-border bg-card p-4 text-left transition-colors sm:gap-4 sm:p-5",
                  bookable ? "hover:border-gold/50 hover:bg-gold/[0.03]" : "cursor-not-allowed opacity-50",
                )}
              >
                <span className="min-w-0 flex-1 space-y-1.5">
                  <span className="block text-[0.62rem] tracking-[0.2em] text-gold uppercase">
                    {CATEGORY_LABELS[s.category]}
                  </span>
                  <span className="block font-display text-base leading-snug sm:text-lg">{s.name}</span>
                  <span className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
                    {bookable ? (
                      <>
                        <span className="text-champagne">{priceRange(prices)}</span>
                        <span className="flex items-center gap-1">
                          <Clock className="size-3.5" /> {formatDuration(s.duration_min)}
                        </span>
                      </>
                    ) : (
                      <span>Запись временно недоступна</span>
                    )}
                  </span>
                </span>
                {bookable && <ChevronRight className="size-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-gold" />}
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}
