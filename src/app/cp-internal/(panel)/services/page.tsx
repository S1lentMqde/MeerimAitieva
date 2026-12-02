import type { Metadata } from "next";
import Link from "next/link";
import { Pill } from "@/components/admin/badges";
import { AdminCard, AdminPageHeader } from "@/components/admin/page-header";
import { ServiceForm } from "@/components/admin/service-form";
import { getAdminServices } from "@/features/admin/queries";
import { adminHref } from "@/lib/admin-path";
import { CATEGORY_LABELS } from "@/lib/constants";
import { formatDuration } from "@/lib/datetime";
import { formatKgs } from "@/lib/money";

export const metadata: Metadata = { title: "Услуги" };

export default async function AdminServicesPage() {
  const services = await getAdminServices();
  const withoutPrice = services.filter((s) => s.is_active && s.price_kgs === null).length;
  return (
    <>
      <AdminPageHeader title="Услуги" description="Цены, длительность, фото и привязка мастеров" />
      {withoutPrice > 0 && (
        <p className="mb-6 rounded-lg border border-warning/30 bg-warning/10 p-4 text-sm text-warning">
          У {withoutPrice} активных услуг не задана цена — онлайн-запись на них закрыта, на сайте показано «Стоимость уточняется».
        </p>
      )}
      <div className="grid gap-6 xl:grid-cols-[1.2fr_1fr]">
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full min-w-[560px] text-sm">
            <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-normal">Услуга</th>
                <th className="px-4 py-3 font-normal">Цена</th>
                <th className="px-4 py-3 font-normal">Время</th>
                <th className="px-4 py-3 font-normal">Статус</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {services.map((s) => (
                <tr key={s.id} className="hover:bg-muted/30">
                  <td className="px-4 py-3">
                    <Link href={adminHref(`/services/${s.id}`)} className="text-champagne hover:text-gold">{s.name}</Link>
                    <span className="block text-xs text-muted-foreground">{CATEGORY_LABELS[s.category]}</span>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">{s.price_kgs !== null ? formatKgs(s.price_kgs) : <Pill tone="pending">Не задана</Pill>}</td>
                  <td className="px-4 py-3 whitespace-nowrap">{formatDuration(s.duration_min)}</td>
                  <td className="px-4 py-3">{s.is_active ? <Pill tone="success">Активна</Pill> : <Pill tone="neutral">Скрыта</Pill>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <AdminCard title="Новая услуга">
          <ServiceForm />
        </AdminCard>
      </div>
    </>
  );
}
