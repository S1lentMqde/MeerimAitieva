import { z } from "zod";

/** Помощники для разбора FormData в серверных действиях. */

export function text(fd: FormData, key: string): string | null {
  const value = fd.get(key);
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

export function checkbox(fd: FormData, key: string): boolean {
  const value = fd.get(key);
  return value === "on" || value === "true" || value === "1";
}

/** Многострочное поле → массив непустых строк */
export function lines(fd: FormData, key: string): string[] {
  const value = text(fd, key);
  if (!value) return [];
  return value
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
}

export function file(fd: FormData, key: string): File | null {
  const value = fd.get(key);
  return value instanceof File && value.size > 0 ? value : null;
}

export const optionalInt = (min: number, max: number) =>
  z
    .string()
    .nullable()
    .transform((v, ctx) => {
      if (v === null || v === "") return null;
      const n = Number(v.replace(/\s/g, ""));
      if (!Number.isInteger(n) || n < min || n > max) {
        ctx.addIssue({ code: "custom", message: `Целое число от ${min} до ${max}` });
        return z.NEVER;
      }
      return n;
    });

export const requiredInt = (min: number, max: number) =>
  z
    .string({ error: "Обязательное поле" })
    .nullable()
    .transform((v, ctx) => {
      const n = Number((v ?? "").replace(/\s/g, ""));
      if (v === null || v === "" || !Number.isInteger(n) || n < min || n > max) {
        ctx.addIssue({ code: "custom", message: `Целое число от ${min} до ${max}` });
        return z.NEVER;
      }
      return n;
    });

export const slugSchema = z
  .string({ error: "Укажите адрес (slug)" })
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Только латиница в нижнем регистре, цифры и дефис (например, permanent-brows)")
  .max(80);

export const timeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Время в формате ЧЧ:ММ");

/** Первая ошибка валидации в виде текста для уведомления */
export function firstIssue(error: z.ZodError): string {
  const issue = error.issues[0];
  const field = issue?.path.join(".");
  return issue ? `${field ? `${field}: ` : ""}${issue.message}` : "Проверьте введённые данные";
}

/** Транслитерация для автоматического slug из русского названия */
export function slugify(input: string): string {
  const map: Record<string, string> = {
    а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "e", ж: "zh", з: "z", и: "i", й: "y", к: "k", л: "l",
    м: "m", н: "n", о: "o", ө: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ү: "u", ф: "f", х: "h", ц: "ts",
    ч: "ch", ш: "sh", щ: "sch", ъ: "", ы: "y", ь: "", э: "e", ю: "yu", я: "ya", ң: "n",
  };
  return input
    .toLowerCase()
    .split("")
    .map((ch) => map[ch] ?? ch)
    .join("")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}
