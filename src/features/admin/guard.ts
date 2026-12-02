import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { refresh, updateTag } from "next/cache";
import { requireAdmin, UnauthorizedError, type AdminUser } from "@/lib/auth";
import { ConfigurationError } from "@/lib/env";
import { fail, failFromDb, type ActionResult } from "@/lib/errors";
import { createSessionClient } from "@/lib/supabase/server";
import type { CacheTag } from "@/features/content/tags";
import type { Database, Json } from "@/types/database";

export type AdminContext = {
  admin: AdminUser;
  supabase: SupabaseClient<Database>;
};

export class ActionError extends Error {}

/**
 * Обёртка для каждого действия администратора:
 * 1) проверка роли на сервере (не доверяем UI и скрытому адресу);
 * 2) запросы выполняются от имени сессии — RLS проверяет права повторно;
 * 3) после успеха сбрасываются теги публичного кэша и обновляется экран.
 */
export async function runAdminAction<T>(
  fn: (ctx: AdminContext) => Promise<ActionResult<T>>,
  options: { tags?: CacheTag[] } = {},
): Promise<ActionResult<T>> {
  try {
    const admin = await requireAdmin();
    const supabase = await createSessionClient();
    const result = await fn({ admin, supabase });
    if (result.ok) {
      for (const tag of options.tags ?? []) updateTag(tag);
      refresh();
    }
    return result;
  } catch (error) {
    if (error instanceof UnauthorizedError) return fail("Сессия истекла или недостаточно прав. Войдите снова.");
    if (error instanceof ConfigurationError) return fail(error.message);
    if (error instanceof ActionError) return fail(error.message);
    console.error("[admin] action failed", error);
    return failFromDb(error, "Не удалось выполнить действие. Попробуйте ещё раз.");
  }
}

/** Чтение данных из клиентского компонента панели: проверка роли, без обновления экрана. */
export async function runAdminRead<T>(fn: (ctx: AdminContext) => Promise<ActionResult<T>>): Promise<ActionResult<T>> {
  try {
    const admin = await requireAdmin();
    return await fn({ admin, supabase: await createSessionClient() });
  } catch (error) {
    if (error instanceof UnauthorizedError) return fail("Сессия истекла или недостаточно прав. Войдите снова.");
    console.error("[admin] read failed", error);
    return fail("Не удалось загрузить данные");
  }
}

/** Проверка результата запроса Supabase: ошибка → понятное сообщение */
export function ensure<R extends { error: { message: string; code?: string } | null }>(result: R, fallback: string): R {
  if (result.error) {
    console.error("[admin] db error", result.error);
    if (result.error.code === "23505") throw new ActionError("Запись с таким значением уже существует (например, адрес-slug).");
    if (result.error.code === "23503") {
      throw new ActionError("Нельзя удалить: есть связанные записи. Деактивируйте вместо удаления.");
    }
    if (result.error.code === "23514" || result.error.code === "22023") throw new ActionError("Проверьте корректность данных.");
    const known = failFromDb(result.error, fallback);
    throw new ActionError(known.ok ? fallback : known.error);
  }
  return result;
}

export async function audit(
  supabase: SupabaseClient<Database>,
  action: string,
  entityType: string,
  entityId: string,
  details: Json = {},
) {
  const { error } = await supabase.rpc("admin_write_audit", {
    p_action: action,
    p_entity_type: entityType,
    p_entity_id: entityId,
    p_details: details,
  });
  if (error) console.error("[admin] audit failed", error);
}
