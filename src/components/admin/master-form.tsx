import { ActionForm, SubmitButton } from "@/components/admin/action-form";
import { ImageField } from "@/components/admin/image-field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { saveMasterAction } from "@/features/admin/catalog-actions";
import type { MasterRow } from "@/types/database";

export function MasterForm({ master }: { master?: MasterRow }) {
  return (
    <ActionForm action={saveMasterAction} className="space-y-5">
      {master && <input type="hidden" name="id" value={master.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="full_name">Имя *</Label>
          <Input id="full_name" name="full_name" required defaultValue={master?.full_name} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="slug">Адрес страницы (slug)</Label>
          <Input id="slug" name="slug" defaultValue={master?.slug} placeholder="создаётся из имени" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="job_title">Должность</Label>
          <Input id="job_title" name="job_title" defaultValue={master?.job_title ?? ""} placeholder="Мастер перманентного макияжа" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="experience_years">Опыт, лет</Label>
          <Input id="experience_years" name="experience_years" type="number" min={0} max={80} defaultValue={master?.experience_years ?? ""} />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="bio">Описание</Label>
        <Textarea id="bio" name="bio" rows={4} defaultValue={master?.bio ?? ""} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="specializations">Специализации (каждая с новой строки)</Label>
        <Textarea id="specializations" name="specializations" rows={3} defaultValue={master?.specializations.join("\n") ?? ""} />
      </div>
      <ImageField name="photo" label="Фотография" current={master?.photo_path} />
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="sort_order">Порядок</Label>
          <Input id="sort_order" name="sort_order" type="number" defaultValue={master?.sort_order ?? 0} />
        </div>
        <label className="flex items-center gap-2 text-sm sm:pt-6">
          <input type="checkbox" name="is_active" defaultChecked={master?.is_active ?? true} className="size-4 accent-[#c9a45c]" /> Активен (виден на сайте)
        </label>
        <label className="flex items-center gap-2 text-sm sm:pt-6">
          <input type="checkbox" name="accepts_online_booking" defaultChecked={master?.accepts_online_booking ?? true} className="size-4 accent-[#c9a45c]" /> Онлайн-запись открыта
        </label>
      </div>
      <SubmitButton>{master ? "Сохранить профиль" : "Создать мастера"}</SubmitButton>
    </ActionForm>
  );
}
