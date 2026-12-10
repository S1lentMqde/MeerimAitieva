"use client";

import { ChevronRight, Clock } from "lucide-react";
import { MediaImage } from "@/components/common/media-image";
import { EmptyState } from "@/components/common/empty-state";
import { StepHeader } from "@/components/booking/step-header";
import { formatDuration } from "@/lib/datetime";
import { formatKgs } from "@/lib/money";
import type { ServiceMasterOption, ServiceRow } from "@/types/database";

export function StepMaster({
  service,
  masters,
  onSelect,
}: {
  service: ServiceRow;
  masters: ServiceMasterOption[];
  onSelect: (slug: string) => void;
}) {
  return (
    <>
      <StepHeader index={2} title="Выберите мастера" description={`Мастера, выполняющие процедуру «${service.name}».`} />
      {masters.length === 0 ? (
        <EmptyState title="Нет доступных мастеров" description="Для этой услуги сейчас нет открытого расписания." />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {masters.map((m) => (
            <li key={m.master_id}>
              <button
                type="button"
                onClick={() => onSelect(m.slug)}
                className="group flex w-full items-center gap-3 rounded-xl border border-border bg-card p-3 text-left transition-colors hover:border-gold/50 sm:gap-4 sm:p-4"
              >
                <span className="relative size-16 shrink-0 overflow-hidden rounded-lg border border-border sm:size-20">
                  <MediaImage path={m.photo_path} alt={m.full_name} sizes="80px" />
                </span>
                <span className="min-w-0 flex-1 space-y-1">
                  <span className="block font-display text-base leading-snug sm:text-lg">{m.full_name}</span>
                  {m.job_title && <span className="block text-sm text-muted-foreground">{m.job_title}</span>}
                  <span className="flex flex-wrap gap-x-4 text-sm">
                    {m.price_kgs !== null && <span className="text-champagne">{formatKgs(m.price_kgs)}</span>}
                    <span className="flex items-center gap-1 text-muted-foreground">
                      <Clock className="size-3.5" /> {formatDuration(m.duration_min)}
                    </span>
                  </span>
                </span>
                <ChevronRight className="size-5 shrink-0 text-muted-foreground group-hover:text-gold" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
