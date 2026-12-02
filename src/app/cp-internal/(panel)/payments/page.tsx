import type { Metadata } from "next";
import Image from "next/image";
import { ActionButton } from "@/components/admin/action-button";
import { ActionForm, SubmitButton } from "@/components/admin/action-form";
import { Pill } from "@/components/admin/badges";
import { AdminCard, AdminPageHeader } from "@/components/admin/page-header";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import {
  removeQrAction,
  saveBookingSettingsAction,
  savePaymentSettingsAction,
  uploadQrAction,
} from "@/features/admin/content-actions";
import { getBookingSettings, getPaymentSettings } from "@/features/admin/queries";
import { formatDateTime } from "@/lib/datetime";
import { STORAGE_BUCKETS, storageUrl } from "@/lib/storage";

export const metadata: Metadata = { title: "Оплата и QR" };

export default async function PaymentsSettingsPage() {
  const [payment, booking] = await Promise.all([getPaymentSettings(), getBookingSettings()]);
  const qrUrl = storageUrl(payment?.active_qr_path, STORAGE_BUCKETS.paymentQr);

  return (
    <>
      <AdminPageHeader title="Оплата и QR-код" description="QR-код MBANK показывается клиенту на странице оплаты" />
      <div className="grid gap-6 xl:grid-cols-2">
        <AdminCard title="QR-код MBANK">
          <div className="flex flex-col gap-6 sm:flex-row">
            <div className="shrink-0">
              {qrUrl ? (
                <div className="relative size-48 overflow-hidden rounded-lg bg-white p-2">
                  <div className="relative size-full">
                    <Image src={qrUrl} alt="Активный QR-код" fill sizes="192px" className="object-contain" unoptimized />
                  </div>
                </div>
              ) : (
                <div className="flex size-48 items-center justify-center rounded-lg border border-dashed border-warning/50 p-4 text-center text-sm text-warning">
                  QR-код не загружен — клиенты не смогут оплатить онлайн
                </div>
              )}
            </div>
            <div className="flex-1 space-y-4">
              <div className="space-y-1 text-sm">
                <p>Статус: {qrUrl ? <Pill tone="success">Активен</Pill> : <Pill tone="danger">Отсутствует</Pill>}</p>
                {payment?.qr_updated_at && <p className="text-muted-foreground">Обновлён: {formatDateTime(payment.qr_updated_at)}</p>}
              </div>
              <ActionForm action={uploadQrAction} resetOnSuccess className="space-y-3">
                <input
                  name="qr"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  required
                  aria-label="Файл QR-кода"
                  className="block w-full text-sm text-muted-foreground file:mr-3 file:rounded-md file:border-0 file:bg-secondary file:px-3 file:py-2 file:text-sm file:text-foreground"
                />
                <p className="text-xs text-muted-foreground">PNG, JPEG или WebP до 2 МБ. Проверьте, что код сканируется, перед загрузкой.</p>
                <SubmitButton>{qrUrl ? "Заменить QR-код" : "Загрузить QR-код"}</SubmitButton>
              </ActionForm>
              {qrUrl && (
                <ActionButton
                  action={removeQrAction}
                  variant="destructive"
                  confirm={{ title: "Удалить QR-код?", description: "Клиенты увидят «оплата временно недоступна», пока не загрузите новый.", confirmLabel: "Удалить" }}
                >
                  Удалить QR-код
                </ActionButton>
              )}
            </div>
          </div>
        </AdminCard>

        <AdminCard title="Параметры оплаты">
          <ActionForm action={savePaymentSettingsAction} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="hold_minutes">Время на оплату (резерв), минут</Label>
              <Input id="hold_minutes" name="hold_minutes" type="number" min={5} max={1440} required defaultValue={payment?.hold_minutes ?? 30} />
              <p className="text-xs text-muted-foreground">Если клиент не нажал «Я оплатил» за это время, бронь освобождается автоматически.</p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="recipient_name">Получатель (показывается клиенту)</Label>
              <Input id="recipient_name" name="recipient_name" defaultValue={payment?.recipient_name ?? ""} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="instructions">Инструкция по оплате</Label>
              <Textarea id="instructions" name="instructions" rows={5} defaultValue={payment?.instructions ?? ""} placeholder="Пусто — стандартная инструкция" />
            </div>
            <SubmitButton>Сохранить</SubmitButton>
          </ActionForm>
        </AdminCard>

        <AdminCard title="Параметры онлайн-записи" className="xl:col-span-2">
          <ActionForm action={saveBookingSettingsAction} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div className="space-y-1.5">
              <Label htmlFor="slot_step_min">Шаг сетки времени</Label>
              <NativeSelect id="slot_step_min" name="slot_step_min" defaultValue={String(booking?.slot_step_min ?? 30)}>
                {[10, 15, 20, 30, 60].map((v) => <option key={v} value={v}>{v} мин</option>)}
              </NativeSelect>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="buffer_min">Перерыв после процедуры, мин</Label>
              <Input id="buffer_min" name="buffer_min" type="number" min={0} max={120} defaultValue={booking?.buffer_min ?? 0} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="min_lead_minutes">Запись не раньше чем за, мин</Label>
              <Input id="min_lead_minutes" name="min_lead_minutes" type="number" min={0} max={10080} defaultValue={booking?.min_lead_minutes ?? 120} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="max_days_ahead">Запись на дней вперёд</Label>
              <Input id="max_days_ahead" name="max_days_ahead" type="number" min={1} max={365} defaultValue={booking?.max_days_ahead ?? 60} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="max_active_per_phone">Неоплаченных броней на номер</Label>
              <Input id="max_active_per_phone" name="max_active_per_phone" type="number" min={1} max={20} defaultValue={booking?.max_active_per_phone ?? 3} />
            </div>
            <div className="sm:col-span-2 lg:col-span-5"><SubmitButton>Сохранить параметры записи</SubmitButton></div>
          </ActionForm>
        </AdminCard>
      </div>
    </>
  );
}
