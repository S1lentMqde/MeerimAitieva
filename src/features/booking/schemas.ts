import { z } from "zod";
import { normalizeKgPhone } from "@/lib/phone";

/** Схемы валидации. Используются и в форме (подсказки), и на сервере (проверка). */

export const dateKeySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Некорректная дата");

export const phoneSchema = z
  .string()
  .trim()
  .min(1, "Укажите номер телефона")
  .transform((value, ctx) => {
    const normalized = normalizeKgPhone(value);
    if (!normalized) {
      ctx.addIssue({ code: "custom", message: "Номер в формате +996 XXX XXX XXX" });
      return z.NEVER;
    }
    return normalized;
  });

export const clientNameSchema = z
  .string()
  .trim()
  .min(2, "Укажите имя")
  .max(100, "Слишком длинное имя")
  .regex(/^[\p{L}\p{M}\s'’.-]+$/u, "Имя может содержать только буквы, пробелы и дефис");

export const commentSchema = z.string().trim().max(1000, "Максимум 1000 символов").optional();

export const consentSchema = z.boolean().refine((v) => v, "Необходимо согласие на обработку данных");

/** Поля формы контактных данных (клиент) */
export const contactFormSchema = z.object({
  name: clientNameSchema,
  phone: phoneSchema,
  comment: commentSchema,
  consent: consentSchema,
});
export type ContactFormInput = z.input<typeof contactFormSchema>;
export type ContactFormValues = z.output<typeof contactFormSchema>;

export const slotsQuerySchema = z.object({
  masterId: z.uuid(),
  serviceId: z.uuid(),
  date: dateKeySchema,
});

export const datesQuerySchema = z.object({
  masterId: z.uuid(),
  serviceId: z.uuid(),
  from: dateKeySchema,
  to: dateKeySchema,
});

export const createHoldSchema = z.object({
  masterId: z.uuid(),
  serviceId: z.uuid(),
  startsAt: z.iso.datetime({ offset: true }),
  name: clientNameSchema,
  phone: phoneSchema,
  comment: commentSchema,
  consent: consentSchema,
  /** Скрытое поле-ловушка для ботов: должно оставаться пустым */
  website: z.string().max(0).optional(),
});
export type CreateHoldInput = z.input<typeof createHoldSchema>;

export const bookingTokenSchema = z.string().regex(/^[0-9a-f]{64}$/);
