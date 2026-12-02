"use server";

import { after } from "next/server";
import { z } from "zod";
import { courseApplicationSchema, type CourseApplicationInput } from "@/features/courses/schemas";
import { fail, failFromDb, ok, type ActionResult } from "@/lib/errors";
import { RATE_LIMITS, checkRateLimit } from "@/lib/rate-limit";
import { getClientIp } from "@/lib/request";
import { createServiceClient } from "@/lib/supabase/service";
import { dispatchNotificationsSafely } from "@/lib/telegram/dispatcher";

/** Заявка на обучение: сохраняется в базе, администратор получает уведомление в Telegram. */
export async function submitCourseApplication(input: CourseApplicationInput): Promise<ActionResult<{ id: string }>> {
  const parsed = courseApplicationSchema.safeParse(input);
  if (!parsed.success) return fail("Проверьте введённые данные", z.flattenError(parsed.error).fieldErrors);
  if (parsed.data.website) return fail("Не удалось отправить заявку");

  if (!(await checkRateLimit("application", await getClientIp(), RATE_LIMITS.applicationPerIp))) {
    return fail("Слишком много заявок. Попробуйте позже или свяжитесь с нами по телефону.");
  }

  const { data, error } = await createServiceClient().rpc("submit_course_application", {
    p_course_id: parsed.data.courseId,
    p_full_name: parsed.data.name,
    p_phone: parsed.data.phone,
    p_comment: parsed.data.comment || null,
  });
  if (error || !data) return failFromDb(error, "Не удалось отправить заявку. Попробуйте ещё раз.");

  after(dispatchNotificationsSafely);
  return ok({ id: data }, "Заявка отправлена! Мы свяжемся с вами в ближайшее время.");
}
