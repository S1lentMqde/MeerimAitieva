"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { AlertTriangle, Loader2, MessageCircle, Phone, Timer } from "lucide-react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { reportPayment } from "@/features/booking/actions";
import { formatDateLong, formatTime } from "@/lib/datetime";
import { formatKgs } from "@/lib/money";
import { formatKgPhone, normalizeKgPhone, telLink, whatsappLink } from "@/lib/phone";
import { cn } from "@/lib/utils";
import type { PublicBooking } from "@/types/database";

function useCountdown(expiresAt: string | null, serverNow: string) {
  const [left, setLeft] = useState<number | null>(null);

  useEffect(() => {
    if (!expiresAt) return;
    // Поправка на расхождение часов устройства и сервера (вычисляется при монтировании)
    const offset = new Date(serverNow).getTime() - Date.now();
    const target = new Date(expiresAt).getTime();
    const tick = () => setLeft(Math.max(0, target - (Date.now() + offset)));
    const id = window.setInterval(tick, 1000);
    const first = window.setTimeout(tick, 0);
    return () => {
      window.clearInterval(id);
      window.clearTimeout(first);
    };
  }, [expiresAt, serverNow]);

  return left;
}

function formatLeft(ms: number) {
  const total = Math.ceil(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function PaymentView({
  token,
  booking,
  qrUrl,
  contacts,
}: {
  token: string;
  booking: PublicBooking;
  qrUrl: string | null;
  contacts: { phone: string | null; whatsapp: string | null };
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const left = useCountdown(booking.hold_expires_at, booking.server_now);
  const expired = left === 0;
  const amount = booking.amount_kgs ?? booking.price_kgs;

  const phone = contacts.phone ? normalizeKgPhone(contacts.phone) : null;
  const wa = whatsappLink(contacts.whatsapp, `Здравствуйте! Вопрос по оплате записи: ${booking.service_name}, ${formatDateLong(booking.starts_at)} ${formatTime(booking.starts_at)}.`);

  const onPaid = () =>
    startTransition(async () => {
      const res = await reportPayment(token);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      router.replace(`/booking/${token}`);
    });

  return (
    <section className="container-page py-10 sm:py-16">
      <div className="mx-auto grid max-w-5xl gap-10 lg:grid-cols-[1fr_1.1fr] lg:items-start">
        <div className="order-2 space-y-6 lg:order-1">
          <div className="space-y-2">
            <p className="eyebrow">Оплата записи</p>
            <h1 className="font-display text-2xl leading-tight sm:text-4xl">{booking.service_name}</h1>
          </div>

          <dl className="divide-y divide-border rounded-xl border border-border bg-card text-sm">
            {(
              [
                ["Мастер", booking.master_name],
                ["Дата", formatDateLong(booking.starts_at)],
                ["Время", `${formatTime(booking.starts_at)} – ${formatTime(booking.ends_at)}`],
                ["Клиент", booking.client_name],
              ] as const
            ).map(([k, v]) => (
              <div key={k} className="grid grid-cols-[88px_1fr] gap-3 px-4 py-3.5 sm:grid-cols-[110px_1fr] sm:gap-4 sm:px-5">
                <dt className="text-muted-foreground">{k}</dt>
                <dd className="min-w-0 break-words">{v}</dd>
              </div>
            ))}
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-4 sm:px-5">
              <dt className="text-muted-foreground">Сумма к оплате</dt>
              <dd className="font-display text-2xl whitespace-nowrap text-champagne sm:text-3xl">{formatKgs(amount)}</dd>
            </div>
          </dl>

          <div className="space-y-3 rounded-xl border border-border p-5 text-sm text-muted-foreground">
            <h2 className="text-xs tracking-[0.18em] text-gold uppercase">Как оплатить</h2>
            {booking.instructions ? (
              <p className="whitespace-pre-line">{booking.instructions}</p>
            ) : (
              <ol className="list-decimal space-y-1.5 pl-5">
                <li>Откройте приложение MBANK и выберите оплату по QR.</li>
                <li>Отсканируйте QR-код на этой странице.</li>
                <li>
                  Введите сумму <span className="text-foreground">{formatKgs(amount)}</span> и подтвердите перевод.
                </li>
                <li>Вернитесь сюда и нажмите «Я оплатил».</li>
              </ol>
            )}
            {booking.recipient_name && (
              <p>
                Получатель: <span className="text-foreground">{booking.recipient_name}</span>
              </p>
            )}
          </div>

          {(phone || wa) && (
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              {wa && (
                <a href={wa} target="_blank" rel="noopener noreferrer" className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-11 px-4")}>
                  <MessageCircle /> Написать администратору
                </a>
              )}
              {phone && (
                <a href={telLink(phone) ?? undefined} className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-11 px-4")}>
                  <Phone /> {formatKgPhone(phone)}
                </a>
              )}
            </div>
          )}
        </div>

        <div className="order-1 lg:order-2 lg:sticky lg:top-28">
          <div className="rounded-2xl border border-gold/25 bg-[radial-gradient(circle_at_top,#1b1812,#0e0e0e_70%)] p-4 sm:p-8">
            <div
              className={cn(
                "mb-6 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 rounded-full border px-4 py-2 text-center text-sm",
                expired ? "border-destructive/40 text-destructive" : "border-gold/30 text-champagne",
              )}
              aria-live="polite"
            >
              <Timer className="size-4" />
              {left === null ? "…" : expired ? "Время брони истекло" : <>Время закреплено ещё <span className="tabular-nums">{formatLeft(left)}</span></>}
            </div>

            {qrUrl ? (
              <div className="relative mx-auto aspect-square w-full max-w-[340px] overflow-hidden rounded-xl bg-white p-3">
                <div className="relative size-full">
                  <Image src={qrUrl} alt="QR-код MBANK для оплаты" fill sizes="340px" className="object-contain" priority unoptimized />
                </div>
              </div>
            ) : (
              <div className="mx-auto flex aspect-square w-full max-w-[340px] flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-warning/40 p-6 text-center text-sm text-warning">
                <AlertTriangle className="size-6" />
                Оплата по QR временно недоступна. Пожалуйста, свяжитесь с администратором — ваша бронь сохранена.
              </div>
            )}

            <p className="mt-6 text-center font-display text-3xl text-champagne sm:text-4xl">{formatKgs(amount)}</p>
            <p className="mt-1 text-center text-xs text-muted-foreground">100% стоимости процедуры</p>

            {expired ? (
              <div className="mt-6 space-y-3 text-center">
                <p className="text-sm text-muted-foreground">
                  Бронь освобождена. Если вы уже оплатили, нажмите кнопку ниже — администратор проверит платёж.
                </p>
                <Button variant="gold-outline" size="xl" className="w-full" onClick={onPaid} disabled={pending}>
                  {pending && <Loader2 className="size-4 animate-spin" />}Я уже оплатил
                </Button>
                <Link href="/booking" className={cn(buttonVariants({ variant: "gold", size: "xl" }), "w-full")}>
                  Записаться заново
                </Link>
              </div>
            ) : (
              <>
                <Button variant="gold" size="xl" className="mt-6 w-full" onClick={onPaid} disabled={pending || !qrUrl}>
                  {pending && <Loader2 className="size-4 animate-spin" />}Я оплатил
                </Button>
                <p className="mt-3 text-center text-xs leading-relaxed text-muted-foreground">
                  Нажмите после перевода. Администратор проверит поступление в MBANK и подтвердит запись.
                </p>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
