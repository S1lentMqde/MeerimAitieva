import type { Metadata } from "next";
import { ActionButton } from "@/components/admin/action-button";
import { Pill } from "@/components/admin/badges";
import { AdminCard, AdminPageHeader } from "@/components/admin/page-header";
import { dispatchNowAction, retryNotificationAction, sendTestNotificationAction } from "@/features/admin/notification-actions";
import { getAuditLog, getNotifications } from "@/features/admin/queries";
import { formatDateTime } from "@/lib/datetime";
import { getTelegramConfig } from "@/lib/server-env";

export const metadata: Metadata = { title: "Уведомления" };

const EVENT_LABELS: Record<string, string> = {
  booking_created: "Новая запись",
  payment_reported: "Клиент сообщил об оплате",
  payment_confirmed: "Оплата подтверждена",
  payment_rejected: "Оплата отклонена",
  payment_refunded: "Возврат",
  payment_verification_reminder: "Напоминание о проверке оплаты",
  booking_cancelled: "Запись отменена",
  booking_rescheduled: "Запись перенесена",
  client_created: "Новый клиент",
  course_application: "Заявка на обучение",
  test: "Тест",
};

export default async function NotificationsPage() {
  const configured = Boolean(getTelegramConfig());
  const [items, audit] = await Promise.all([getNotifications(), getAuditLog()]);

  return (
    <>
      <AdminPageHeader
        title="Уведомления Telegram"
        actions={
          <>
            <ActionButton action={sendTestNotificationAction} variant="gold">Отправить тест</ActionButton>
            <ActionButton action={dispatchNowAction}>Отправить очередь</ActionButton>
          </>
        }
      />
      {!configured && (
        <p role="alert" className="mb-6 rounded-lg border border-warning/30 bg-warning/10 p-4 text-sm text-warning">
          Бот не настроен: задайте TELEGRAM_BOT_TOKEN и TELEGRAM_CHAT_ID (см. README). Уведомления сохраняются в очереди и будут
          отправлены после настройки.
        </p>
      )}
      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <AdminCard title="Очередь и история отправки">
          {items.length === 0 ? (
            <p className="text-sm text-muted-foreground">Уведомлений пока не было.</p>
          ) : (
            <ul className="divide-y divide-border text-sm">
              {items.map((n) => (
                <li key={n.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <span>
                    {EVENT_LABELS[n.event_type] ?? n.event_type}
                    <span className="block text-xs text-muted-foreground">
                      {formatDateTime(n.created_at)} · попыток: {n.attempts}
                      {n.last_error && ` · ${n.last_error.slice(0, 120)}`}
                    </span>
                  </span>
                  <span className="flex items-center gap-2">
                    {n.status === "sent" && <Pill tone="success">Отправлено</Pill>}
                    {n.status === "pending" && <Pill tone="pending">В очереди</Pill>}
                    {n.status === "failed" && (
                      <>
                        <Pill tone="danger">Ошибка</Pill>
                        <ActionButton action={retryNotificationAction.bind(null, n.id)} size="sm">Повторить</ActionButton>
                      </>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </AdminCard>
        <AdminCard title="Журнал действий администратора">
          {audit.length === 0 ? (
            <p className="text-sm text-muted-foreground">Действий пока нет.</p>
          ) : (
            <ul className="divide-y divide-border text-sm">
              {audit.map((a) => (
                <li key={a.id} className="py-2">
                  {a.action}
                  <span className="block text-xs text-muted-foreground">{formatDateTime(a.created_at)} · {a.entity_type}</span>
                </li>
              ))}
            </ul>
          )}
        </AdminCard>
      </div>
    </>
  );
}
