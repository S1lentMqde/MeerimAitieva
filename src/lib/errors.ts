/** Перевод стабильных кодов ошибок базы данных в понятные сообщения. */

const MESSAGES: Record<string, string> = {
  SLOT_UNAVAILABLE: "Это время уже занято или недоступно. Пожалуйста, выберите другое.",
  TOO_MANY_ACTIVE_BOOKINGS:
    "На этот номер уже есть несколько неоплаченных броней. Оплатите или дождитесь их окончания либо свяжитесь с администратором.",
  INVALID_NAME: "Укажите имя (от 2 до 100 символов).",
  INVALID_PHONE: "Укажите номер телефона в формате +996 XXX XXX XXX.",
  INVALID_COMMENT: "Комментарий слишком длинный (максимум 1000 символов).",
  BOOKING_NOT_FOUND: "Запись не найдена.",
  INVALID_STATE: "Действие недоступно для текущего статуса записи.",
  ALREADY_PAID: "Оплата уже подтверждена.",
  FORBIDDEN: "Недостаточно прав.",
  COURSE_NOT_FOUND: "Курс не найден или недоступен.",
};

export const KNOWN_ERROR_CODES = Object.keys(MESSAGES);

export function errorCodeFrom(error: unknown): string | null {
  const message =
    typeof error === "object" && error !== null && "message" in error
      ? String((error as { message: unknown }).message)
      : "";
  return KNOWN_ERROR_CODES.find((code) => message.includes(code)) ?? null;
}

export function userMessageFromDbError(error: unknown, fallback = "Не удалось выполнить действие. Попробуйте ещё раз."): string {
  const code = errorCodeFrom(error);
  return code ? MESSAGES[code] : fallback;
}

export type ActionResult<T = undefined> =
  | { ok: true; data: T; message?: string }
  | { ok: false; error: string; code?: string | null; fieldErrors?: Record<string, string[] | undefined> };

export function ok<T>(data: T, message?: string): ActionResult<T> {
  return { ok: true, data, message };
}

export function fail(
  error: string,
  fieldErrors?: Record<string, string[] | undefined>,
  code?: string | null,
): ActionResult<never> {
  return { ok: false, error, fieldErrors, code };
}

/** Ошибка базы → результат действия с понятным текстом и стабильным кодом */
export function failFromDb(error: unknown, fallback?: string): ActionResult<never> {
  return fail(userMessageFromDbError(error, fallback), undefined, errorCodeFrom(error));
}
