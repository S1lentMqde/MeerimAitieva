import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { ActionButton } from "@/components/admin/action-button";
import { ActionForm, SubmitButton } from "@/components/admin/action-form";
import { MasterForm } from "@/components/admin/master-form";
import { AdminCard, AdminPageHeader } from "@/components/admin/page-header";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import {
  addBreakAction,
  addTimeOffAction,
  deleteBreakAction,
  deleteMasterAction,
  deleteTimeOffAction,
  saveMasterServicesAction,
  saveWorkingHoursAction,
} from "@/features/admin/catalog-actions";
import { getAdminServices, getMasterDetails } from "@/features/admin/queries";
import { adminHref } from "@/lib/admin-path";
import { TIME_OFF_LABELS } from "@/lib/constants";
import { WEEKDAYS, formatDateKey, formatDuration, trimTime } from "@/lib/datetime";
import { formatKgs } from "@/lib/money";

export const metadata: Metadata = { title: "Мастер" };

export default async function AdminMasterPage({ params }: PageProps<"/cp-internal/masters/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [details, services] = await Promise.all([getMasterDetails(id), getAdminServices()]);
  if (!details) notFound();
  const { master, links, hours, breaks, timeOff } = details;
  const linkBy = new Map(links.map((l) => [l.service_id, l]));
  const hoursBy = new Map(hours.map((h) => [h.weekday, h]));

  return (
    <>
      <Link href={adminHref("/masters")} className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ChevronLeft className="size-4" /> Все мастера
      </Link>
      <AdminPageHeader
        title={master.full_name}
        actions={
          <ActionButton
            action={deleteMasterAction.bind(null, master.id)}
            variant="destructive"
            confirm={{
              title: "Удалить мастера?",
              description: "Если у мастера есть записи, удаление невозможно — снимите флажок «Активен», чтобы скрыть его.",
              confirmLabel: "Удалить",
            }}
          >
            Удалить
          </ActionButton>
        }
      />

      <div className="grid gap-6 xl:grid-cols-2">
        <AdminCard title="Профиль">
          <MasterForm master={master} />
        </AdminCard>

        <AdminCard title="Услуги мастера" description="Клиент увидит мастера только в отмеченных услугах. Пустые цена/длительность — стандартные значения услуги.">
          <ActionForm action={saveMasterServicesAction} className="space-y-4">
            <input type="hidden" name="master_id" value={master.id} />
            <div className="divide-y divide-border rounded-lg border border-border">
              {services.map((s) => {
                const link = linkBy.get(s.id);
                return (
                  <div key={s.id} className="grid gap-3 p-3 sm:grid-cols-[1fr_110px_110px] sm:items-center">
                    <label className="flex items-start gap-2 text-sm">
                      <input type="checkbox" name={`service_${s.id}`} defaultChecked={Boolean(link)} className="mt-0.5 size-4 accent-[#c9a45c]" />
                      <span>
                        {s.name}
                        <span className="block text-xs text-muted-foreground">
                          {s.price_kgs !== null ? formatKgs(s.price_kgs) : "цена не задана"} · {formatDuration(s.duration_min)}
                          {!s.is_active && " · услуга скрыта"}
                        </span>
                      </span>
                    </label>
                    <Input name={`price_${s.id}`} type="number" min={0} placeholder="Цена" defaultValue={link?.price_override_kgs ?? ""} aria-label={`Цена для «${s.name}»`} />
                    <Input name={`duration_${s.id}`} type="number" min={5} max={720} placeholder="Мин." defaultValue={link?.duration_override_min ?? ""} aria-label={`Длительность для «${s.name}»`} />
                  </div>
                );
              })}
            </div>
            <SubmitButton>Сохранить услуги</SubmitButton>
          </ActionForm>
        </AdminCard>

        <AdminCard title="Рабочий график" description="Время студии (Бишкек). Неотмеченные дни — выходные.">
          <ActionForm action={saveWorkingHoursAction} className="space-y-4">
            <input type="hidden" name="master_id" value={master.id} />
            <div className="space-y-2">
              {WEEKDAYS.map((d) => {
                const h = hoursBy.get(d.iso);
                return (
                  <div key={d.iso} className="grid grid-cols-[130px_1fr_1fr] items-center gap-3">
                    <label className="flex items-center gap-2 text-sm">
                      <input type="checkbox" name={`day_${d.iso}`} defaultChecked={Boolean(h)} className="size-4 accent-[#c9a45c]" /> {d.long}
                    </label>
                    <Input type="time" name={`start_${d.iso}`} defaultValue={trimTime(h?.start_time) || "09:00"} aria-label={`${d.long}: начало`} />
                    <Input type="time" name={`end_${d.iso}`} defaultValue={trimTime(h?.end_time) || "18:00"} aria-label={`${d.long}: окончание`} />
                  </div>
                );
              })}
            </div>
            <SubmitButton>Сохранить график</SubmitButton>
          </ActionForm>
        </AdminCard>

        <AdminCard title="Перерывы">
          {breaks.length > 0 && (
            <ul className="mb-5 divide-y divide-border rounded-lg border border-border text-sm">
              {breaks.map((b) => (
                <li key={b.id} className="flex items-center justify-between gap-3 px-3 py-2">
                  <span>
                    {b.weekday ? `Каждый ${WEEKDAYS[b.weekday - 1].long.toLowerCase()}` : formatDateKey(b.date!)} · {trimTime(b.start_time)}–{trimTime(b.end_time)}
                    {b.label && <span className="text-muted-foreground"> · {b.label}</span>}
                  </span>
                  <ActionButton action={deleteBreakAction.bind(null, b.id)} variant="ghost" size="sm">Удалить</ActionButton>
                </li>
              ))}
            </ul>
          )}
          <ActionForm action={addBreakAction} resetOnSuccess className="grid gap-3 sm:grid-cols-2">
            <input type="hidden" name="master_id" value={master.id} />
            <div className="space-y-1.5">
              <Label htmlFor="br-mode">Повтор</Label>
              <NativeSelect id="br-mode" name="mode" defaultValue="weekly">
                <option value="weekly">Еженедельно</option>
                <option value="date">Только в дату</option>
              </NativeSelect>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="br-weekday">День недели (еженедельно)</Label>
              <NativeSelect id="br-weekday" name="weekday" defaultValue="1">
                {WEEKDAYS.map((d) => <option key={d.iso} value={d.iso}>{d.long}</option>)}
              </NativeSelect>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="br-date">Дата (разово)</Label>
              <Input id="br-date" name="date" type="date" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="br-label">Название</Label>
              <Input id="br-label" name="label" placeholder="Обед" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="br-start">Начало</Label>
              <Input id="br-start" name="start_time" type="time" defaultValue="13:00" required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="br-end">Окончание</Label>
              <Input id="br-end" name="end_time" type="time" defaultValue="14:00" required />
            </div>
            <div className="sm:col-span-2"><SubmitButton variant="outline">Добавить перерыв</SubmitButton></div>
          </ActionForm>
        </AdminCard>

        <AdminCard
          title="Отпуск, выходные и особые дни"
          description="Отпуск/выходной — весь день. «Закрыто» — весь день или указанный интервал. «Особые часы» — другие часы работы в одну дату."
          className="xl:col-span-2"
        >
          {timeOff.length > 0 && (
            <ul className="mb-5 divide-y divide-border rounded-lg border border-border text-sm">
              {timeOff.map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-3 px-3 py-2">
                  <span>
                    <span className="text-champagne">{TIME_OFF_LABELS[t.kind]}</span> · {formatDateKey(t.start_date)}
                    {t.end_date !== t.start_date && ` – ${formatDateKey(t.end_date)}`}
                    {t.start_time && ` · ${trimTime(t.start_time)}–${trimTime(t.end_time)}`}
                    {t.note && <span className="text-muted-foreground"> · {t.note}</span>}
                  </span>
                  <ActionButton action={deleteTimeOffAction.bind(null, t.id)} variant="ghost" size="sm">Удалить</ActionButton>
                </li>
              ))}
            </ul>
          )}
          <ActionForm action={addTimeOffAction} resetOnSuccess className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <input type="hidden" name="master_id" value={master.id} />
            <div className="space-y-1.5">
              <Label htmlFor="to-kind">Тип</Label>
              <NativeSelect id="to-kind" name="kind" defaultValue="vacation">
                {Object.entries(TIME_OFF_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </NativeSelect>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="to-start">С даты</Label>
              <Input id="to-start" name="start_date" type="date" required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="to-end">По дату</Label>
              <Input id="to-end" name="end_date" type="date" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="to-st">Время с</Label>
              <Input id="to-st" name="start_time" type="time" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="to-et">Время до</Label>
              <Input id="to-et" name="end_time" type="time" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="to-note">Заметка</Label>
              <Input id="to-note" name="note" />
            </div>
            <div className="sm:col-span-3 lg:col-span-6"><SubmitButton variant="outline">Добавить</SubmitButton></div>
          </ActionForm>
        </AdminCard>
      </div>
    </>
  );
}
