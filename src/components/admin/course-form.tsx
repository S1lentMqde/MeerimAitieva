import { ActionForm, SubmitButton } from "@/components/admin/action-form";
import { ImageField } from "@/components/admin/image-field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { saveCourseAction } from "@/features/admin/content-actions";
import type { CourseRow } from "@/types/database";

export function CourseForm({ course }: { course?: CourseRow }) {
  return (
    <ActionForm action={saveCourseAction} className="space-y-5">
      {course && <input type="hidden" name="id" value={course.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="title">Название *</Label>
          <Input id="title" name="title" required defaultValue={course?.title} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="slug">Адрес страницы (slug)</Label>
          <Input id="slug" name="slug" defaultValue={course?.slug} placeholder="создаётся из названия" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="price_kgs">Стоимость, сом</Label>
          <Input id="price_kgs" name="price_kgs" type="number" min={0} defaultValue={course?.price_kgs ?? ""} placeholder="пусто — «уточняется»" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="duration_text">Продолжительность</Label>
          <Input id="duration_text" name="duration_text" defaultValue={course?.duration_text ?? ""} placeholder="например, 5 дней" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="format">Формат</Label>
          <Input id="format" name="format" defaultValue={course?.format ?? ""} placeholder="Офлайн, мини-группа" />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="short_description">Краткое описание</Label>
        <Textarea id="short_description" name="short_description" rows={2} defaultValue={course?.short_description ?? ""} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="description">Описание</Label>
        <Textarea id="description" name="description" rows={5} defaultValue={course?.description ?? ""} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="program">Программа (каждый пункт с новой строки)</Label>
        <Textarea id="program" name="program" rows={6} defaultValue={course?.program.join("\n") ?? ""} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="certificate_info">Сертификат</Label>
        <Input id="certificate_info" name="certificate_info" defaultValue={course?.certificate_info ?? ""} />
      </div>
      <ImageField name="image" label="Фотография" current={course?.image_path} />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="sort_order">Порядок</Label>
          <Input id="sort_order" name="sort_order" type="number" defaultValue={course?.sort_order ?? 0} />
        </div>
        <label className="flex items-center gap-2 text-sm sm:pt-6">
          <input type="checkbox" name="is_active" defaultChecked={course?.is_active ?? true} className="size-4 accent-[#c9a45c]" /> Набор открыт (виден на сайте)
        </label>
      </div>
      <SubmitButton>{course ? "Сохранить курс" : "Создать курс"}</SubmitButton>
    </ActionForm>
  );
}
