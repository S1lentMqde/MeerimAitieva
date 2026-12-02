"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { adminHref } from "@/lib/admin-path";
import { ConfigurationError } from "@/lib/env";
import { fail, type ActionResult } from "@/lib/errors";
import { RATE_LIMITS, checkRateLimit } from "@/lib/rate-limit";
import { getClientIp } from "@/lib/request";
import { createSessionClient } from "@/lib/supabase/server";

const loginSchema = z.object({
  email: z.email().max(200),
  password: z.string().min(8).max(200),
});

const GENERIC_ERROR = "Неверный email или пароль";

/**
 * Вход администратора. Самостоятельная регистрация отсутствует (и должна быть
 * отключена в Supabase Auth). Роль проверяется на сервере после входа:
 * пользователь без роли admin сразу выходит из системы.
 */
export async function loginAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = loginSchema.safeParse({ email: formData.get("email"), password: formData.get("password") });
  if (!parsed.success) return fail(GENERIC_ERROR);

  const ip = await getClientIp();
  const ipAllowed = await checkRateLimit("login-ip", ip, RATE_LIMITS.loginPerIp, { failClosed: true });
  const emailAllowed = await checkRateLimit("login-email", parsed.data.email, RATE_LIMITS.loginPerEmail, { failClosed: true });
  if (!ipAllowed || !emailAllowed) {
    return fail("Слишком много попыток входа. Повторите через 15 минут.");
  }

  let supabase;
  try {
    supabase = await createSessionClient();
  } catch (error) {
    if (error instanceof ConfigurationError) return fail(error.message);
    throw error;
  }

  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error || !data.user) return fail(GENERIC_ERROR);

  const { data: profile } = await supabase.from("profiles").select("role").eq("id", data.user.id).maybeSingle();
  if (profile?.role !== "admin") {
    await supabase.auth.signOut();
    return fail(GENERIC_ERROR);
  }

  redirect(adminHref("/"));
}

export async function logoutAction(): Promise<void> {
  const supabase = await createSessionClient();
  await supabase.auth.signOut();
  redirect(adminHref("/login"));
}
