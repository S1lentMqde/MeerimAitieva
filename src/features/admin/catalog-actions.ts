"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { ActionError, audit, ensure, runAdminAction } from "@/features/admin/guard";
import { checkbox, firstIssue, lines, optionalInt, requiredInt, slugify, slugSchema, text, timeSchema } from "@/features/admin/form-data";
import { resolveImageField } from "@/features/admin/images";
import { CACHE_TAGS } from "@/features/content/tags";
import { adminHref } from "@/lib/admin-path";
import { CATEGORIES } from "@/lib/constants";
import { STORAGE_BUCKETS } from "@/lib/storage";
import { removeStoredFile } from "@/lib/upload";
import { fail, ok, type ActionResult } from "@/lib/errors";
import type { WorkCategory } from "@/types/database";

type State = ActionResult<{ id: string }> | null;

// ============================================================================
// Услуги
// ============================================================================

const serviceSchema = z.object({
  name: z.string({ error: "Укажите название" }).min(2, "Укажите название").max(120),
  slug: slugSchema,
  short_description: z.string().max(300).nullable(),
  description: z.string().max(5000).nullable(),
  price_kgs: optionalInt(0, 10_000_000),
  duration_min: requiredInt(5, 720),
  category: z.enum(CATEGORIES as [WorkCategory, ...WorkCategory[]], { error: "Выберите категорию" }),
  sort_order: optionalInt(-1000, 100000),
});

export async function saveServiceAction(_prev: State, fd: FormData): Promise<ActionResult<{ id: string }>> {
  const id = text(fd, "id");
  const name = text(fd, "name");
  const parsed = serviceSchema.safeParse({
    name,
    slug: text(fd, "slug") ?? (name ? slugify(name) : null),
    short_description: text(fd, "short_description"),
    description: text(fd, "description"),
    price_kgs: text(fd, "price_kgs"),
    duration_min: text(fd, "duration_min"),
    category: text(fd, "category"),
    sort_order: text(fd, "sort_order"),
  });
  if (!parsed.success) return fail(firstIssue(parsed.error));
  if (id && !z.uuid().safeParse(id).success) return fail("Некорректная услуга");

  const result = await runAdminAction(
    async ({ supabase }) => {
      const current = id
        ? ensure(await supabase.from("services").select("image_path").eq("id", id).single(), "Услуга не найдена").data
        : null;
      const image = await resolveImageField(supabase, fd, "image", current?.image_path ?? null, { folder: "services" });
      const row = {
        ...parsed.data,
        sort_order: parsed.data.sort_order ?? 0,
        is_active: checkbox(fd, "is_active"),
        image_path: image.path,
      };
      try {
        const saved = id
          ? ensure(await supabase.from("services").update(row).eq("id", id).select("id").single(), "Не удалось сохранить услугу")
          : ensure(await supabase.from("services").insert(row).select("id").single(), "Не удалось создать услугу");
        await image.cleanup();
        await audit(supabase, id ? "service_updated" : "service_created", "service", saved.data!.id, {
          name: row.name,
          price_kgs: row.price_kgs,
          duration_min: row.duration_min,
        });
        return ok({ id: saved.data!.id }, id ? "Услуга сохранена" : "Услуга создана");
      } catch (error) {
        await image.rollback();
        throw error;
      }
    },
    { tags: [CACHE_TAGS.services, CACHE_TAGS.masters] },
  );
  if (result.ok && !id) redirect(adminHref(`/services/${result.data.id}`));
  return result;
}

export async function deleteServiceAction(id: string): Promise<ActionResult> {
  if (!z.uuid().safeParse(id).success) return fail("Некорректная услуга");
  const result = await runAdminAction(
    async ({ supabase }) => {
      const current = ensure(await supabase.from("services").select("name, image_path").eq("id", id).single(), "Услуга не найдена").data!;
      ensure(await supabase.from("services").delete().eq("id", id), "Не удалось удалить услугу");
      await removeStoredFile(supabase, STORAGE_BUCKETS.media, current.image_path);
      await audit(supabase, "service_deleted", "service", id, { name: current.name });
      return ok(undefined, "Услуга удалена");
    },
    { tags: [CACHE_TAGS.services, CACHE_TAGS.masters] },
  );
  if (result.ok) redirect(adminHref("/services"));
  return result;
}

// ============================================================================
// Мастера
// ============================================================================

const masterSchema = z.object({
  full_name: z.string({ error: "Укажите имя" }).min(2, "Укажите имя").max(120),
  slug: slugSchema,
  job_title: z.string().max(120).nullable(),
  experience_years: optionalInt(0, 80),
  bio: z.string().max(5000).nullable(),
  specializations: z.array(z.string().max(80)).max(20),
  sort_order: optionalInt(-1000, 100000),
});

export async function saveMasterAction(_prev: State, fd: FormData): Promise<ActionResult<{ id: string }>> {
  const id = text(fd, "id");
  const fullName = text(fd, "full_name");
  const parsed = masterSchema.safeParse({
    full_name: fullName,
    slug: text(fd, "slug") ?? (fullName ? slugify(fullName) : null),
    job_title: text(fd, "job_title"),
    experience_years: text(fd, "experience_years"),
    bio: text(fd, "bio"),
    specializations: lines(fd, "specializations"),
    sort_order: text(fd, "sort_order"),
  });
  if (!parsed.success) return fail(firstIssue(parsed.error));
  if (id && !z.uuid().safeParse(id).success) return fail("Некорректный мастер");

  const result = await runAdminAction(
    async ({ supabase }) => {
      const current = id
        ? ensure(await supabase.from("masters").select("photo_path").eq("id", id).single(), "Мастер не найден").data
        : null;
      const photo = await resolveImageField(supabase, fd, "photo", current?.photo_path ?? null, { folder: "masters" });
      const row = {
        ...parsed.data,
        sort_order: parsed.data.sort_order ?? 0,
        is_active: checkbox(fd, "is_active"),
        accepts_online_booking: checkbox(fd, "accepts_online_booking"),
        photo_path: photo.path,
      };
      try {
        const saved = id
          ? ensure(await supabase.from("masters").update(row).eq("id", id).select("id").single(), "Не удалось сохранить мастера")
          : ensure(await supabase.from("masters").insert(row).select("id").single(), "Не удалось создать мастера");
        await photo.cleanup();
        await audit(supabase, id ? "master_updated" : "master_created", "master", saved.data!.id, { name: row.full_name });
        return ok({ id: saved.data!.id }, id ? "Профиль сохранён" : "Мастер создан");
      } catch (error) {
        await photo.rollback();
        throw error;
      }
    },
    { tags: [CACHE_TAGS.masters] },
  );
  if (result.ok && !id) redirect(adminHref(`/masters/${result.data.id}`));
  return result;
}

export async function deleteMasterAction(id: string): Promise<ActionResult> {
  if (!z.uuid().safeParse(id).success) return fail("Некорректный мастер");
  const result = await runAdminAction(
    async ({ supabase }) => {
      const current = ensure(await supabase.from("masters").select("full_name, photo_path").eq("id", id).single(), "Мастер не найден").data!;
      ensure(await supabase.from("masters").delete().eq("id", id), "Не удалось удалить мастера");
      await removeStoredFile(supabase, STORAGE_BUCKETS.media, current.photo_path);
      await audit(supabase, "master_deleted", "master", id, { name: current.full_name });
      return ok(undefined, "Мастер удалён");
    },
    { tags: [CACHE_TAGS.masters] },
  );
  if (result.ok) redirect(adminHref("/masters"));
  return result;
}

/**
 * Назначение услуг мастеру (many-to-many) с индивидуальной ценой и длительностью.
 * Поля формы: service_<id> (checkbox), price_<id>, duration_<id>.
 */
export async function saveMasterServicesAction(_prev: State, fd: FormData): Promise<ActionResult<{ id: string }>> {
  const masterId = text(fd, "master_id");
  if (!masterId || !z.uuid().safeParse(masterId).success) return fail("Некорректный мастер");

  return runAdminAction(
    async ({ supabase }) => {
      const services = ensure(await supabase.from("services").select("id, name"), "Не удалось загрузить услуги").data ?? [];
      const rows: { master_id: string; service_id: string; price_override_kgs: number | null; duration_override_min: number | null }[] = [];
      for (const s of services) {
        if (!checkbox(fd, `service_${s.id}`)) continue;
        const price = optionalInt(0, 10_000_000).safeParse(text(fd, `price_${s.id}`));
        const duration = optionalInt(5, 720).safeParse(text(fd, `duration_${s.id}`));
        if (!price.success) throw new ActionError(`«${s.name}»: цена — целое число от 0`);
        if (!duration.success) throw new ActionError(`«${s.name}»: длительность — от 5 до 720 минут`);
        rows.push({ master_id: masterId, service_id: s.id, price_override_kgs: price.data, duration_override_min: duration.data });
      }

      const keep = rows.map((r) => r.service_id);
      let removal = supabase.from("master_services").delete().eq("master_id", masterId);
      if (keep.length > 0) removal = removal.not("service_id", "in", `(${keep.join(",")})`);
      ensure(await removal, "Не удалось обновить услуги мастера");
      if (rows.length > 0) {
        ensure(await supabase.from("master_services").upsert(rows, { onConflict: "master_id,service_id" }), "Не удалось обновить услуги мастера");
      }
      await audit(supabase, "master_services_updated", "master", masterId, { services: keep });
      return ok({ id: masterId }, "Услуги мастера сохранены");
    },
    { tags: [CACHE_TAGS.masters, CACHE_TAGS.services] },
  );
}

/**
 * Привязка мастеров со стороны услуги: master_<id> (checkbox).
 * Индивидуальные цена/длительность уже привязанных мастеров сохраняются.
 */
export async function saveServiceMastersAction(_prev: State, fd: FormData): Promise<ActionResult<{ id: string }>> {
  const serviceId = text(fd, "service_id");
  if (!serviceId || !z.uuid().safeParse(serviceId).success) return fail("Некорректная услуга");

  return runAdminAction(
    async ({ supabase }) => {
      const masters = ensure(await supabase.from("masters").select("id"), "Не удалось загрузить мастеров").data ?? [];
      const keep = masters.filter((m) => checkbox(fd, `master_${m.id}`)).map((m) => m.id);

      let removal = supabase.from("master_services").delete().eq("service_id", serviceId);
      if (keep.length > 0) removal = removal.not("master_id", "in", `(${keep.join(",")})`);
      ensure(await removal, "Не удалось обновить мастеров услуги");
      if (keep.length > 0) {
        ensure(
          await supabase
            .from("master_services")
            .upsert(keep.map((masterId) => ({ master_id: masterId, service_id: serviceId })), {
              onConflict: "master_id,service_id",
              ignoreDuplicates: true,
            }),
          "Не удалось обновить мастеров услуги",
        );
      }
      await audit(supabase, "service_masters_updated", "service", serviceId, { masters: keep });
      return ok({ id: serviceId }, "Мастера услуги сохранены");
    },
    { tags: [CACHE_TAGS.masters, CACHE_TAGS.services] },
  );
}

/** Регулярный график: для каждого дня недели — рабочий/выходной и часы */
export async function saveWorkingHoursAction(_prev: State, fd: FormData): Promise<ActionResult<{ id: string }>> {
  const masterId = text(fd, "master_id");
  if (!masterId || !z.uuid().safeParse(masterId).success) return fail("Некорректный мастер");

  const rows: { master_id: string; weekday: number; start_time: string; end_time: string }[] = [];
  for (let day = 1; day <= 7; day++) {
    if (!checkbox(fd, `day_${day}`)) continue;
    const start = timeSchema.safeParse(text(fd, `start_${day}`));
    const end = timeSchema.safeParse(text(fd, `end_${day}`));
    if (!start.success || !end.success) return fail("Укажите время начала и окончания для рабочих дней");
    if (start.data >= end.data) return fail("Начало рабочего дня должно быть раньше окончания");
    rows.push({ master_id: masterId, weekday: day, start_time: start.data, end_time: end.data });
  }

  return runAdminAction(async ({ supabase }) => {
    ensure(await supabase.from("master_working_hours").delete().eq("master_id", masterId), "Не удалось сохранить график");
    if (rows.length > 0) ensure(await supabase.from("master_working_hours").insert(rows), "Не удалось сохранить график");
    await audit(supabase, "working_hours_updated", "master", masterId, { days: rows.map((r) => r.weekday) });
    return ok({ id: masterId }, "График сохранён");
  });
}

const breakSchema = z
  .object({
    master_id: z.uuid(),
    mode: z.enum(["weekly", "date"]),
    weekday: z.coerce.number().int().min(1).max(7).nullable(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
    start_time: timeSchema,
    end_time: timeSchema,
    label: z.string().max(100).nullable(),
  })
  .refine((v) => v.start_time < v.end_time, "Начало перерыва должно быть раньше окончания")
  .refine((v) => (v.mode === "weekly" ? v.weekday !== null : v.date !== null), "Выберите день недели или дату");

export async function addBreakAction(_prev: State, fd: FormData): Promise<ActionResult<{ id: string }>> {
  const mode = text(fd, "mode");
  const parsed = breakSchema.safeParse({
    master_id: text(fd, "master_id"),
    mode,
    weekday: mode === "weekly" ? text(fd, "weekday") : null,
    date: mode === "date" ? text(fd, "date") : null,
    start_time: text(fd, "start_time"),
    end_time: text(fd, "end_time"),
    label: text(fd, "label"),
  });
  if (!parsed.success) return fail(firstIssue(parsed.error));
  const { master_id, weekday, date, start_time, end_time, label } = parsed.data;
  const row = { master_id, weekday, date, start_time, end_time, label };

  return runAdminAction(async ({ supabase }) => {
    const saved = ensure(await supabase.from("master_breaks").insert(row).select("id").single(), "Не удалось добавить перерыв");
    await audit(supabase, "break_added", "master", row.master_id, row);
    return ok({ id: saved.data!.id }, "Перерыв добавлен");
  });
}

export async function deleteBreakAction(id: string): Promise<ActionResult> {
  if (!z.uuid().safeParse(id).success) return fail("Некорректный перерыв");
  return runAdminAction(async ({ supabase }) => {
    ensure(await supabase.from("master_breaks").delete().eq("id", id), "Не удалось удалить перерыв");
    return ok(undefined, "Перерыв удалён");
  });
}

const timeOffSchema = z
  .object({
    master_id: z.uuid(),
    kind: z.enum(["vacation", "day_off", "closed", "custom_hours"]),
    start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Укажите дату начала"),
    end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Укажите дату окончания"),
    start_time: timeSchema.nullable(),
    end_time: timeSchema.nullable(),
    note: z.string().max(300).nullable(),
  })
  .refine((v) => v.end_date >= v.start_date, "Дата окончания раньше даты начала")
  .refine((v) => (v.start_time === null) === (v.end_time === null), "Укажите и начало, и окончание времени")
  .refine((v) => v.start_time === null || (v.end_time !== null && v.start_time < v.end_time), "Начало должно быть раньше окончания")
  .refine((v) => v.kind !== "custom_hours" || (v.start_time !== null && v.start_date === v.end_date), "Особые часы задаются на одну дату с указанием времени")
  .refine((v) => !["vacation", "day_off"].includes(v.kind) || v.start_time === null, "Отпуск и выходной — на весь день");

export async function addTimeOffAction(_prev: State, fd: FormData): Promise<ActionResult<{ id: string }>> {
  const kind = text(fd, "kind");
  const startDate = text(fd, "start_date");
  const parsed = timeOffSchema.safeParse({
    master_id: text(fd, "master_id"),
    kind,
    start_date: startDate,
    end_date: kind === "custom_hours" ? startDate : (text(fd, "end_date") ?? startDate),
    start_time: kind === "vacation" || kind === "day_off" ? null : text(fd, "start_time"),
    end_time: kind === "vacation" || kind === "day_off" ? null : text(fd, "end_time"),
    note: text(fd, "note"),
  });
  if (!parsed.success) return fail(firstIssue(parsed.error));

  return runAdminAction(async ({ supabase }) => {
    const saved = ensure(await supabase.from("master_time_off").insert(parsed.data).select("id").single(), "Не удалось сохранить");
    await audit(supabase, "time_off_added", "master", parsed.data.master_id, parsed.data);
    return ok({ id: saved.data!.id }, "Исключение в расписании добавлено");
  });
}

export async function deleteTimeOffAction(id: string): Promise<ActionResult> {
  if (!z.uuid().safeParse(id).success) return fail("Некорректная запись");
  return runAdminAction(async ({ supabase }) => {
    ensure(await supabase.from("master_time_off").delete().eq("id", id), "Не удалось удалить");
    return ok(undefined, "Удалено");
  });
}
