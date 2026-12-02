"use client";

import { useEffect, useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { getRescheduleSlotsAction, rescheduleBookingAction } from "@/features/admin/booking-actions";
import { formatTime } from "@/lib/datetime";
import { cn } from "@/lib/utils";
import type { Slot } from "@/types/database";

/** Перенос: выбор мастера и даты → только реально свободные слоты (расчёт в базе) */
export function RescheduleForm({
  bookingId,
  currentMasterId,
  defaultDate,
  masters,
}: {
  bookingId: string;
  currentMasterId: string;
  defaultDate: string;
  masters: { id: string; name: string }[];
}) {
  const [masterId, setMasterId] = useState(currentMasterId);
  const [date, setDate] = useState(defaultDate);
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(date);
  const key = `${masterId}|${date}`;
  const [result, setResult] = useState<{ key: string; slots: Slot[] } | null>(null);
  const [selection, setSelection] = useState<{ key: string; iso: string } | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (!validDate) return;
    let cancelled = false;
    getRescheduleSlotsAction({ bookingId, masterId, date }).then((res) => {
      if (cancelled) return;
      if (!res.ok) toast.error(res.error);
      setResult({ key, slots: res.ok ? res.data : [] });
    });
    return () => {
      cancelled = true;
    };
  }, [bookingId, masterId, date, key, validDate]);

  // Выбор и слоты действительны только для текущих мастера и даты
  const slots = !validDate ? [] : result?.key === key ? result.slots : null;
  const selected = selection?.key === key ? selection.iso : null;
  const setSelected = (iso: string) => setSelection({ key, iso });

  const submit = () =>
    selected &&
    startTransition(async () => {
      const res = await rescheduleBookingAction({ bookingId, startsAt: selected, masterId });
      if (res.ok) toast.success(res.message ?? "Перенесено");
      else toast.error(res.error);
    });

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="rs-master">Мастер</Label>
          <NativeSelect id="rs-master" value={masterId} onChange={(e) => setMasterId(e.target.value)}>
            {masters.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </NativeSelect>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="rs-date">Дата</Label>
          <Input id="rs-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} className="h-9" />
        </div>
      </div>
      {slots === null ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" /> Загрузка свободного времени…</p>
      ) : slots.length === 0 ? (
        <p className="text-sm text-muted-foreground">Нет свободного времени (выходной, график или всё занято). Мастер должен выполнять эту услугу.</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {slots.map((s) => {
            const iso = new Date(s.starts_at).toISOString();
            return (
              <button
                key={iso}
                type="button"
                onClick={() => setSelected(iso)}
                className={cn(
                  "rounded-md border px-3 py-1.5 text-sm tabular-nums",
                  selected === iso ? "border-gold bg-gold text-primary-foreground" : "border-border hover:border-gold/60",
                )}
              >
                {formatTime(s.starts_at)}
              </button>
            );
          })}
        </div>
      )}
      <Button variant="gold" size="lg" onClick={submit} disabled={!selected || pending}>
        {pending && <Loader2 className="size-4 animate-spin" />}Перенести
      </Button>
    </div>
  );
}
