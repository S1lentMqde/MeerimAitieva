"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { StepHeader } from "@/components/booking/step-header";
import { fetchAvailableSlots } from "@/features/booking/actions";
import { formatDateKeyLong, formatTime } from "@/lib/datetime";
import type { Slot } from "@/types/database";

export function StepTime({
  serviceId,
  masterId,
  date,
  onSelect,
  onChangeDate,
}: {
  serviceId: string;
  masterId: string;
  date: string;
  onSelect: (startsAtIso: string) => void;
  onChangeDate: () => void;
}) {
  // Результат привязан к ключу запроса: пока ключ не совпадает — идёт загрузка
  const key = `${masterId}|${serviceId}|${date}`;
  const [result, setResult] = useState<{ key: string; slots: Slot[] | null; error: string | null } | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchAvailableSlots({ masterId, serviceId, date }).then((res) => {
      if (cancelled) return;
      if (res.ok) setResult({ key, slots: res.data, error: null });
      else {
        setResult({ key, slots: null, error: res.error });
        toast.error(res.error);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [key, masterId, serviceId, date]);

  const current = result?.key === key ? result : null;
  const slots = current?.slots ?? null;
  const error = current?.error ?? null;

  return (
    <>
      <StepHeader
        index={4}
        title="Выберите время"
        description={`${formatDateKeyLong(date)}. Показано только свободное время с учётом длительности процедуры.`}
      />
      {slots === null && !error && (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6" aria-busy="true">
          {Array.from({ length: 12 }, (_, i) => (
            <Skeleton key={i} className="h-12 rounded-lg" />
          ))}
        </div>
      )}
      {slots && slots.length > 0 && (
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
          {slots.map((s) => (
            <li key={s.starts_at}>
              <button
                type="button"
                onClick={() => onSelect(new Date(s.starts_at).toISOString())}
                className="h-12 w-full rounded-lg border border-border bg-card text-sm tabular-nums transition-colors hover:border-gold hover:bg-gold/10 hover:text-champagne"
              >
                {formatTime(s.starts_at)}
              </button>
            </li>
          ))}
        </ul>
      )}
      {((slots && slots.length === 0) || error) && (
        <div className="space-y-4 rounded-xl border border-dashed border-border p-8 text-center">
          <p className="text-muted-foreground">{error ?? "На эту дату свободного времени уже нет."}</p>
          <Button variant="gold-outline" size="lg-pill" onClick={onChangeDate}>
            Выбрать другую дату
          </Button>
        </div>
      )}
    </>
  );
}
