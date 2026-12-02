import "server-only";
import { getAdminPath } from "@/lib/env";

/**
 * Внутренний сегмент маршрутов панели. Прямые запросы к нему отклоняются в proxy,
 * доступ возможен только через скрытый ADMIN_PATH.
 */
export const ADMIN_INTERNAL_PREFIX = "/cp-internal";

/** Публичная ссылка на раздел панели: adminHref("/bookings") → "/control-panel-…/bookings" */
export function adminHref(subpath = ""): string {
  const base = getAdminPath();
  if (!subpath || subpath === "/") return base;
  return `${base}${subpath.startsWith("/") ? subpath : `/${subpath}`}`;
}
