import { TZDate } from "@date-fns/tz";
import { addDays, format } from "date-fns";
import { ru } from "date-fns/locale";

/** Часовой пояс студии. Все расписания задаются в нём; в базе хранится UTC. */
export const STUDIO_TZ = "Asia/Bishkek";

const toZoned = (value: string | Date) => new TZDate(new Date(value).getTime(), STUDIO_TZ);

/** 25.11.2026 */
export function formatDate(value: string | Date): string {
  return format(toZoned(value), "dd.MM.yyyy");
}

/** 14:00 */
export function formatTime(value: string | Date): string {
  return format(toZoned(value), "HH:mm");
}

/** 25 ноября 2026, вторник */
export function formatDateLong(value: string | Date): string {
  return format(toZoned(value), "d MMMM yyyy, EEEE", { locale: ru });
}

/** 25.11.2026, 14:00 */
export function formatDateTime(value: string | Date): string {
  return format(toZoned(value), "dd.MM.yyyy, HH:mm");
}

/** Календарная дата YYYY-MM-DD в поясе студии */
export function toDateKey(value: string | Date): string {
  return format(toZoned(value), "yyyy-MM-dd");
}

export function todayKey(now: Date = new Date()): string {
  return toDateKey(now);
}

export function addDaysToKey(key: string, days: number): string {
  const [y, m, d] = key.split("-").map(Number);
  return format(addDays(new Date(Date.UTC(y, m - 1, d, 12)), days), "yyyy-MM-dd");
}

/**
 * Календарная дата YYYY-MM-DD → «25 ноября 2026, среда».
 * Без перевода часового пояса: это дата, а не момент времени.
 */
export function formatDateKeyLong(key: string): string {
  return format(dateKeyToLocalDate(key), "d MMMM yyyy, EEEE", { locale: ru });
}

/** Календарная дата YYYY-MM-DD → 25.11.2026 (без перевода пояса) */
export function formatDateKey(key: string): string {
  return format(dateKeyToLocalDate(key), "dd.MM.yyyy");
}

/** Дата YYYY-MM-DD → локальный объект Date (полдень) для календаря UI */
export function dateKeyToLocalDate(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d, 12);
}

/** Локальный объект Date из календаря UI → YYYY-MM-DD (без сдвига пояса) */
export function localDateToKey(date: Date): string {
  return format(date, "yyyy-MM-dd");
}

/** Абсолютный момент (ISO UTC) для даты и времени в поясе студии */
export function studioInstant(dateKey: string, time: string): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  // TZDate.toISOString() сохраняет смещение (+06:00) — приводим к UTC (Z)
  return new Date(new TZDate(y, m - 1, d, hh, mm, 0, STUDIO_TZ).getTime()).toISOString();
}

/** 90 → «1 ч 30 мин» */
export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h && m) return `${h} ч ${m} мин`;
  if (h) return `${h} ч`;
  return `${m} мин`;
}

export const WEEKDAYS = [
  { iso: 1, short: "Пн", long: "Понедельник" },
  { iso: 2, short: "Вт", long: "Вторник" },
  { iso: 3, short: "Ср", long: "Среда" },
  { iso: 4, short: "Чт", long: "Четверг" },
  { iso: 5, short: "Пт", long: "Пятница" },
  { iso: 6, short: "Сб", long: "Суббота" },
  { iso: 7, short: "Вс", long: "Воскресенье" },
] as const;

/** "09:00:00" → "09:00" */
export function trimTime(value: string | null | undefined): string {
  return value ? value.slice(0, 5) : "";
}
