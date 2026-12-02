import "server-only";
import { cookies } from "next/headers";
import { io } from "next/cache";
import { createServerClient } from "@supabase/ssr";
import { requireSupabasePublic } from "@/lib/env";
import type { Database } from "@/types/database";

/**
 * Клиент с сессией пользователя (cookies). Используется в панели администратора:
 * все запросы проходят RLS от имени вошедшего пользователя.
 * Читает cookies — вызывать только внутри <Suspense>, Server Actions или Route Handlers.
 */
export async function createSessionClient() {
  // Сначала cookies(): это помечает рендер как runtime (не пререндер при сборке)
  const cookieStore = await cookies();
  // cookies() не останавливает runtime-prefetch (partialPrefetching), а дальше
  // Supabase Auth читает Date.now() (срок JWT), запросы панели — new Date().
  // io() исключает весь последующий код из любого пререндера; в запросе,
  // Server Actions и Route Handlers он завершается сразу.
  await io();
  const { url, anonKey } = requireSupabasePublic();

  return createServerClient<Database>(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Вызов из Server Component: cookies обновит proxy при следующем запросе
        }
      },
    },
  });
}
