import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, MessageCircle } from "lucide-react";
import { ActionButton } from "@/components/admin/action-button";
import { BookingStatusBadge, PaymentStatusBadge } from "@/components/admin/badges";
import { AdminCard, AdminPageHeader } from "@/components/admin/page-header";
import { RescheduleForm } from "@/components/admin/reschedule-form";
import { buttonVariants } from "@/components/ui/button";
import {
  cancelBookingAction,
  confirmPaymentAction,
  refundPaymentAction,
  rejectPaymentAction,
  setOutcomeAction,
} from "@/features/admin/booking-actions";
import { getAdminMasters, getBookingDetails } from "@/features/admin/queries";
import { adminHref } from "@/lib/admin-path";
import { BOOKING_STATUS_LABELS } from "@/lib/constants";
import { formatDateLong, formatDateTime, formatDuration, formatTime, toDateKey } from "@/lib/datetime";
import { formatKgs } from "@/lib/money";
import { formatKgPhone, telLink, whatsappLink } from "@/lib/phone";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Запись" };

const ACTION_LABELS: Record<string, string> = {
  created: "Создана клиентом (временная бронь)",
  hold_expired: "Бронь истекла",
  payment_reported: "Клиент сообщил об оплате",
  payment_reported_late: "Клиент сообщил об оплате после истечения брони",
  payment_confirmed: "Оплата подтверждена",
  payment_rejected: "Оплата отклонена",
  payment_refunded: "Возврат оплаты",
  cancelled: "Отменена",
  rescheduled: "Перенесена",
  completed: "Визит состоялся",
  no_show: "Клиент не пришёл",
};

export default async function BookingDetailsPage({ params }: PageProps<"/cp-internal/bookings/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [details, masters] = await Promise.all([getBookingDetails(id), getAdminMasters()]);
  if (!details) notFound();
  const { booking: b, payment: p, history } = details;

  const canConfirm = p && (p.status === "pending" || p.status === "awaiting_verification") && ["held", "awaiting_verification", "expired"].includes(b.status);
  const canReject = p && (p.status === "pending" || p.status === "awaiting_verification");
  const canRefund = p?.status === "paid";
  const isActive = ["held", "awaiting_verification", "confirmed"].includes(b.status);
  const wa = whatsappLink(b.client_phone);

  return (
    <>
      <Link href={adminHref("/bookings")} className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ChevronLeft className="size-4" /> Все записи
      </Link>
      <AdminPageHeader
        title={`${b.client_name} · ${formatDateTime(b.starts_at)}`}
        actions={
          <>
            <BookingStatusBadge status={b.status} />
            <PaymentStatusBadge status={p?.status} />
          </>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[1.3fr_1fr]">
        <div className="space-y-6">
          <AdminCard title="Детали">
            <dl className="grid gap-x-6 gap-y-4 text-sm sm:grid-cols-2">
              {(
                [
                  ["Услуга", b.service_name],
                  ["Мастер", b.master_name],
                  ["Дата", formatDateLong(b.starts_at)],
                  ["Время", `${formatTime(b.starts_at)} – ${formatTime(b.ends_at)} (${formatDuration(b.duration_min)})`],
                  ["Стоимость", formatKgs(b.price_kgs)],
                  ["Источник", b.source === "online" ? "Онлайн-запись" : "Администратор"],
                  ["Создана", formatDateTime(b.created_at)],
                  ["Бронь до", b.status === "held" && b.hold_expires_at ? formatDateTime(b.hold_expires_at) : "—"],
                ] as const
              ).map(([k, v]) => (
                <div key={k}>
                  <dt className="text-xs text-muted-foreground">{k}</dt>
                  <dd className="mt-0.5">{v}</dd>
                </div>
              ))}
            </dl>
            {b.comment && <p className="mt-5 rounded-lg bg-muted/50 p-3 text-sm"><span className="text-muted-foreground">Комментарий клиента: </span>{b.comment}</p>}
            {b.cancel_reason && <p className="mt-3 text-sm text-destructive">Причина отмены: {b.cancel_reason}</p>}
          </AdminCard>

          <AdminCard title="Клиент">
            <p>{b.client_name}</p>
            <p className="text-sm text-muted-foreground">{formatKgPhone(b.client_phone)}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <a href={telLink(b.client_phone) ?? undefined} className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>Позвонить</a>
              {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className={cn(buttonVariants({ variant: "outline", size: "sm" }))}><MessageCircle className="size-3.5" /> WhatsApp</a>}
              <Link href={`${adminHref("/bookings")}?q=${encodeURIComponent(b.client_phone)}`} className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}>Все записи клиента</Link>
            </div>
          </AdminCard>

          <AdminCard title="История изменений">
            <ol className="space-y-3 border-l border-border pl-4 text-sm">
              {history.map((h) => (
                <li key={h.id}>
                  <p>{ACTION_LABELS[h.action] ?? h.action}{h.to_status && h.from_status !== h.to_status ? ` → ${BOOKING_STATUS_LABELS[h.to_status]}` : ""}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatDateTime(h.created_at)} · {h.actor_kind === "admin" ? "администратор" : h.actor_kind === "client" ? "клиент" : "система"}
                    {typeof h.details === "object" && h.details && !Array.isArray(h.details) && typeof h.details.reason === "string" ? ` · ${h.details.reason}` : ""}
                  </p>
                </li>
              ))}
            </ol>
          </AdminCard>
        </div>

        <div className="space-y-6">
          <AdminCard title="Оплата" description="Проверьте поступление в приложении MBANK перед подтверждением.">
            <dl className="mb-5 space-y-2 text-sm">
              <div className="flex justify-between"><dt className="text-muted-foreground">Сумма</dt><dd className="font-display text-2xl">{formatKgs(p?.amount_kgs ?? b.price_kgs)}</dd></div>
              <div className="flex justify-between"><dt className="text-muted-foreground">Клиент сообщил</dt><dd>{p?.reported_at ? formatDateTime(p.reported_at) : "—"}</dd></div>
              <div className="flex justify-between"><dt className="text-muted-foreground">Проверено</dt><dd>{p?.verified_at ? formatDateTime(p.verified_at) : "—"}</dd></div>
              {p?.rejection_reason && <div className="text-destructive">Причина: {p.rejection_reason}</div>}
            </dl>
            <div className="flex flex-wrap gap-2">
              {canConfirm && (
                <ActionButton
                  action={confirmPaymentAction.bind(null, b.id)}
                  variant="gold"
                  confirm={{
                    title: "Подтвердить оплату?",
                    description: `Подтверждайте только после того, как увидели поступление ${formatKgs(p?.amount_kgs ?? b.price_kgs)} в MBANK.`,
                    confirmLabel: "Деньги поступили",
                  }}
                >
                  Подтвердить оплату
                </ActionButton>
              )}
              {canReject && (
                <ActionButton
                  action={rejectPaymentAction.bind(null, b.id)}
                  variant="destructive"
                  confirm={{ title: "Отклонить оплату?", description: "Запись будет отменена, время освободится.", confirmLabel: "Отклонить" }}
                  withReason={{ label: "Причина (видна клиенту)", placeholder: "Поступление не найдено" }}
                >
                  Отклонить
                </ActionButton>
              )}
              {canRefund && (
                <ActionButton
                  action={refundPaymentAction.bind(null, b.id)}
                  variant="destructive"
                  confirm={{ title: "Отметить возврат?", description: "Сам возврат выполните в MBANK. Подтверждённая запись будет отменена.", confirmLabel: "Возврат выполнен" }}
                  withReason={{ label: "Комментарий" }}
                >
                  Отметить возврат
                </ActionButton>
              )}
              {!canConfirm && !canReject && !canRefund && <p className="text-sm text-muted-foreground">Нет доступных действий с оплатой.</p>}
            </div>
          </AdminCard>

          {isActive && (
            <AdminCard title="Перенос">
              <RescheduleForm
                bookingId={b.id}
                currentMasterId={b.master_id}
                defaultDate={toDateKey(b.starts_at)}
                masters={masters.filter((m) => m.is_active).map((m) => ({ id: m.id, name: m.full_name }))}
              />
            </AdminCard>
          )}

          <AdminCard title="Статус записи">
            <div className="flex flex-wrap gap-2">
              {b.status === "confirmed" && (
                <>
                  <ActionButton action={setOutcomeAction.bind(null, b.id, "completed")}>Визит состоялся</ActionButton>
                  <ActionButton action={setOutcomeAction.bind(null, b.id, "no_show")} confirm={{ title: "Клиент не пришёл?" }}>Не пришёл</ActionButton>
                </>
              )}
              {isActive ? (
                <ActionButton
                  action={cancelBookingAction.bind(null, b.id)}
                  variant="destructive"
                  confirm={{ title: "Отменить запись?", description: "Время освободится. Если оплата получена — оформите возврат отдельно.", confirmLabel: "Отменить запись" }}
                  withReason={{ label: "Причина отмены" }}
                >
                  Отменить запись
                </ActionButton>
              ) : (
                b.status !== "confirmed" && <p className="text-sm text-muted-foreground">Запись в финальном статусе.</p>
              )}
            </div>
          </AdminCard>
        </div>
      </div>
    </>
  );
}
