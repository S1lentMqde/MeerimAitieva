"use server";

import { after } from "next/server";
import { z } from "zod";
import { createHoldSchema, bookingTokenSchema, datesQuerySchema, slotsQuerySchema } from "@/features/booking/schemas";
import { fail, failFromDb, ok, type ActionResult } from "@/lib/errors";
import { RATE_LIMITS, checkRateLimit } from "@/lib/rate-limit";
import { getClientIp } from "@/lib/request";
import { createPublicClient } from "@/lib/supabase/public";
import { createServiceClient } from "@/lib/supabase/service";
import { dispatchNotificationsSafely } from "@/lib/telegram/dispatcher";
import type { Slot } from "@/types/database";

const TOO_MANY = "Слишком много запросов. Подождите немного и попробуйте снова.";

/** Свободные даты мастера для услуги в диапазоне (не более ~2 месяцев). */
export async function fetchAvailableDates(input: z.input<typeof datesQuerySchema>): Promise<ActionResult<string[]>> {
  const parsed = datesQuerySchema.safeParse(input);
  if (!parsed.success) return fail("Некорректный запрос");
  if (!(await checkRateLimit("slots", await getClientIp(), RATE_LIMITS.slotsPerIp))) return fail(TOO_MANY);

  const { data, error } = await createPublicClient().rpc("get_available_dates", {
    p_master_id: parsed.data.masterId,
    p_service_id: parsed.data.serviceId,
    p_from: parsed.data.from,
    p_to: parsed.data.to,
  });
  if (error) {
    console.error("[booking] dates failed", error);
    return fail("Не удалось загрузить расписание. Попробуйте обновить страницу.");
  }
  return ok(data ?? []);
}

/** Свободное время мастера на дату (с учётом длительности, перерывов и записей). */
export async function fetchAvailableSlots(input: z.input<typeof slotsQuerySchema>): Promise<ActionResult<Slot[]>> {
  const parsed = slotsQuerySchema.safeParse(input);
  if (!parsed.success) return fail("Некорректный запрос");
  if (!(await checkRateLimit("slots", await getClientIp(), RATE_LIMITS.slotsPerIp))) return fail(TOO_MANY);

  const { data, error } = await createPublicClient().rpc("get_available_slots", {
    p_master_id: parsed.data.masterId,
    p_service_id: parsed.data.serviceId,
    p_date: parsed.data.date,
  });
  if (error) {
    console.error("[booking] slots failed", error);
    return fail("Не удалось загрузить свободное время. Попробуйте обновить страницу.");
  }
  return ok(data ?? []);
}

/**
 * Создаёт временную бронь. Цена и длительность определяются в базе;
 * свободность слота проверяется повторно в транзакции под блокировкой
 * и гарантируется ограничением исключения PostgreSQL.
 */
export async function createBookingHold(
  input: z.input<typeof createHoldSchema>,
): Promise<ActionResult<{ token: string; holdExpiresAt: string }>> {
  const parsed = createHoldSchema.safeParse(input);
  if (!parsed.success) {
    return fail("Проверьте введённые данные", z.flattenError(parsed.error).fieldErrors);
  }
  if (parsed.data.website) return fail("Не удалось оформить запись"); // бот заполнил ловушку

  if (!(await checkRateLimit("booking", await getClientIp(), RATE_LIMITS.bookingPerIp))) return fail(TOO_MANY);

  const { data, error } = await createServiceClient().rpc("create_booking_hold", {
    p_master_id: parsed.data.masterId,
    p_service_id: parsed.data.serviceId,
    p_starts_at: parsed.data.startsAt,
    p_client_name: parsed.data.name,
    p_client_phone: parsed.data.phone,
    p_comment: parsed.data.comment || null,
  });

  if (error || !data?.[0]) {
    if (error) console.warn("[booking] hold rejected", error.message);
    return failFromDb(error, "Не удалось оформить запись. Попробуйте ещё раз.");
  }

  after(dispatchNotificationsSafely);
  return ok({ token: data[0].public_token, holdExpiresAt: data[0].hold_expires_at });
}

/**
 * «Я оплатил»: только уведомление администратору. Поступление денег
 * подтверждает администратор вручную после проверки в MBANK.
 */
export type ReportPaymentResult = "reported" | "reported_late" | "already_reported";

export async function reportPayment(token: string): Promise<ActionResult<ReportPaymentResult>> {
  const parsed = bookingTokenSchema.safeParse(token);
  if (!parsed.success) return fail("Запись не найдена");
  if (!(await checkRateLimit("report", await getClientIp(), RATE_LIMITS.reportPaymentPerIp))) return fail(TOO_MANY);

  const { data, error } = await createServiceClient().rpc("report_payment", { p_token: parsed.data });
  if (error) return failFromDb(error);

  if (data === "reported" || data === "reported_late") after(dispatchNotificationsSafely);
  if (data === "reported" || data === "reported_late" || data === "already_reported") return ok(data);
  return fail("Не удалось отправить сообщение об оплате");
}
