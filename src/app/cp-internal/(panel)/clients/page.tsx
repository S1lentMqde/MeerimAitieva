import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm, SubmitButton } from "@/components/admin/action-form";
import { AdminPageHeader } from "@/components/admin/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { updateClientNotesAction } from "@/features/admin/content-actions";
import { getClients } from "@/features/admin/queries";
import { adminHref } from "@/lib/admin-path";
import { formatDate } from "@/lib/datetime";
import { formatKgPhone } from "@/lib/phone";

export const metadata: Metadata = { title: "Клиенты" };

export default async function ClientsPage({ searchParams }: PageProps<"/cp-internal/clients">) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.slice(0, 100) : undefined;
  const { items, total } = await getClients(q);

  return (
    <>
      <AdminPageHeader title="Клиенты" description={`Всего: ${total}. Клиент создаётся автоматически при первой записи.`} />
      <form method="get" className="mb-6 flex gap-2">
        <Input name="q" defaultValue={q} placeholder="Имя или телефон" className="h-9 max-w-sm" />
        <Button type="submit" variant="outline">Найти</Button>
      </form>
      {items.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border p-10 text-center text-muted-foreground">Клиентов не найдено.</p>
      ) : (
        <ul className="divide-y divide-border rounded-xl border border-border bg-card">
          {items.map((c) => (
            <li key={c.id} className="grid gap-3 p-4 md:grid-cols-[1fr_1.4fr] md:items-center">
              <div>
                <p>{c.full_name}</p>
                <p className="text-sm text-muted-foreground">
                  {formatKgPhone(c.phone_e164)} · с {formatDate(c.created_at)} ·{" "}
                  <Link href={`${adminHref("/bookings")}?q=${encodeURIComponent(c.phone_e164)}`} className="text-champagne hover:text-gold">записи</Link>
                </p>
              </div>
              <ActionForm action={updateClientNotesAction} className="flex gap-2">
                <input type="hidden" name="id" value={c.id} />
                <Input name="notes" defaultValue={c.notes ?? ""} placeholder="Заметка администратора" aria-label={`Заметка о клиенте ${c.full_name}`} />
                <SubmitButton variant="outline">Сохранить</SubmitButton>
              </ActionForm>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
