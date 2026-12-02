"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { ActionError, audit, ensure, runAdminAction } from "@/features/admin/guard";
import { checkbox, file, firstIssue, lines, optionalInt, requiredInt, slugify, slugSchema, text } from "@/features/admin/form-data";
import { resolveImageField } from "@/features/admin/images";
import { CACHE_TAGS } from "@/features/content/tags";
import { adminHref } from "@/lib/admin-path";
import { CATEGORIES } from "@/lib/constants";
import { fail, ok, type ActionResult } from "@/lib/errors";
import { STORAGE_BUCKETS } from "@/lib/storage";
import { MAX_QR_BYTES, removeStoredFile, uploadImage } from "@/lib/upload";
import type { ApplicationStatus, WorkCategory } from "@/types/database";

type State = ActionResult<{ id: string }> | null;
type VoidState = ActionResult | null;

// ============================================================================
// Курсы и заявки
// ============================================================================

const courseSchema = z.object({
  title: z.string({ error: "Укажите название" }).min(2, "Укажите название").max(160),
  slug: slugSchema,
  short_description: z.string().max(400).nullable(),
  description: z.string().max(8000).nullable(),
  program: z.array(z.string().max(300)).max(60),
  duration_text: z.string().max(120).nullable(),
  price_kgs: optionalInt(0, 100_000_000),
  format: z.string().max(120).nullable(),
  certificate_info: z.string().max(1000).nullable(),
  sort_order: optionalInt(-1000, 100000),
});

export async function saveCourseAction(_prev: State, fd: FormData): Promise<ActionResult<{ id: string }>> {
  const id = text(fd, "id");
  const title = text(fd, "title");
  const parsed = courseSchema.safeParse({
    title,
    slug: text(fd, "slug") ?? (title ? slugify(title) : null),
    short_description: text(fd, "short_description"),
    description: text(fd, "description"),
    program: lines(fd, "program"),
    duration_text: text(fd, "duration_text"),
    price_kgs: text(fd, "price_kgs"),
    format: text(fd, "format"),
    certificate_info: text(fd, "certificate_info"),
    sort_order: text(fd, "sort_order"),
  });
  if (!parsed.success) return fail(firstIssue(parsed.error));
  if (id && !z.uuid().safeParse(id).success) return fail("Некорректный курс");

  const result = await runAdminAction(
    async ({ supabase }) => {
      const current = id ? ensure(await supabase.from("courses").select("image_path").eq("id", id).single(), "Курс не найден").data : null;
      const image = await resolveImageField(supabase, fd, "image", current?.image_path ?? null, { folder: "courses" });
      const row = { ...parsed.data, sort_order: parsed.data.sort_order ?? 0, is_active: checkbox(fd, "is_active"), image_path: image.path };
      try {
        const saved = id
          ? ensure(await supabase.from("courses").update(row).eq("id", id).select("id").single(), "Не удалось сохранить курс")
          : ensure(await supabase.from("courses").insert(row).select("id").single(), "Не удалось создать курс");
        await image.cleanup();
        await audit(supabase, id ? "course_updated" : "course_created", "course", saved.data!.id, { title: row.title, price_kgs: row.price_kgs });
        return ok({ id: saved.data!.id }, id ? "Курс сохранён" : "Курс создан");
      } catch (error) {
        await image.rollback();
        throw error;
      }
    },
    { tags: [CACHE_TAGS.courses] },
  );
  if (result.ok && !id) redirect(adminHref(`/courses/${result.data.id}`));
  return result;
}

export async function deleteCourseAction(id: string): Promise<ActionResult> {
  if (!z.uuid().safeParse(id).success) return fail("Некорректный курс");
  const result = await runAdminAction(
    async ({ supabase }) => {
      const current = ensure(await supabase.from("courses").select("title, image_path").eq("id", id).single(), "Курс не найден").data!;
      ensure(await supabase.from("courses").delete().eq("id", id), "Не удалось удалить курс");
      await removeStoredFile(supabase, STORAGE_BUCKETS.media, current.image_path);
      await audit(supabase, "course_deleted", "course", id, { title: current.title });
      return ok(undefined, "Курс удалён");
    },
    { tags: [CACHE_TAGS.courses] },
  );
  if (result.ok) redirect(adminHref("/courses"));
  return result;
}

const applicationSchema = z.object({
  id: z.uuid(),
  status: z.enum(["new", "contacted", "enrolled", "rejected", "archived"]),
  admin_note: z.string().max(2000).nullable(),
});

export async function updateApplicationAction(_prev: VoidState, fd: FormData): Promise<ActionResult> {
  const parsed = applicationSchema.safeParse({ id: text(fd, "id"), status: text(fd, "status"), admin_note: text(fd, "admin_note") });
  if (!parsed.success) return fail(firstIssue(parsed.error));
  return runAdminAction(async ({ supabase }) => {
    ensure(
      await supabase
        .from("course_applications")
        .update({ status: parsed.data.status as ApplicationStatus, admin_note: parsed.data.admin_note })
        .eq("id", parsed.data.id),
      "Не удалось обновить заявку",
    );
    await audit(supabase, "application_updated", "course_application", parsed.data.id, { status: parsed.data.status });
    return ok(undefined, "Заявка обновлена");
  });
}

export async function deleteApplicationAction(id: string): Promise<ActionResult> {
  if (!z.uuid().safeParse(id).success) return fail("Некорректная заявка");
  return runAdminAction(async ({ supabase }) => {
    ensure(await supabase.from("course_applications").delete().eq("id", id), "Не удалось удалить заявку");
    await audit(supabase, "application_deleted", "course_application", id);
    return ok(undefined, "Заявка удалена");
  });
}

// ============================================================================
// Галерея
// ============================================================================

const galleryMetaSchema = z
  .object({
    section: z.enum(["works", "education"]),
    category: z.enum(CATEGORIES as [WorkCategory, ...WorkCategory[]]).nullable(),
    title: z.string().max(160).nullable(),
    description: z.string().max(1000).nullable(),
    sort_order: optionalInt(-1000, 100000),
  })
  .refine((v) => v.section !== "works" || v.category !== null, "Для работ выберите категорию");

export async function addGalleryItemAction(_prev: State, fd: FormData): Promise<ActionResult<{ id: string }>> {
  const parsed = galleryMetaSchema.safeParse({
    section: text(fd, "section") ?? "works",
    category: text(fd, "category"),
    title: text(fd, "title"),
    description: text(fd, "description"),
    sort_order: text(fd, "sort_order"),
  });
  if (!parsed.success) return fail(firstIssue(parsed.error));
  if (!file(fd, "image")) return fail("Выберите фотографию");

  return runAdminAction(
    async ({ supabase }) => {
      const image = await resolveImageField(supabase, fd, "image", null, { folder: "gallery" });
      const before = await resolveImageField(supabase, fd, "before_image", null, { folder: "gallery" });
      try {
        const saved = ensure(
          await supabase
            .from("gallery")
            .insert({
              ...parsed.data,
              sort_order: parsed.data.sort_order ?? 0,
              image_path: image.path!,
              before_image_path: before.path,
              is_published: checkbox(fd, "is_published"),
            })
            .select("id")
            .single(),
          "Не удалось добавить фото",
        );
        await audit(supabase, "gallery_added", "gallery", saved.data!.id);
        return ok({ id: saved.data!.id }, "Фото добавлено");
      } catch (error) {
        await image.rollback();
        await before.rollback();
        throw error;
      }
    },
    { tags: [CACHE_TAGS.gallery] },
  );
}

export async function updateGalleryItemAction(_prev: State, fd: FormData): Promise<ActionResult<{ id: string }>> {
  const id = text(fd, "id");
  if (!id || !z.uuid().safeParse(id).success) return fail("Некорректное фото");
  const parsed = galleryMetaSchema.safeParse({
    section: text(fd, "section") ?? "works",
    category: text(fd, "category"),
    title: text(fd, "title"),
    description: text(fd, "description"),
    sort_order: text(fd, "sort_order"),
  });
  if (!parsed.success) return fail(firstIssue(parsed.error));

  return runAdminAction(
    async ({ supabase }) => {
      const current = ensure(await supabase.from("gallery").select("image_path, before_image_path").eq("id", id).single(), "Фото не найдено").data!;
      const before = await resolveImageField(supabase, fd, "before_image", current.before_image_path, { folder: "gallery" });
      try {
        ensure(
          await supabase
            .from("gallery")
            .update({
              ...parsed.data,
              sort_order: parsed.data.sort_order ?? 0,
              before_image_path: before.path,
              is_published: checkbox(fd, "is_published"),
            })
            .eq("id", id),
          "Не удалось сохранить",
        );
        await before.cleanup();
        return ok({ id }, "Сохранено");
      } catch (error) {
        await before.rollback();
        throw error;
      }
    },
    { tags: [CACHE_TAGS.gallery] },
  );
}

export async function deleteGalleryItemAction(id: string): Promise<ActionResult> {
  if (!z.uuid().safeParse(id).success) return fail("Некорректное фото");
  return runAdminAction(
    async ({ supabase }) => {
      const current = ensure(await supabase.from("gallery").select("image_path, before_image_path").eq("id", id).single(), "Фото не найдено").data!;
      ensure(await supabase.from("gallery").delete().eq("id", id), "Не удалось удалить фото");
      await removeStoredFile(supabase, STORAGE_BUCKETS.media, current.image_path);
      await removeStoredFile(supabase, STORAGE_BUCKETS.media, current.before_image_path);
      await audit(supabase, "gallery_deleted", "gallery", id);
      return ok(undefined, "Фото удалено");
    },
    { tags: [CACHE_TAGS.gallery] },
  );
}

// ============================================================================
// Отзывы
// ============================================================================

const reviewSchema = z.object({
  source: z.enum(["salon", "education"]),
  author_name: z.string({ error: "Укажите имя" }).min(1, "Укажите имя").max(100),
  text: z.string({ error: "Введите текст отзыва" }).min(1, "Введите текст отзыва").max(3000),
  rating: requiredInt(1, 5),
  review_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Укажите дату"),
});

export async function saveReviewAction(_prev: State, fd: FormData): Promise<ActionResult<{ id: string }>> {
  const id = text(fd, "id");
  const parsed = reviewSchema.safeParse({
    source: text(fd, "source") ?? "salon",
    author_name: text(fd, "author_name"),
    text: text(fd, "text"),
    rating: text(fd, "rating"),
    review_date: text(fd, "review_date"),
  });
  if (!parsed.success) return fail(firstIssue(parsed.error));
  if (id && !z.uuid().safeParse(id).success) return fail("Некорректный отзыв");

  return runAdminAction(
    async ({ supabase }) => {
      const current = id ? ensure(await supabase.from("reviews").select("avatar_path").eq("id", id).single(), "Отзыв не найден").data : null;
      const avatar = await resolveImageField(supabase, fd, "avatar", current?.avatar_path ?? null, { folder: "reviews" });
      const row = { ...parsed.data, avatar_path: avatar.path, is_published: checkbox(fd, "is_published") };
      try {
        const saved = id
          ? ensure(await supabase.from("reviews").update(row).eq("id", id).select("id").single(), "Не удалось сохранить отзыв")
          : ensure(await supabase.from("reviews").insert(row).select("id").single(), "Не удалось добавить отзыв");
        await avatar.cleanup();
        await audit(supabase, id ? "review_updated" : "review_created", "review", saved.data!.id, { published: row.is_published });
        return ok({ id: saved.data!.id }, id ? "Отзыв сохранён" : "Отзыв добавлен");
      } catch (error) {
        await avatar.rollback();
        throw error;
      }
    },
    { tags: [CACHE_TAGS.reviews] },
  );
}

export async function setReviewPublishedAction(id: string, published: boolean): Promise<ActionResult> {
  if (!z.uuid().safeParse(id).success) return fail("Некорректный отзыв");
  return runAdminAction(
    async ({ supabase }) => {
      ensure(await supabase.from("reviews").update({ is_published: published }).eq("id", id), "Не удалось обновить отзыв");
      await audit(supabase, published ? "review_published" : "review_hidden", "review", id);
      return ok(undefined, published ? "Отзыв опубликован" : "Отзыв скрыт");
    },
    { tags: [CACHE_TAGS.reviews] },
  );
}

export async function deleteReviewAction(id: string): Promise<ActionResult> {
  if (!z.uuid().safeParse(id).success) return fail("Некорректный отзыв");
  return runAdminAction(
    async ({ supabase }) => {
      const current = ensure(await supabase.from("reviews").select("avatar_path").eq("id", id).single(), "Отзыв не найден").data!;
      ensure(await supabase.from("reviews").delete().eq("id", id), "Не удалось удалить отзыв");
      await removeStoredFile(supabase, STORAGE_BUCKETS.media, current.avatar_path);
      await audit(supabase, "review_deleted", "review", id);
      return ok(undefined, "Отзыв удалён");
    },
    { tags: [CACHE_TAGS.reviews] },
  );
}

// ============================================================================
// Настройки сайта
// ============================================================================

const urlOrNull = z
  .string()
  .nullable()
  .refine((v) => v === null || /^https:\/\/[^\s]+$/.test(v), "Ссылка должна начинаться с https://");

const siteSettingsSchema = z.object({
  studio_name: z.string().min(2).max(120),
  tagline: z.string().max(200).nullable(),
  description: z.string().max(1000).nullable(),
  hero_title: z.string().max(120).nullable(),
  hero_subtitle: z.string().max(400).nullable(),
  phone: z.string().max(40).nullable(),
  whatsapp: z.string().max(40).nullable(),
  instagram: z.string().max(200).nullable(),
  telegram: z.string().max(200).nullable(),
  address: z.string().max(300).nullable(),
  map_embed_url: urlOrNull,
  map_link: urlOrNull,
  working_hours_text: z.string().max(500).nullable(),
  owner_name: z.string().max(120).nullable(),
  owner_bio: z.string().max(5000).nullable(),
  owner_experience: z.string().max(300).nullable(),
  owner_achievements: z.array(z.string().max(300)).max(40),
  owner_education: z.array(z.string().max(300)).max(40),
  studio_history: z.string().max(5000).nullable(),
  education_hero_title: z.string().max(160).nullable(),
  education_hero_subtitle: z.string().max(400).nullable(),
  education_teacher_text: z.string().max(5000).nullable(),
  education_benefits: z.array(z.string().max(300)).max(30),
  education_faq: z.array(z.object({ q: z.string().max(300), a: z.string().max(2000) })).max(40),
});

/** FAQ в textarea: блоки, разделённые пустой строкой; первая строка — вопрос, остальные — ответ */
function parseFaq(value: string | null): { q: string; a: string }[] {
  if (!value) return [];
  return value
    .split(/\r?\n\s*\r?\n/)
    .map((block) => block.split(/\r?\n/).map((l) => l.trim()).filter(Boolean))
    .filter((parts) => parts.length >= 2)
    .map(([q, ...a]) => ({ q, a: a.join("\n") }));
}

export async function saveSiteSettingsAction(_prev: VoidState, fd: FormData): Promise<ActionResult> {
  const parsed = siteSettingsSchema.safeParse({
    studio_name: text(fd, "studio_name") ?? "Мээрим Айтиева",
    tagline: text(fd, "tagline"),
    description: text(fd, "description"),
    hero_title: text(fd, "hero_title"),
    hero_subtitle: text(fd, "hero_subtitle"),
    phone: text(fd, "phone"),
    whatsapp: text(fd, "whatsapp"),
    instagram: text(fd, "instagram"),
    telegram: text(fd, "telegram"),
    address: text(fd, "address"),
    map_embed_url: text(fd, "map_embed_url"),
    map_link: text(fd, "map_link"),
    working_hours_text: text(fd, "working_hours_text"),
    owner_name: text(fd, "owner_name"),
    owner_bio: text(fd, "owner_bio"),
    owner_experience: text(fd, "owner_experience"),
    owner_achievements: lines(fd, "owner_achievements"),
    owner_education: lines(fd, "owner_education"),
    studio_history: text(fd, "studio_history"),
    education_hero_title: text(fd, "education_hero_title"),
    education_hero_subtitle: text(fd, "education_hero_subtitle"),
    education_teacher_text: text(fd, "education_teacher_text"),
    education_benefits: lines(fd, "education_benefits"),
    education_faq: parseFaq(text(fd, "education_faq")),
  });
  if (!parsed.success) return fail(firstIssue(parsed.error));

  return runAdminAction(
    async ({ supabase }) => {
      const current = ensure(
        await supabase.from("site_settings").select("hero_image_path, owner_photo_path, education_hero_image_path").single(),
        "Настройки не найдены",
      ).data!;
      const hero = await resolveImageField(supabase, fd, "hero_image", current.hero_image_path, { folder: "site" });
      const owner = await resolveImageField(supabase, fd, "owner_photo", current.owner_photo_path, { folder: "site" });
      const edu = await resolveImageField(supabase, fd, "education_hero_image", current.education_hero_image_path, { folder: "site" });
      try {
        ensure(
          await supabase
            .from("site_settings")
            .update({
              ...parsed.data,
              hero_image_path: hero.path,
              owner_photo_path: owner.path,
              education_hero_image_path: edu.path,
            })
            .eq("id", true),
          "Не удалось сохранить настройки",
        );
      } catch (error) {
        await Promise.all([hero.rollback(), owner.rollback(), edu.rollback()]);
        throw error;
      }
      await Promise.all([hero.cleanup(), owner.cleanup(), edu.cleanup()]);
      await audit(supabase, "site_settings_updated", "site_settings", "1");
      return ok(undefined, "Настройки сайта сохранены");
    },
    { tags: [CACHE_TAGS.siteSettings] },
  );
}

// ============================================================================
// Оплата: QR-код MBANK и параметры
// ============================================================================

export async function uploadQrAction(_prev: VoidState, fd: FormData): Promise<ActionResult> {
  const upload = file(fd, "qr");
  if (!upload) return fail("Выберите изображение QR-кода");
  return runAdminAction(async ({ supabase }) => {
    const current = ensure(await supabase.from("payment_settings").select("active_qr_path").single(), "Настройки оплаты не найдены").data!;
    const result = await uploadImage(supabase, upload, { bucket: STORAGE_BUCKETS.paymentQr, folder: "mbank", maxBytes: MAX_QR_BYTES });
    if (!result.ok) throw new ActionError(result.error);
    try {
      ensure(
        await supabase
          .from("payment_settings")
          .update({ active_qr_path: result.path, qr_updated_at: new Date().toISOString() })
          .eq("id", true),
        "Не удалось сохранить QR-код",
      );
    } catch (error) {
      await removeStoredFile(supabase, STORAGE_BUCKETS.paymentQr, result.path);
      throw error;
    }
    await removeStoredFile(supabase, STORAGE_BUCKETS.paymentQr, current.active_qr_path);
    await audit(supabase, current.active_qr_path ? "payment_qr_replaced" : "payment_qr_uploaded", "payment_settings", "1");
    return ok(undefined, current.active_qr_path ? "QR-код заменён" : "QR-код загружен");
  });
}

export async function removeQrAction(): Promise<ActionResult> {
  return runAdminAction(async ({ supabase }) => {
    const current = ensure(await supabase.from("payment_settings").select("active_qr_path").single(), "Настройки оплаты не найдены").data!;
    ensure(
      await supabase.from("payment_settings").update({ active_qr_path: null, qr_updated_at: new Date().toISOString() }).eq("id", true),
      "Не удалось удалить QR-код",
    );
    await removeStoredFile(supabase, STORAGE_BUCKETS.paymentQr, current.active_qr_path);
    await audit(supabase, "payment_qr_removed", "payment_settings", "1");
    return ok(undefined, "QR-код удалён. Клиенты увидят сообщение «оплата временно недоступна».");
  });
}

const paymentSettingsSchema = z.object({
  hold_minutes: requiredInt(5, 1440),
  recipient_name: z.string().max(120).nullable(),
  instructions: z.string().max(2000).nullable(),
});

export async function savePaymentSettingsAction(_prev: VoidState, fd: FormData): Promise<ActionResult> {
  const parsed = paymentSettingsSchema.safeParse({
    hold_minutes: text(fd, "hold_minutes"),
    recipient_name: text(fd, "recipient_name"),
    instructions: text(fd, "instructions"),
  });
  if (!parsed.success) return fail(firstIssue(parsed.error));
  return runAdminAction(async ({ supabase }) => {
    ensure(await supabase.from("payment_settings").update(parsed.data).eq("id", true), "Не удалось сохранить");
    await audit(supabase, "payment_settings_updated", "payment_settings", "1", parsed.data);
    return ok(undefined, "Настройки оплаты сохранены");
  });
}

const bookingSettingsSchema = z.object({
  slot_step_min: z.coerce.number().int().refine((v) => [10, 15, 20, 30, 60].includes(v), "Шаг: 10, 15, 20, 30 или 60 минут"),
  buffer_min: requiredInt(0, 120),
  min_lead_minutes: requiredInt(0, 10080),
  max_days_ahead: requiredInt(1, 365),
  max_active_per_phone: requiredInt(1, 20),
});

export async function saveBookingSettingsAction(_prev: VoidState, fd: FormData): Promise<ActionResult> {
  const parsed = bookingSettingsSchema.safeParse({
    slot_step_min: text(fd, "slot_step_min"),
    buffer_min: text(fd, "buffer_min"),
    min_lead_minutes: text(fd, "min_lead_minutes"),
    max_days_ahead: text(fd, "max_days_ahead"),
    max_active_per_phone: text(fd, "max_active_per_phone"),
  });
  if (!parsed.success) return fail(firstIssue(parsed.error));
  return runAdminAction(
    async ({ supabase }) => {
      ensure(await supabase.from("booking_settings").update(parsed.data).eq("id", true), "Не удалось сохранить");
      await audit(supabase, "booking_settings_updated", "booking_settings", "1", parsed.data);
      return ok(undefined, "Параметры записи сохранены");
    },
    { tags: [CACHE_TAGS.services] },
  );
}

// ============================================================================
// Клиенты
// ============================================================================

export async function updateClientNotesAction(_prev: VoidState, fd: FormData): Promise<ActionResult> {
  const parsed = z.object({ id: z.uuid(), notes: z.string().max(2000).nullable() }).safeParse({ id: text(fd, "id"), notes: text(fd, "notes") });
  if (!parsed.success) return fail(firstIssue(parsed.error));
  return runAdminAction(async ({ supabase }) => {
    ensure(await supabase.from("clients").update({ notes: parsed.data.notes }).eq("id", parsed.data.id), "Не удалось сохранить");
    return ok(undefined, "Заметка сохранена");
  });
}
