import "server-only";
import { createClient } from "@supabase/supabase-js";
import { requireSupabasePublic } from "@/lib/env";
import { getServiceRoleKey } from "@/lib/server-env";
import type { Database } from "@/types/database";

/**
 * Сервисный клиент (service_role). Обходит RLS — используется ТОЛЬКО на сервере
 * для вызова функций, которые закрыты для anon: создание брони, «Я оплатил»,
 * заявки, rate limit, очередь уведомлений.
 */
export function createServiceClient() {
  const { url } = requireSupabasePublic();
  return createClient<Database>(url, getServiceRoleKey(), {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
