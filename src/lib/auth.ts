import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { ConfigurationError, getAdminPath } from "@/lib/env";
import { createSessionClient } from "@/lib/supabase/server";

export type AdminUser = { id: string; email: string | null; fullName: string | null };

/**
 * Текущий администратор или null. Проверка выполняется на сервере:
 * getUser() валидирует JWT в Supabase Auth (а не просто читает cookie),
 * роль берётся из таблицы profiles.
 */
export const getAdmin = cache(async (): Promise<AdminUser | null> => {
  let supabase;
  try {
    supabase = await createSessionClient();
  } catch (error) {
    // Supabase не настроен — считаем, что администратора нет (страница входа покажет подсказку)
    if (error instanceof ConfigurationError) return null;
    throw error;
  }
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, full_name")
    .eq("id", data.user.id)
    .maybeSingle();

  if (profile?.role !== "admin") return null;
  return { id: data.user.id, email: data.user.email ?? null, fullName: profile.full_name };
});

/** Для страниц панели: без прав — переход на страницу входа. */
export async function requireAdminPage(): Promise<AdminUser> {
  const admin = await getAdmin();
  if (!admin) redirect(`${getAdminPath()}/login`);
  return admin;
}

export class UnauthorizedError extends Error {
  constructor() {
    super("FORBIDDEN");
    this.name = "UnauthorizedError";
  }
}

/** Для Server Actions и Route Handlers: без прав — исключение. */
export async function requireAdmin(): Promise<AdminUser> {
  const admin = await getAdmin();
  if (!admin) throw new UnauthorizedError();
  return admin;
}
