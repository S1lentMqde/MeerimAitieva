import type { Metadata } from "next";
import { ActionForm, SubmitButton } from "@/components/admin/action-form";
import { ImageField } from "@/components/admin/image-field";
import { AdminCard, AdminPageHeader } from "@/components/admin/page-header";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { saveSiteSettingsAction } from "@/features/admin/content-actions";
import { getAdminSiteSettings } from "@/features/admin/queries";

export const metadata: Metadata = { title: "Настройки сайта" };

function Field({ name, label, value, area, rows = 3, hint, placeholder }: { name: string; label: string; value?: string | null; area?: boolean; rows?: number; hint?: string; placeholder?: string }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={name}>{label}</Label>
      {area ? (
        <Textarea id={name} name={name} rows={rows} defaultValue={value ?? ""} placeholder={placeholder} />
      ) : (
        <Input id={name} name={name} defaultValue={value ?? ""} placeholder={placeholder} />
      )}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export default async function SiteSettingsPage() {
  const s = await getAdminSiteSettings();
  const faq = Array.isArray(s?.education_faq)
    ? (s.education_faq as { q?: unknown; a?: unknown }[])
        .filter((i) => typeof i?.q === "string" && typeof i?.a === "string")
        .map((i) => `${i.q}\n${i.a}`)
        .join("\n\n")
    : "";

  return (
    <>
      <AdminPageHeader title="Настройки сайта" description="Тексты, контакты и фотографии публичного сайта" />
      <ActionForm action={saveSiteSettingsAction} className="space-y-6">
        <div className="grid gap-6 xl:grid-cols-2">
          <AdminCard title="Студия и главный экран">
            <div className="space-y-4">
              <Field name="studio_name" label="Название студии" value={s?.studio_name} />
              <Field name="tagline" label="Слоган (над заголовком, в подвале)" value={s?.tagline} />
              <Field name="description" label="Описание студии (для поисковых систем)" value={s?.description} area />
              <Field name="hero_title" label="Заголовок главного экрана" value={s?.hero_title} placeholder="по умолчанию — название студии" />
              <Field name="hero_subtitle" label="Подзаголовок главного экрана" value={s?.hero_subtitle} area rows={2} />
              <ImageField name="hero_image" label="Фото главного экрана" current={s?.hero_image_path} hint="Горизонтальное фото высокого качества, до 5 МБ" />
            </div>
          </AdminCard>

          <AdminCard title="Контакты">
            <div className="space-y-4">
              <Field name="phone" label="Телефон" value={s?.phone} placeholder="+996 700 123 456" />
              <Field name="whatsapp" label="WhatsApp (номер)" value={s?.whatsapp} placeholder="+996 700 123 456" />
              <Field name="instagram" label="Instagram" value={s?.instagram} placeholder="@username" />
              <Field name="telegram" label="Telegram" value={s?.telegram} placeholder="@username" />
              <Field name="address" label="Адрес" value={s?.address} />
              <Field name="map_embed_url" label="Ссылка для встраивания карты" value={s?.map_embed_url} hint="Google Maps → Поделиться → Встраивание карты → ссылка из src (https://www.google.com/maps/embed?...)" />
              <Field name="map_link" label="Ссылка на карту (открыть в приложении)" value={s?.map_link} />
              <Field name="working_hours_text" label="Время работы" value={s?.working_hours_text} area rows={3} placeholder={"Пн–Сб: 10:00–20:00\nВс: выходной"} />
            </div>
          </AdminCard>

          <AdminCard title="О владелице">
            <div className="space-y-4">
              <Field name="owner_name" label="Имя" value={s?.owner_name} />
              <Field name="owner_experience" label="Опыт (кратко)" value={s?.owner_experience} />
              <Field name="owner_bio" label="Биография" value={s?.owner_bio} area rows={5} />
              <Field name="owner_achievements" label="Достижения (каждое с новой строки)" value={s?.owner_achievements.join("\n")} area rows={4} />
              <Field name="owner_education" label="Образование и сертификаты (каждое с новой строки)" value={s?.owner_education.join("\n")} area rows={4} />
              <Field name="studio_history" label="История студии" value={s?.studio_history} area rows={4} />
              <ImageField name="owner_photo" label="Фото владелицы" current={s?.owner_photo_path} />
            </div>
          </AdminCard>

          <AdminCard title="Страница «Обучение»">
            <div className="space-y-4">
              <Field name="education_hero_title" label="Заголовок" value={s?.education_hero_title} />
              <Field name="education_hero_subtitle" label="Подзаголовок" value={s?.education_hero_subtitle} area rows={2} />
              <Field name="education_teacher_text" label="О преподавателе" value={s?.education_teacher_text} area rows={4} />
              <Field name="education_benefits" label="Преимущества обучения (каждое с новой строки)" value={s?.education_benefits.join("\n")} area rows={4} />
              <Field name="education_faq" label="Частые вопросы" value={faq} area rows={8} hint="Блоки через пустую строку: первая строка — вопрос, следующие — ответ" />
              <ImageField name="education_hero_image" label="Фото главного экрана обучения" current={s?.education_hero_image_path} />
            </div>
          </AdminCard>
        </div>
        <div className="sticky bottom-4 flex justify-end">
          <SubmitButton className="shadow-lg">Сохранить все настройки</SubmitButton>
        </div>
      </ActionForm>
    </>
  );
}
