import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CheckCircle2, Clock3, Hourglass, Loader2, XCircle } from "lucide-react";
import { LatePaymentButton } from "@/components/payment/late-payment-button";
import { buttonVariants } from "@/components/ui/button";
import { getBookingByToken } from "@/features/booking/queries";
import { getSiteSettings } from "@/features/content/queries";
import { formatDateLong, formatTime } from "@/lib/datetime";
import { formatKgs } from "@/lib/money";
import { whatsappLink } from "@/lib/phone";
import { cn } from "@/lib/utils";
import type { PublicBooking } from "@/types/database";

export const metadata: Metadata = {
  title: "Ваша запись",
  robots: { index: false, follow: false },
};

export default function BookingStatusPage({ params }: PageProps<"/booking/[token]">) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[60vh] items-center justify-center" aria-busy="true">
          <Loader2 className="size-8 animate-spin text-gold" />
        </div>
      }
    >
      <BookingStatus params={params} />
    </Suspense>
  );
}

type View = {
  icon: typeof CheckCircle2;
  tone: "success" | "pending" | "danger";
  title: string;
  text: string;
};

function viewFor(b: PublicBooking): View {
  switch (b.status) {
    case "held":
      return { icon: Clock3, tone: "pending", title: "Бронь ожидает оплаты", text: "Время закреплено за вами на ограниченный срок. Завершите оплату, чтобы сохранить запись." };
    case "awaiting_verification":
      return { icon: Hourglass, tone: "pending", title: "Запись оформлена", text: "Спасибо! Мы получили ваше сообщение об оплате. Администратор проверит поступление в MBANK и подтвердит запись." };
    case "confirmed":
      return { icon: CheckCircle2, tone: "success", title: "Запись подтверждена", text: "Оплата получена. Ждём вас в студии в назначенное время." };
    case "completed":
      return { icon: CheckCircle2, tone: "success", title: "Визит состоялся", text: "Спасибо, что выбрали нашу студию!" };
    case "expired":
      return b.payment_status === "awaiting_verification"
        ? { icon: Hourglass, tone: "pending", title: "Оплата на проверке", text: "Вы сообщили об оплате после окончания брони. Администратор проверит платёж и свяжется с вами, чтобы подтвердить время." }
        : { icon: XCircle, tone: "danger", title: "Время брони истекло", text: "Оплата не была завершена вовремя, и время освобождено. Вы можете записаться снова." };
    case "cancelled":
      return { icon: XCircle, tone: "danger", title: "Запись отменена", text: b.cancel_reason ? `Причина: ${b.cancel_reason}` : "Если это ошибка, свяжитесь с администратором." };
    case "no_show":
      return { icon: XCircle, tone: "danger", title: "Визит не состоялся", text: "Свяжитесь с администратором, чтобы записаться снова." };
  }
}

async function BookingStatus({ params }: Pick<PageProps<"/booking/[token]">, "params">) {
  const { token } = await params;
  const [booking, settings] = await Promise.all([getBookingByToken(token), getSiteSettings()]);
  if (!booking) notFound();

  const view = viewFor(booking);
  const wa = whatsappLink(settings.whatsapp, `Здравствуйте! Вопрос по записи: ${booking.service_name}, ${formatDateLong(booking.starts_at)} ${formatTime(booking.starts_at)}.`);
  const canReportLate = booking.status === "expired" && booking.payment_status === "pending";

  return (
    <section className="container-page py-14 sm:py-20">
      <div className="mx-auto max-w-xl text-center">
        <span
          className={cn(
            "mx-auto flex size-16 items-center justify-center rounded-full border",
            view.tone === "success" && "border-success/40 text-success",
            view.tone === "pending" && "border-gold/40 text-gold",
            view.tone === "danger" && "border-destructive/40 text-destructive",
          )}
        >
          <view.icon className="size-7" />
        </span>
        <h1 className="mt-6 font-display text-[1.85rem] leading-tight sm:text-4xl lg:text-5xl">{view.title}</h1>
        <p className="mt-4 text-muted-foreground">{view.text}</p>
      </div>

      <dl className="mx-auto mt-10 max-w-xl divide-y divide-border rounded-xl border border-border bg-card text-sm">
        {(
          [
            ["Услуга", booking.service_name],
            ["Мастер", booking.master_name],
            ["Дата", formatDateLong(booking.starts_at)],
            ["Время", `${formatTime(booking.starts_at)} – ${formatTime(booking.ends_at)}`],
            ["Стоимость", formatKgs(booking.price_kgs)],
            ["Телефон", booking.client_phone_masked],
          ] as const
        ).map(([k, v]) => (
          <div key={k} className="grid grid-cols-[110px_1fr] gap-4 px-5 py-3.5">
            <dt className="text-muted-foreground">{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>

      <div className="mx-auto mt-8 flex max-w-xl flex-col gap-3 sm:flex-row sm:justify-center">
        {booking.status === "held" && (
          <Link href={`/payment/${token}`} className={cn(buttonVariants({ variant: "gold", size: "xl" }))}>
            Перейти к оплате
          </Link>
        )}
        {canReportLate && <LatePaymentButton token={token} />}
        {(booking.status === "expired" || booking.status === "cancelled" || booking.status === "no_show") && (
          <Link href="/booking" className={cn(buttonVariants({ variant: "gold", size: "xl" }))}>
            Записаться снова
          </Link>
        )}
        {wa && (
          <a href={wa} target="_blank" rel="noopener noreferrer" className={cn(buttonVariants({ variant: "gold-outline", size: "xl" }))}>
            Связаться с администратором
          </a>
        )}
      </div>
      <p className="mx-auto mt-8 max-w-xl text-center text-xs text-muted-foreground">
        Сохраните ссылку на эту страницу — по ней всегда можно проверить статус записи.
      </p>
    </section>
  );
}
