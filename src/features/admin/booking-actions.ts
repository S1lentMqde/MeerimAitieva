"use server";

import { after } from "next/server";
import { z } from "zod";
import { ensure, runAdminAction, runAdminRead } from "@/features/admin/guard";
import { dateKeySchema } from "@/features/booking/schemas";
import { fail, ok, type ActionResult } from "@/lib/errors";
import { dispatchNotificationsSafely } from "@/lib/telegram/dispatcher";
import type { Slot } from "@/types/database";

const idSchema = z.uuid();
const reasonSchema = z.string().trim().max(500).optional().nullable();

function notify() {
  after(dispatchNotificationsSafely);
}

export async function confirmPaymentAction(bookingId: string): Promise<ActionResult> {
  if (!idSchema.safeParse(bookingId).success) return fail("Некорректная запись");
  return runAdminAction(async ({ supabase }) => {
    ensure(await supabase.rpc("admin_confirm_payment", { p_booking_id: bookingId }), "Не удалось подтвердить оплату");
    notify();
    return ok(undefined, "Оплата подтверждена, запись подтверждена");
  });
}

export async function rejectPaymentAction(bookingId: string, reason?: string | null): Promise<ActionResult> {
  if (!idSchema.safeParse(bookingId).success || !reasonSchema.safeParse(reason).success) return fail("Некорректные данные");
  return runAdminAction(async ({ supabase }) => {
    ensure(
      await supabase.rpc("admin_reject_payment", { p_booking_id: bookingId, p_reason: reason?.trim() || null }),
      "Не удалось отклонить оплату",
    );
    notify();
    return ok(undefined, "Оплата отклонена, время освобождено");
  });
}

export async function refundPaymentAction(bookingId: string, reason?: string | null): Promise<ActionResult> {
  if (!idSchema.safeParse(bookingId).success || !reasonSchema.safeParse(reason).success) return fail("Некорректные данные");
  return runAdminAction(async ({ supabase }) => {
    ensure(
      await supabase.rpc("admin_refund_payment", { p_booking_id: bookingId, p_reason: reason?.trim() || null }),
      "Не удалось отметить возврат",
    );
    notify();
    return ok(undefined, "Возврат отмечен");
  });
}

export async function cancelBookingAction(bookingId: string, reason?: string | null): Promise<ActionResult> {
  if (!idSchema.safeParse(bookingId).success || !reasonSchema.safeParse(reason).success) return fail("Некорректные данные");
  return runAdminAction(async ({ supabase }) => {
    ensure(
      await supabase.rpc("admin_cancel_booking", { p_booking_id: bookingId, p_reason: reason?.trim() || null }),
      "Не удалось отменить запись",
    );
    notify();
    return ok(undefined, "Запись отменена");
  });
}

export async function setOutcomeAction(bookingId: string, status: "completed" | "no_show"): Promise<ActionResult> {
  if (!idSchema.safeParse(bookingId).success || !["completed", "no_show"].includes(status)) return fail("Некорректные данные");
  return runAdminAction(async ({ supabase }) => {
    ensure(await supabase.rpc("admin_set_booking_outcome", { p_booking_id: bookingId, p_status: status }), "Не удалось обновить статус");
    return ok(undefined, status === "completed" ? "Визит отмечен как состоявшийся" : "Отмечено: клиент не пришёл");
  });
}

const rescheduleSlotsSchema = z.object({ bookingId: z.uuid(), masterId: z.uuid().nullable(), date: dateKeySchema });

export async function getRescheduleSlotsAction(input: z.input<typeof rescheduleSlotsSchema>): Promise<ActionResult<Slot[]>> {
  const parsed = rescheduleSlotsSchema.safeParse(input);
  if (!parsed.success) return fail("Некорректные данные");
  return runAdminRead(async ({ supabase }) => {
    const { data, error } = await supabase.rpc("admin_get_reschedule_slots", {
      p_booking_id: parsed.data.bookingId,
      p_master_id: parsed.data.masterId,
      p_date: parsed.data.date,
    });
    if (error) return fail("Не удалось загрузить свободное время");
    return ok(data ?? []);
  });
}

const rescheduleSchema = z.object({
  bookingId: z.uuid(),
  startsAt: z.iso.datetime({ offset: true }),
  masterId: z.uuid().nullable(),
});

export async function rescheduleBookingAction(input: z.input<typeof rescheduleSchema>): Promise<ActionResult> {
  const parsed = rescheduleSchema.safeParse(input);
  if (!parsed.success) return fail("Некорректные данные");
  return runAdminAction(async ({ supabase }) => {
    ensure(
      await supabase.rpc("admin_reschedule_booking", {
        p_booking_id: parsed.data.bookingId,
        p_new_starts_at: parsed.data.startsAt,
        p_new_master_id: parsed.data.masterId,
      }),
      "Не удалось перенести запись",
    );
    notify();
    return ok(undefined, "Запись перенесена");
  });
}
