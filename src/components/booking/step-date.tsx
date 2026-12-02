"use client";

import { useEffect, useMemo, useState } from "react";
import { endOfMonth, startOfMonth } from "date-fns";
import { ru } from "react-day-picker/locale";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Calendar } from "@/components/ui/calendar";
import { StepHeader } from "@/components/booking/step-header";
import { fetchAvailableDates } from "@/features/booking/actions";
import { dateKeyToLocalDate, localDateToKey, todayKey } from "@/lib/datetime";

export function StepDate({
  serviceId,
  masterId,
  selected,
  onSelect,
}: {
  serviceId: string;
  masterId: string;
  selected: string | null;
  onSelect: (dateKey: string) => void;
}) {
  const today = useMemo(() => dateKeyToLocalDate(todayKey()), []);
  const [month, setMonth] = useState<Date>(() => (selected ? dateKeyToLocalDate(selected) : today));
  const from = localDateToKey(startOfMonth(month) < today ? today : startOfMonth(month));
  const to = localDateToKey(endOfMonth(month));
  const key = `${masterId}|${serviceId}|${from}|${to}`;
  const [result, setResult] = useState<{ key: string; dates: Set<string> | null; error: string | null } | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchAvailableDates({ masterId, serviceId, from, to }).then((res) => {
      if (cancelled) return;
      if (res.ok) setResult({ key, dates: new Set(res.data), error: null });
      else {
        setResult({ key, dates: null, error: res.error });
        toast.error(res.error);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [key, masterId, serviceId, from, to]);

  const current = result?.key === key ? result : null;
  const available = current?.dates ?? null;
  const error = current?.error ?? null;

  return (
    <>
      <StepHeader index={3} title="Выберите дату" description="Доступны только дни, когда у мастера есть свободное время." />
      <div className="relative inline-block rounded-xl border border-border bg-card p-3 sm:p-5">
        <Calendar
          mode="single"
          locale={ru}
          weekStartsOn={1}
          month={month}
          onMonthChange={setMonth}
          startMonth={today}
          selected={selected ? dateKeyToLocalDate(selected) : undefined}
          onSelect={(d) => d && onSelect(localDateToKey(d))}
          disabled={(d) => !available || !available.has(localDateToKey(d))}
          showOutsideDays={false}
          className="bg-transparent [--cell-size:--spacing(10)] sm:[--cell-size:--spacing(11)]"
          classNames={{
            day_button:
              "data-[selected-single=true]:bg-gold data-[selected-single=true]:text-primary-foreground hover:text-gold",
          }}
        />
        {!available && !error && (
          <div className="absolute inset-0 flex items-center justify-center rounded-xl bg-card/70" aria-live="polite">
            <Loader2 className="size-6 animate-spin text-gold" />
            <span className="sr-only">Загрузка расписания</span>
          </div>
        )}
      </div>
      {available && available.size === 0 && (
        <p className="mt-4 text-sm text-muted-foreground">
          В этом месяце нет свободных дней. Переключите календарь на следующий месяц.
        </p>
      )}
      {error && <p className="mt-4 text-sm text-destructive">{error}</p>}
    </>
  );
}
