import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { BarChart } from "@/components/admin/bar-chart";
import { BookingStatusBadge, PaymentStatusBadge } from "@/components/admin/badges";
import { AdminCard, AdminPageHeader } from "@/components/admin/page-header";
import { getApplications, getDashboardStats, getUpcomingBookings } from "@/features/admin/queries";
import { adminHref } from "@/lib/admin-path";
import { formatDateKey, formatDateTime } from "@/lib/datetime";
import { formatKgs } from "@/lib/money";
import { formatKgPhone } from "@/lib/phone";

export const metadata: Metadata = { title: "Обзор" };

function Stat({ label, value, href, highlight }: { label: string; value: string | number; href?: string; highlight?: boolean }) {
  const body = (
    <div className={`h-full rounded-xl border p-5 transition-colors ${highlight ? "border-gold/40 bg-gold/5" : "border-border bg-card"} ${href ? "hover:border-gold/50" : ""}`}>
      <p className="text-xs tracking-[0.12em] text-muted-foreground uppercase">{label}</p>
      <p className="mt-3 font-display text-2xl break-words text-foreground tabular-nums sm:text-3xl">{value}</p>
    </div>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}

export default async function DashboardPage() {
  const [stats, upcoming, applications] = await Promise.all([
    getDashboardStats(),
    getUpcomingBookings(),
    getApplications("new"),
  ]);

  const series = stats.series.map((p) => ({ ...p, label: formatDateKey(p.date).slice(0, 5), detail: formatDateKey(p.date) }));

  return (
    <>
      <AdminPageHeader title="Обзор" description="Ключевые показатели студии" />

      {(stats.notifications_failed > 0) && (
        <Link
          href={adminHref("/notifications")}
          className="mb-6 flex items-center gap-3 rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive"
        >
          <AlertTriangle className="size-4 shrink-0" />
          Не доставлено уведомлений в Telegram: {stats.notifications_failed}. Проверьте настройки бота.
        </Link>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Записей сегодня" value={stats.today_bookings} href={adminHref("/calendar")} />
        <Stat label="Записей на неделе" value={stats.week_bookings} href={adminHref("/calendar?view=week")} />
        <Stat label="Оплата на проверке" value={stats.payments_awaiting} href={adminHref("/bookings?payment=awaiting_verification")} highlight={stats.payments_awaiting > 0} />
        <Stat label="Ожидают оплаты" value={stats.payments_pending} href={adminHref("/bookings?status=held")} />
        <Stat label="Подтверждено оплат (месяц)" value={stats.payments_paid_month} />
        <Stat label="Выручка за месяц" value={formatKgs(stats.revenue_month)} />
        <Stat label="Клиентов" value={`${stats.clients_total}${stats.clients_new_month ? ` (+${stats.clients_new_month})` : ""}`} href={adminHref("/clients")} />
        <Stat label="Новые заявки на обучение" value={stats.applications_new} href={adminHref("/courses/applications")} highlight={stats.applications_new > 0} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <AdminCard>
          <BarChart title="Новые записи за 14 дней" points={series.map((p) => ({ label: p.label, detail: p.detail, value: p.bookings }))} unit="count" />
        </AdminCard>
        <AdminCard>
          <BarChart title="Подтверждённая выручка за 14 дней" points={series.map((p) => ({ label: p.label, detail: p.detail, value: p.revenue }))} unit="kgs" />
        </AdminCard>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <AdminCard title="Ближайшие записи">
          {upcoming.length === 0 ? (
            <p className="text-sm text-muted-foreground">Предстоящих записей нет.</p>
          ) : (
            <ul className="divide-y divide-border">
              {upcoming.map((b) => (
                <li key={b.id}>
                  <Link href={adminHref(`/bookings/${b.id}`)} className="flex flex-wrap items-center justify-between gap-3 py-3 hover:text-gold">
                    <span className="min-w-0">
                      <span className="block text-sm">{formatDateTime(b.starts_at)} · {b.client_name}</span>
                      <span className="block text-xs text-muted-foreground">{b.service_name} · {b.master_name}</span>
                    </span>
                    <span className="flex gap-2">
                      <BookingStatusBadge status={b.status} />
                      <PaymentStatusBadge status={b.payments?.status} />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </AdminCard>
        <AdminCard title="Новые заявки на обучение">
          {applications.length === 0 ? (
            <p className="text-sm text-muted-foreground">Новых заявок нет.</p>
          ) : (
            <ul className="divide-y divide-border">
              {applications.slice(0, 6).map((a) => (
                <li key={a.id} className="py-3 text-sm">
                  <p>{a.full_name} · {formatKgPhone(a.phone_e164)}</p>
                  <p className="text-xs text-muted-foreground">{a.course_title} · {formatDateTime(a.created_at)}</p>
                </li>
              ))}
            </ul>
          )}
          <Link href={adminHref("/courses/applications")} className="mt-4 inline-block text-xs tracking-[0.14em] text-champagne uppercase hover:text-gold">
            Все заявки →
          </Link>
        </AdminCard>
      </div>
    </>
  );
}
