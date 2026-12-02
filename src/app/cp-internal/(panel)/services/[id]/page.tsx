import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { ActionButton } from "@/components/admin/action-button";
import { ActionForm, SubmitButton } from "@/components/admin/action-form";
import { AdminCard, AdminPageHeader } from "@/components/admin/page-header";
import { ServiceForm } from "@/components/admin/service-form";
import { deleteServiceAction, saveServiceMastersAction } from "@/features/admin/catalog-actions";
import { getAdminMasters, getAdminService } from "@/features/admin/queries";
import { adminHref } from "@/lib/admin-path";
import { formatDuration } from "@/lib/datetime";
import { formatKgs } from "@/lib/money";

export const metadata: Metadata = { title: "Услуга" };

export default async function AdminServicePage({ params }: PageProps<"/cp-internal/services/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [details, masters] = await Promise.all([getAdminService(id), getAdminMasters()]);
  if (!details) notFound();
  const { service, links } = details;
  const linkBy = new Map(links.map((l) => [l.master_id, l]));

  return (
    <>
      <Link href={adminHref("/services")} className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ChevronLeft className="size-4" /> Все услуги
      </Link>
      <AdminPageHeader
        title={service.name}
        actions={
          <ActionButton
            action={deleteServiceAction.bind(null, service.id)}
            variant="destructive"
            confirm={{
              title: "Удалить услугу?",
              description: "Если по услуге есть записи, удаление невозможно — снимите флажок «Активна», чтобы скрыть её.",
              confirmLabel: "Удалить",
            }}
          >
            Удалить
          </ActionButton>
        }
      />
      <div className="grid gap-6 xl:grid-cols-[1.3fr_1fr]">
        <AdminCard title="Параметры услуги">
          <ServiceForm service={service} />
        </AdminCard>
        <AdminCard title="Мастера" description="Отмеченные мастера выполняют услугу. Индивидуальные цену и длительность задайте в профиле мастера.">
          {masters.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Мастеров пока нет. <Link href={adminHref("/masters")} className="text-gold hover:underline">Добавить мастера</Link>
            </p>
          ) : (
            <ActionForm action={saveServiceMastersAction} className="space-y-4">
              <input type="hidden" name="service_id" value={service.id} />
              <ul className="divide-y divide-border rounded-lg border border-border">
                {masters.map((m) => {
                  const link = linkBy.get(m.id);
                  return (
                    <li key={m.id} className="flex items-center justify-between gap-3 p-3 text-sm">
                      <label className="flex items-center gap-2">
                        <input type="checkbox" name={`master_${m.id}`} defaultChecked={Boolean(link)} className="size-4 accent-[#c9a45c]" />
                        {m.full_name}
                        {!m.is_active && <span className="text-xs text-muted-foreground">(скрыт)</span>}
                      </label>
                      {link && (link.price_override_kgs !== null || link.duration_override_min !== null) && (
                        <span className="text-xs text-muted-foreground">
                          {link.price_override_kgs !== null && formatKgs(link.price_override_kgs)}
                          {link.duration_override_min !== null && ` · ${formatDuration(link.duration_override_min)}`}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
              <SubmitButton>Сохранить мастеров</SubmitButton>
            </ActionForm>
          )}
        </AdminCard>
      </div>
    </>
  );
}
