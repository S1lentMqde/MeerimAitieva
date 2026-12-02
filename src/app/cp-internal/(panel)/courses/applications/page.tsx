import type { Metadata } from "next";
import Link from "next/link";
import { ActionButton } from "@/components/admin/action-button";
import { ActionForm, SubmitButton } from "@/components/admin/action-form";
import { ApplicationStatusBadge } from "@/components/admin/badges";
import { AdminPageHeader } from "@/components/admin/page-header";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { deleteApplicationAction, updateApplicationAction } from "@/features/admin/content-actions";
import { getApplications } from "@/features/admin/queries";
import { adminHref } from "@/lib/admin-path";
import { APPLICATION_STATUS_LABELS } from "@/lib/constants";
import { formatDateTime } from "@/lib/datetime";
import { formatKgPhone, whatsappLink } from "@/lib/phone";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Заявки на обучение" };

export default async function ApplicationsPage({ searchParams }: PageProps<"/cp-internal/courses/applications">) {
  const sp = await searchParams;
  const status = typeof sp.status === "string" && sp.status in APPLICATION_STATUS_LABELS ? sp.status : undefined;
  const apps = await getApplications(status);
  const tab = (s?: string) => (s ? `${adminHref("/courses/applications")}?status=${s}` : adminHref("/courses/applications"));

  return (
    <>
      <AdminPageHeader title="Заявки на обучение" description={`Показано: ${apps.length}`} />
      <div className="mb-6 flex flex-wrap gap-2">
        {[undefined, ...Object.keys(APPLICATION_STATUS_LABELS)].map((s) => (
          <Link key={s ?? "all"} href={tab(s)} className={cn("rounded-full border px-3 py-1 text-sm", s === status ? "border-gold bg-gold/10 text-champagne" : "border-border text-muted-foreground hover:text-foreground")}>
            {s ? APPLICATION_STATUS_LABELS[s as keyof typeof APPLICATION_STATUS_LABELS] : "Все"}
          </Link>
        ))}
      </div>
      {apps.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border p-10 text-center text-muted-foreground">Заявок нет.</p>
      ) : (
        <ul className="space-y-3">
          {apps.map((a) => {
            const wa = whatsappLink(a.phone_e164, `Здравствуйте, ${a.full_name}! Вы оставили заявку на курс «${a.course_title}».`);
            return (
              <li key={a.id} className="rounded-xl border border-border bg-card p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-display text-xl">{a.full_name}</p>
                    <p className="text-sm text-muted-foreground">
                      {formatKgPhone(a.phone_e164)}
                      {wa && <> · <a href={wa} target="_blank" rel="noopener noreferrer" className="text-champagne hover:text-gold">WhatsApp</a></>}
                    </p>
                    <p className="mt-1 text-sm">{a.course_title} <span className="text-muted-foreground">· {formatDateTime(a.created_at)}</span></p>
                    {a.comment && <p className="mt-2 text-sm text-foreground/80">«{a.comment}»</p>}
                  </div>
                  <ApplicationStatusBadge status={a.status} />
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <ActionForm action={updateApplicationAction} className="flex flex-1 flex-wrap gap-2">
                    <input type="hidden" name="id" value={a.id} />
                    <NativeSelect name="status" defaultValue={a.status} aria-label="Статус заявки" className="w-40">
                      {Object.entries(APPLICATION_STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                    </NativeSelect>
                    <Input name="admin_note" defaultValue={a.admin_note ?? ""} placeholder="Заметка" className="min-w-48 flex-1" aria-label="Заметка" />
                    <SubmitButton variant="outline">Сохранить</SubmitButton>
                  </ActionForm>
                  <ActionButton action={deleteApplicationAction.bind(null, a.id)} variant="ghost" size="sm" confirm={{ title: "Удалить заявку?", confirmLabel: "Удалить" }}>
                    Удалить
                  </ActionButton>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
