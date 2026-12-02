import type { Metadata } from "next";
import Link from "next/link";
import { Pill } from "@/components/admin/badges";
import { AdminCard, AdminPageHeader } from "@/components/admin/page-header";
import { MasterForm } from "@/components/admin/master-form";
import { MediaImage } from "@/components/common/media-image";
import { getAdminMasters } from "@/features/admin/queries";
import { adminHref } from "@/lib/admin-path";

export const metadata: Metadata = { title: "Мастера" };

export default async function AdminMastersPage() {
  const masters = await getAdminMasters();
  return (
    <>
      <AdminPageHeader title="Мастера" description="Профили, услуги и индивидуальные расписания" />
      <div className="grid gap-6 xl:grid-cols-[1.2fr_1fr]">
        <div className="space-y-3">
          {masters.length === 0 && <p className="rounded-xl border border-dashed border-border p-8 text-center text-muted-foreground">Мастеров пока нет. Добавьте первого справа.</p>}
          {masters.map((m) => (
            <Link key={m.id} href={adminHref(`/masters/${m.id}`)} className="flex items-center gap-4 rounded-xl border border-border bg-card p-4 hover:border-gold/50">
              <span className="relative size-14 shrink-0 overflow-hidden rounded-lg border border-border">
                <MediaImage path={m.photo_path} alt="" sizes="56px" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-display text-xl">{m.full_name}</span>
                <span className="text-sm text-muted-foreground">{m.job_title ?? "—"}</span>
              </span>
              <span className="flex flex-col items-end gap-1">
                {m.is_active ? <Pill tone="success">Активен</Pill> : <Pill tone="neutral">Скрыт</Pill>}
                {!m.accepts_online_booking && <Pill tone="pending">Запись закрыта</Pill>}
              </span>
            </Link>
          ))}
        </div>
        <AdminCard title="Новый мастер">
          <MasterForm />
        </AdminCard>
      </div>
    </>
  );
}
