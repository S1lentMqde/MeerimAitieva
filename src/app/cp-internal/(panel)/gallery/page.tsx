import type { Metadata } from "next";
import { ActionButton } from "@/components/admin/action-button";
import { ActionForm, SubmitButton } from "@/components/admin/action-form";
import { Pill } from "@/components/admin/badges";
import { ImageField } from "@/components/admin/image-field";
import { AdminCard, AdminPageHeader } from "@/components/admin/page-header";
import { MediaImage } from "@/components/common/media-image";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { addGalleryItemAction, deleteGalleryItemAction, updateGalleryItemAction } from "@/features/admin/content-actions";
import { getAdminGallery } from "@/features/admin/queries";
import { CATEGORIES, CATEGORY_LABELS } from "@/lib/constants";
import type { GalleryRow } from "@/types/database";

export const metadata: Metadata = { title: "Галерея" };

function MetaFields({ item }: { item?: GalleryRow }) {
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label>Раздел</Label>
          <NativeSelect name="section" defaultValue={item?.section ?? "works"}>
            <option value="works">Наши работы</option>
            <option value="education">Обучение (ученики)</option>
          </NativeSelect>
        </div>
        <div className="space-y-1.5">
          <Label>Категория</Label>
          <NativeSelect name="category" defaultValue={item ? (item.category ?? "") : "brows"}>
            <option value="">— (для раздела «Обучение»)</option>
            {CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>)}
          </NativeSelect>
        </div>
        <div className="space-y-1.5">
          <Label>Подпись</Label>
          <Input name="title" defaultValue={item?.title ?? ""} />
        </div>
        <div className="space-y-1.5">
          <Label>Порядок</Label>
          <Input name="sort_order" type="number" defaultValue={item?.sort_order ?? 0} />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label>Описание</Label>
        <Input name="description" defaultValue={item?.description ?? ""} />
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="is_published" defaultChecked={item?.is_published ?? true} className="size-4 accent-[#c9a45c]" /> Опубликовано
      </label>
    </>
  );
}

export default async function AdminGalleryPage() {
  const items = await getAdminGallery();
  return (
    <>
      <AdminPageHeader title="Галерея" description="Фотографии работ (с вариантом «до/после») и фото обучения" />
      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <div className="grid gap-4 sm:grid-cols-2">
          {items.length === 0 && <p className="rounded-xl border border-dashed border-border p-8 text-center text-muted-foreground sm:col-span-2">Фотографий пока нет.</p>}
          {items.map((item) => (
            <AdminCard key={item.id}>
              <div className="mb-4 grid grid-cols-2 gap-2">
                <div className="relative aspect-square overflow-hidden rounded-lg border border-border">
                  <MediaImage path={item.image_path} alt={item.title ?? ""} sizes="200px" />
                </div>
                <div className="relative aspect-square overflow-hidden rounded-lg border border-border">
                  {item.before_image_path ? (
                    <MediaImage path={item.before_image_path} alt="До" sizes="200px" />
                  ) : (
                    <span className="flex size-full items-center justify-center text-xs text-muted-foreground">без «до»</span>
                  )}
                </div>
              </div>
              <div className="mb-3 flex gap-2">
                {item.is_published ? <Pill tone="success">Опубликовано</Pill> : <Pill tone="neutral">Скрыто</Pill>}
                <Pill tone="neutral">{item.section === "works" ? (item.category ? CATEGORY_LABELS[item.category] : "Работы") : "Обучение"}</Pill>
              </div>
              <ActionForm action={updateGalleryItemAction} className="space-y-3">
                <input type="hidden" name="id" value={item.id} />
                <MetaFields item={item} />
                <ImageField name="before_image" label="Фото «до»" current={item.before_image_path} />
                <div className="flex gap-2">
                  <SubmitButton variant="outline">Сохранить</SubmitButton>
                  <ActionButton action={deleteGalleryItemAction.bind(null, item.id)} variant="ghost" confirm={{ title: "Удалить фото?", confirmLabel: "Удалить" }}>
                    Удалить
                  </ActionButton>
                </div>
              </ActionForm>
            </AdminCard>
          ))}
        </div>
        <AdminCard title="Добавить фото" className="self-start xl:sticky xl:top-20">
          <ActionForm action={addGalleryItemAction} resetOnSuccess className="space-y-4">
            <ImageField name="image" label="Фото (или «после») *" required />
            <ImageField name="before_image" label="Фото «до» (необязательно)" />
            <MetaFields />
            <SubmitButton>Добавить</SubmitButton>
          </ActionForm>
        </AdminCard>
      </div>
    </>
  );
}
