"use client";

import { useEffect, useMemo, useState } from "react";
import { Check } from "lucide-react";
import type { BookingCatalog } from "@/features/booking/catalog";
import type { ContactFormValues } from "@/features/booking/schemas";
import { cn } from "@/lib/utils";
import { useBookingParams } from "@/components/booking/use-booking-params";
import { StepService } from "@/components/booking/step-service";
import { StepMaster } from "@/components/booking/step-master";
import { StepDate } from "@/components/booking/step-date";
import { StepTime } from "@/components/booking/step-time";
import { StepDetails } from "@/components/booking/step-details";
import { StepConfirm } from "@/components/booking/step-confirm";

const STEPS = ["Услуга", "Мастер", "Дата", "Время", "Контакты", "Подтверждение"] as const;

export function BookingWizard({ catalog }: { catalog: BookingCatalog }) {
  const { get, update } = useBookingParams();
  const [details, setDetails] = useState<ContactFormValues | null>(null);

  const serviceSlug = get("service");
  const masterSlug = get("master");
  const date = get("date");
  const time = get("time");
  const stepParam = get("step");

  // Услуги, доступные для онлайн-записи: есть цена и хотя бы один мастер
  const bookableServices = useMemo(
    () =>
      catalog.services.filter((s) => (catalog.mastersByService[s.id] ?? []).some((m) => m.bookable)),
    [catalog],
  );

  // Если клиент пришёл со страницы мастера, показываем только его услуги
  const preselectedMasterServices = useMemo(() => {
    if (!masterSlug) return null;
    return bookableServices.filter((s) =>
      (catalog.mastersByService[s.id] ?? []).some((m) => m.slug === masterSlug && m.bookable),
    );
  }, [bookableServices, catalog.mastersByService, masterSlug]);

  const service = catalog.services.find((s) => s.slug === serviceSlug) ?? null;
  const serviceIsBookable = service ? bookableServices.some((s) => s.id === service.id) : false;
  const mastersForService = service ? (catalog.mastersByService[service.id] ?? []).filter((m) => m.bookable) : [];
  const master = mastersForService.find((m) => m.slug === masterSlug) ?? null;

  // Мастер не выполняет выбранную услугу — сбрасываем выбор мастера
  useEffect(() => {
    if (service && masterSlug && !master) update({ master: null }, "replace");
  }, [service, masterSlug, master, update]);

  let step = 0;
  if (service && serviceIsBookable) step = 1;
  if (step === 1 && master) step = 2;
  if (step === 2 && date) step = 3;
  if (step === 3 && time) step = stepParam === "confirm" && details ? 5 : 4;

  const goTo = (target: number) => {
    if (target >= step) return;
    if (target === 0) update({ service: null, date: null, time: null, step: null });
    if (target === 1) update({ master: null, date: null, time: null, step: null });
    if (target === 2) update({ date: null, time: null, step: null });
    if (target === 3) update({ time: null, step: null });
    if (target === 4) update({ step: null });
  };

  return (
    <div className="grid gap-10 lg:grid-cols-[240px_1fr] lg:gap-16">
      <nav aria-label="Шаги записи" className="lg:sticky lg:top-28 lg:self-start">
        <ol className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-2 lg:mx-0 lg:flex-col lg:gap-1 lg:px-0">
          {STEPS.map((label, i) => {
            const done = i < step;
            const current = i === step;
            return (
              <li key={label} className="shrink-0">
                <button
                  type="button"
                  onClick={() => goTo(i)}
                  disabled={!done}
                  aria-current={current ? "step" : undefined}
                  className={cn(
                    "flex items-center gap-3 rounded-full border px-3 py-2 text-sm transition-colors lg:w-full lg:rounded-lg lg:border-transparent",
                    current && "border-gold/60 text-foreground lg:border-gold/40 lg:bg-gold/5",
                    done && "border-border text-champagne hover:text-gold",
                    !done && !current && "border-border text-muted-foreground/60",
                  )}
                >
                  <span
                    className={cn(
                      "flex size-6 shrink-0 items-center justify-center rounded-full border text-xs",
                      done ? "border-gold bg-gold text-primary-foreground" : current ? "border-gold text-gold" : "border-border",
                    )}
                  >
                    {done ? <Check className="size-3.5" /> : i + 1}
                  </span>
                  {label}
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      <div className="min-w-0">
        {step === 0 && (
          <StepService
            services={preselectedMasterServices ?? catalog.services}
            catalog={catalog}
            bookableIds={new Set(bookableServices.map((s) => s.id))}
            onSelect={(slug) => update({ service: slug, date: null, time: null, step: null })}
          />
        )}
        {step === 1 && service && (
          <StepMaster
            service={service}
            masters={mastersForService}
            onSelect={(slug) => update({ master: slug, date: null, time: null, step: null })}
          />
        )}
        {step === 2 && service && master && (
          <StepDate
            serviceId={service.id}
            masterId={master.master_id}
            selected={date}
            onSelect={(key) => update({ date: key, time: null, step: null })}
          />
        )}
        {step === 3 && service && master && date && (
          <StepTime
            serviceId={service.id}
            masterId={master.master_id}
            date={date}
            onSelect={(iso) => update({ time: iso, step: null })}
            onChangeDate={() => update({ date: null, time: null })}
          />
        )}
        {step === 4 && (
          <StepDetails
            defaultValues={details}
            onSubmit={(values) => {
              setDetails(values);
              update({ step: "confirm" });
            }}
          />
        )}
        {step === 5 && service && master && date && time && details && (
          <StepConfirm
            service={service}
            master={master}
            startsAt={time}
            details={details}
            onEditDetails={() => update({ step: null })}
            onSlotTaken={() => update({ time: null, step: null })}
          />
        )}
      </div>
    </div>
  );
}
