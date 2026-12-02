import "server-only";
import { createClient } from "@supabase/supabase-js";
import { requireSupabasePublic } from "@/lib/env";
import type { Database } from "@/types/database";

/**
 * Клиент без сессии (anon key) для публичных данных.
 * Не читает cookies, поэтому его можно использовать внутри 'use cache'.
 * Доступ ограничен политиками RLS.
 */
export function createPublicClient() {
  const { url, anonKey } = requireSupabasePublic();
  return createClient<Database>(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
