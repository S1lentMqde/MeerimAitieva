type AnyResult = { data: unknown; error: { message: string } | null };

/** Список строк; ошибка базы пробрасывается (в error boundary) и не кэшируется. */
export function many<R extends AnyResult>(result: R, what: string): NonNullable<R["data"]> {
  if (result.error) throw new Error(`Не удалось загрузить ${what}: ${result.error.message}`);
  return (result.data ?? []) as NonNullable<R["data"]>;
}

/** Одна строка или null, если не найдена. */
export function one<R extends AnyResult>(result: R, what: string): NonNullable<R["data"]> | null {
  if (result.error) throw new Error(`Не удалось загрузить ${what}: ${result.error.message}`);
  return (result.data ?? null) as NonNullable<R["data"]> | null;
}
