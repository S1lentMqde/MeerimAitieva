"use client";

import { useSearchParams } from "next/navigation";
import { useCallback } from "react";

export type BookingParamKey = "service" | "master" | "date" | "time" | "step";

/**
 * Состояние мастера записи хранится в URL (без личных данных):
 * кнопка «назад» в браузере возвращает на предыдущий шаг, ссылку можно отправить.
 * window.history.pushState синхронизируется с useSearchParams в App Router
 * и не вызывает запрос к серверу.
 */
export function useBookingParams() {
  const searchParams = useSearchParams();

  const get = useCallback((key: BookingParamKey) => searchParams.get(key), [searchParams]);

  const update = useCallback(
    (changes: Partial<Record<BookingParamKey, string | null>>, mode: "push" | "replace" = "push") => {
      const next = new URLSearchParams(searchParams.toString());
      for (const [key, value] of Object.entries(changes)) {
        if (value === null || value === undefined || value === "") next.delete(key);
        else next.set(key, value);
      }
      const qs = next.toString();
      const url = `${window.location.pathname}${qs ? `?${qs}` : ""}`;
      if (mode === "push") window.history.pushState(null, "", url);
      else window.history.replaceState(null, "", url);
    },
    [searchParams],
  );

  return { get, update };
}
