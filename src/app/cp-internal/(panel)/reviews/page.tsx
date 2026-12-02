import type { Metadata } from "next";
import { ActionButton } from "@/components/admin/action-button";
import { ActionForm, SubmitButton } from "@/components/admin/action-form";
import { Pill } from "@/components/admin/badges";
import { ImageField } from "@/components/admin/image-field";
import { AdminCard, AdminPageHeader } from "@/components/admin/page-header";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { deleteReviewAction, saveReviewAction, setReviewPublishedAction } from "@/features/admin/content-actions";
import { getAdminReviews } from "@/features/admin/queries";
import { formatDate, todayKey } from "@/lib/datetime";
import type { ReviewRow } from "@/types/database";

export const metadata: Metadata = { title: "Отзывы" };

function ReviewForm({ review }: { review?: ReviewRow }) {
  return (
    <ActionForm action={saveReviewAction} resetOnSuccess={!review} className="space-y-3">
      {review && <input type="hidden" name="id" value={review.id} />}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label>Имя клиента *</Label>
          <Input name="author_name" required defaultValue={review?.author_name} />
        </div>
        <div className="space-y-1.5">
          <Label>Оценка *</Label>
          <NativeSelect name="rating" defaultValue={String(review?.rating ?? 5)}>
            {[5, 4, 3, 2, 1].map((r) => <option key={r} value={r}>{"★".repeat(r)}</option>)}
          </NativeSelect>
        </div>
        <div className="space-y-1.5">
          <Label>Дата отзыва *</Label>
          <Input name="review_date" type="date" required defaultValue={review?.review_date ?? todayKey()} />
        </div>
        <div className="space-y-1.5">
          <Label>Раздел</Label>
          <NativeSelect name="source" defaultValue={review?.source ?? "salon"}>
            <option value="salon">Отзыв клиента студии</option>
            <option value="education">Отзыв ученика</option>
          </NativeSelect>
        </div>
      </div>
      <div className="space-y-1.5">
        <Label>Текст *</Label>
        <Textarea name="text" required rows={4} defaultValue={review?.text} />
      </div>
      <ImageField name="avatar" label="Фото / аватар" current={review?.avatar_path} />
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="is_published" defaultChecked={review?.is_published ?? false} className="size-4 accent-[#c9a45c]" /> Опубликовать
      </label>
      <SubmitButton variant={review ? "outline" : "gold"}>{review ? "Сохранить" : "Добавить отзыв"}</SubmitButton>
    </ActionForm>
  );
}

export default async function AdminReviewsPage() {
  const reviews = await getAdminReviews();
  return (
    <>
      <AdminPageHeader title="Отзывы" description="Публикуйте только реальные отзывы клиентов, полученные с их согласия" />
      <div className="grid gap-6 xl:grid-cols-[1fr_400px]">
        <div className="space-y-4">
          {reviews.length === 0 && <p className="rounded-xl border border-dashed border-border p-8 text-center text-muted-foreground">Отзывов пока нет.</p>}
          {reviews.map((r) => (
            <AdminCard key={r.id}>
              <div className="mb-4 flex flex-wrap items-center gap-2">
                {r.is_published ? <Pill tone="success">Опубликован</Pill> : <Pill tone="pending">На модерации</Pill>}
                <Pill tone="neutral">{r.source === "salon" ? "Студия" : "Обучение"}</Pill>
                <span className="text-xs text-muted-foreground">{formatDate(r.review_date)}</span>
                <span className="ml-auto flex gap-2">
                  <ActionButton action={setReviewPublishedAction.bind(null, r.id, !r.is_published)} size="sm">
                    {r.is_published ? "Скрыть" : "Опубликовать"}
                  </ActionButton>
                  <ActionButton action={deleteReviewAction.bind(null, r.id)} variant="ghost" size="sm" confirm={{ title: "Удалить отзыв?", confirmLabel: "Удалить" }}>
                    Удалить
                  </ActionButton>
                </span>
              </div>
              <details>
                <summary className="cursor-pointer text-sm">
                  <span className="text-foreground">{r.author_name}</span> <span className="text-gold">{"★".repeat(r.rating)}</span>
                  <span className="mt-1 block line-clamp-2 text-muted-foreground">{r.text}</span>
                </summary>
                <div className="mt-4"><ReviewForm review={r} /></div>
              </details>
            </AdminCard>
          ))}
        </div>
        <AdminCard title="Добавить отзыв" className="self-start">
          <ReviewForm />
        </AdminCard>
      </div>
    </>
  );
}
