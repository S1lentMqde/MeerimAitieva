import type { Metadata } from "next";
import Link from "next/link";
import { BookingStatusBadge, PaymentStatusBadge } from "@/components/admin/badges";
import { AdminPageHeader } from "@/components/admin/page-header";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { getAdminMasters, getAdminServices, listBookings, type BookingFilters } from "@/features/admin/queries";
import { adminHref } from "@/lib/admin-path";
import { BOOKING_STATUS_LABELS, PAYMENT_STATUS_LABELS } from "@/lib/constants";
import { formatDateTime } from "@/lib/datetime";
import { formatKgs } from "@/lib/money";
import { formatKgPhone } from "@/lib/phone";
import { cn } from "@/lib/utils";
import type { BookingStatus, PaymentStatus } from "@/types/database";

export const metadata: Metadata = { title: "Записи" };

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const UUID_RE = /^[0-9a-f-]{36}$/i;

function param(sp: Record<string, string | string[] | undefined>, key: string) {
  const v = sp[key];
  return typeof v === "string" && v.length <= 100 ? v : undefined;
}

export default async function BookingsPage({ searchParams }: PageProps<"/cp-internal/bookings">) {
  const sp = await searchParams;
  const status = param(sp, "status");
  const payment = param(sp, "payment");
  const filters: BookingFilters = {
    q: param(sp, "q"),
    master: UUID_RE.test(param(sp, "master") ?? "") ? param(sp, "master") : undefined,
    service: UUID_RE.test(param(sp, "service") ?? "") ? param(sp, "service") : undefined,
    from: DATE_RE.test(param(sp, "from") ?? "") ? param(sp, "from") : undefined,
    to: DATE_RE.test(param(sp, "to") ?? "") ? param(sp, "to") : undefined,
    status: status === "active" || (status && status in BOOKING_STATUS_LABELS) ? (status as BookingStatus | "active") : undefined,
    payment: payment && payment in PAYMENT_STATUS_LABELS ? (payment as PaymentStatus) : undefined,
    page: Number(param(sp, "page")) || 1,
  };

  const [{ items, total, page, pageSize }, masters, services] = await Promise.all([
    listBookings(filters),
    getAdminMasters(),
    getAdminServices(),
  ]);
  const pages = Math.max(1, Math.ceil(total / pageSize));

  const pageHref = (p: number) => {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(filters)) if (v && k !== "page") qs.set(k, String(v));
    qs.set("page", String(p));
    return `${adminHref("/bookings")}?${qs}`;
  };

  return (
    <>
      <AdminPageHeader title="Записи" description={`Найдено: ${total}`} />

      <form method="get" className="mb-6 grid gap-3 rounded-xl border border-border bg-card p-4 sm:grid-cols-2 lg:grid-cols-4">
        <Input name="q" placeholder="Имя или телефон" defaultValue={filters.q} className="h-9 lg:col-span-2" />
        <NativeSelect name="master" defaultValue={filters.master ?? ""}>
          <option value="">Все мастера</option>
          {masters.map((m) => <option key={m.id} value={m.id}>{m.full_name}</option>)}
        </NativeSelect>
        <NativeSelect name="service" defaultValue={filters.service ?? ""}>
          <option value="">Все услуги</option>
          {services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </NativeSelect>
        <label className="flex items-center gap-2 text-xs text-muted-foreground">С <Input type="date" name="from" defaultValue={filters.from} className="h-9" /></label>
        <label className="flex items-center gap-2 text-xs text-muted-foreground">По <Input type="date" name="to" defaultValue={filters.to} className="h-9" /></label>
        <NativeSelect name="status" defaultValue={filters.status ?? ""}>
          <option value="">Любой статус записи</option>
          <option value="active">Активные</option>
          {Object.entries(BOOKING_STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </NativeSelect>
        <NativeSelect name="payment" defaultValue={filters.payment ?? ""}>
          <option value="">Любой статус оплаты</option>
          {Object.entries(PAYMENT_STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </NativeSelect>
        <div className="flex gap-2 sm:col-span-2 lg:col-span-4">
          <Button type="submit" variant="gold" size="lg">Применить</Button>
          <Link href={adminHref("/bookings")} className={cn(buttonVariants({ variant: "ghost", size: "lg" }))}>Сбросить</Link>
        </div>
      </form>

      {items.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border p-10 text-center text-muted-foreground">Записей не найдено.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full min-w-[820px] text-sm">
            <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-normal">Дата и время</th>
                <th className="px-4 py-3 font-normal">Клиент</th>
                <th className="px-4 py-3 font-normal">Услуга / мастер</th>
                <th className="px-4 py-3 font-normal">Сумма</th>
                <th className="px-4 py-3 font-normal">Запись</th>
                <th className="px-4 py-3 font-normal">Оплата</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {items.map((b) => (
                <tr key={b.id} className="hover:bg-muted/30">
                  <td className="px-4 py-3 whitespace-nowrap">
                    <Link href={adminHref(`/bookings/${b.id}`)} className="text-champagne hover:text-gold">{formatDateTime(b.starts_at)}</Link>
                  </td>
                  <td className="px-4 py-3">
                    <span className="block">{b.client_name}</span>
                    <span className="text-xs text-muted-foreground">{formatKgPhone(b.client_phone)}</span>
                  </td>
                  <td className="px-4 py-3">
                    <span className="block">{b.service_name}</span>
                    <span className="text-xs text-muted-foreground">{b.master_name}</span>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap tabular-nums">{formatKgs(b.price_kgs)}</td>
                  <td className="px-4 py-3"><BookingStatusBadge status={b.status} /></td>
                  <td className="px-4 py-3"><PaymentStatusBadge status={b.payments?.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {pages > 1 && (
        <nav aria-label="Страницы" className="mt-6 flex items-center justify-center gap-2 text-sm">
          {page > 1 && <Link href={pageHref(page - 1)} className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>← Назад</Link>}
          <span className="text-muted-foreground">Страница {page} из {pages}</span>
          {page < pages && <Link href={pageHref(page + 1)} className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>Вперёд →</Link>}
        </nav>
      )}
    </>
  );
}
