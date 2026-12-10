"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { StepHeader } from "@/components/booking/step-header";
import { createBookingHold } from "@/features/booking/actions";
import type { ContactFormValues } from "@/features/booking/schemas";
import { formatDateLong, formatDuration, formatTime } from "@/lib/datetime";
import { formatKgs } from "@/lib/money";
import { formatKgPhone } from "@/lib/phone";
import type { ServiceMasterOption, ServiceRow } from "@/types/database";

export function StepConfirm({
  service,
  master,
  startsAt,
  details,
  onEditDetails,
  onSlotTaken,
}: {
  service: ServiceRow;
  master: ServiceMasterOption;
  startsAt: string;
  details: ContactFormValues;
  onEditDetails: () => void;
  onSlotTaken: () => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [website, setWebsite] = useState("");

  const endsAt = new Date(new Date(startsAt).getTime() + master.duration_min * 60_000).toISOString();

  const submit = () =>
    startTransition(async () => {
      const res = await createBookingHold({
        masterId: master.master_id,
        serviceId: service.id,
        startsAt,
        name: details.name,
        phone: details.phone,
        comment: details.comment,
        consent: details.consent,
        website,
      });
      if (res.ok) {
        router.push(`/payment/${res.data.token}`);
        return;
      }
      toast.error(res.error);
      if (res.code === "SLOT_UNAVAILABLE") onSlotTaken();
    });

  const rows: [string, string][] = [
    ["Услуга", service.name],
    ["Мастер", master.full_name],
    ["Дата", formatDateLong(startsAt)],
    ["Время", `${formatTime(startsAt)} – ${formatTime(endsAt)}`],
    ["Длительность", formatDuration(master.duration_min)],
    ["Имя", details.name],
    ["Телефон", formatKgPhone(details.phone)],
  ];
  if (details.comment) rows.push(["Комментарий", details.comment]);

  return (
    <>
      <StepHeader index={6} title="Проверьте запись" description="После подтверждения время будет закреплено за вами на период оплаты." />
      <div className="max-w-xl overflow-hidden rounded-xl border border-border bg-card">
        <dl className="divide-y divide-border">
          {rows.map(([k, v]) => (
            <div key={k} className="grid gap-1 px-4 py-3.5 text-sm sm:grid-cols-[150px_1fr] sm:gap-4 sm:px-6 sm:py-4">
              <dt className="text-xs text-muted-foreground sm:text-sm">{k}</dt>
              <dd className="min-w-0 break-words text-foreground">{v}</dd>
            </div>
          ))}
        </dl>
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-gold/30 bg-gold/5 px-4 py-4 sm:px-6 sm:py-5">
          <span className="text-sm tracking-[0.14em] text-muted-foreground uppercase">К оплате</span>
          <span className="font-display text-2xl whitespace-nowrap text-champagne sm:text-3xl">
            {master.price_kgs !== null ? formatKgs(master.price_kgs) : "—"}
          </span>
        </div>
      </div>
      <p className="mt-4 max-w-xl text-sm text-muted-foreground">
        Оплачивается 100% стоимости процедуры через QR-код MBANK. Запись подтверждается после проверки поступления
        оплаты администратором.
      </p>

      {/* Ловушка для ботов: скрыта от людей и экранных дикторов */}
      <input
        type="text"
        name="website"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        value={website}
        onChange={(e) => setWebsite(e.target.value)}
        className="absolute -left-[9999px] size-px opacity-0"
      />

      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <Button variant="gold" size="xl" onClick={submit} disabled={pending}>
          {pending && <Loader2 className="size-4 animate-spin" />}
          Перейти к оплате
        </Button>
        <Button variant="ghost" size="xl" onClick={onEditDetails} disabled={pending}>
          Изменить данные
        </Button>
      </div>
    </>
  );
}
