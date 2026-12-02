import { ActionForm, SubmitButton } from "@/components/admin/action-form";
import { ImageField } from "@/components/admin/image-field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { saveServiceAction } from "@/features/admin/catalog-actions";
import { CATEGORIES, CATEGORY_LABELS } from "@/lib/constants";
import type { ServiceRow } from "@/types/database";

export function ServiceForm({ service }: { service?: ServiceRow }) {
  return (
    <ActionForm action={saveServiceAction} className="space-y-5">
      {service && <input type="hidden" name="id" value={service.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="name">Название *</Label>
          <Input id="name" name="name" required defaultValue={service?.name} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="slug">Адрес страницы (slug)</Label>
          <Input id="slug" name="slug" defaultValue={service?.slug} placeholder="создаётся из названия" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="category">Категория *</Label>
          <NativeSelect id="category" name="category" defaultValue={service?.category ?? "brows"}>
            {CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>)}
          </NativeSelect>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="price_kgs">Цена, сом</Label>
          <Input id="price_kgs" name="price_kgs" type="number" min={0} defaultValue={service?.price_kgs ?? ""} placeholder="пусто — онлайн-запись закрыта" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="duration_min">Длительность, минут *</Label>
          <Input id="duration_min" name="duration_min" type="number" min={5} max={720} required defaultValue={service?.duration_min ?? 60} />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="short_description">Краткое описание (для карточки)</Label>
        <Textarea id="short_description" name="short_description" rows={2} maxLength={300} defaultValue={service?.short_description ?? ""} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="description">Подробное описание</Label>
        <Textarea id="description" name="description" rows={6} defaultValue={service?.description ?? ""} />
      </div>
      <ImageField name="image" label="Фотография процедуры" current={service?.image_path} />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="sort_order">Порядок</Label>
          <Input id="sort_order" name="sort_order" type="number" defaultValue={service?.sort_order ?? 0} />
        </div>
        <label className="flex items-center gap-2 text-sm sm:pt-6">
          <input type="checkbox" name="is_active" defaultChecked={service?.is_active ?? true} className="size-4 accent-[#c9a45c]" /> Активна (видна на сайте)
        </label>
      </div>
      <SubmitButton>{service ? "Сохранить услугу" : "Создать услугу"}</SubmitButton>
    </ActionForm>
  );
}
