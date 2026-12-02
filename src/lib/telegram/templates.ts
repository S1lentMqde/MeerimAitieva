import { PAYMENT_STATUS_LABELS } from "@/lib/constants";
import { formatDate, formatTime, formatDuration } from "@/lib/datetime";
import { formatKgsCode } from "@/lib/money";
import { formatKgPhone } from "@/lib/phone";
import type { Json, PaymentStatus } from "@/types/database";

/** Экранирование для parse_mode=HTML (данные клиента не должны ломать разметку) */
export function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

type Payload = Record<string, Json | undefined>;

const str = (p: Payload, key: string): string => (typeof p[key] === "string" ? (p[key] as string) : "");
const num = (p: Payload, key: string): number | null => (typeof p[key] === "number" ? (p[key] as number) : null);

function bookingLines(p: Payload): string[] {
  const lines = [
    `<b>Услуга:</b> ${escapeHtml(str(p, "service"))}`,
    `<b>Мастер:</b> ${escapeHtml(str(p, "master"))}`,
    `<b>Клиент:</b> ${escapeHtml(str(p, "client"))}`,
    `<b>Телефон:</b> ${escapeHtml(formatKgPhone(str(p, "phone")))}`,
  ];
  const startsAt = str(p, "starts_at");
  if (startsAt) {
    lines.push(`<b>Дата:</b> ${formatDate(startsAt)}`);
    lines.push(`<b>Время:</b> ${formatTime(startsAt)}`);
  }
  const duration = num(p, "duration_min");
  if (duration) lines.push(`<b>Длительность:</b> ${formatDuration(duration)}`);
  const price = num(p, "price_kgs");
  if (price !== null) lines.push(`<b>Стоимость:</b> ${formatKgsCode(price)}`);
  const paymentStatus = str(p, "payment_status") as PaymentStatus;
  if (paymentStatus && PAYMENT_STATUS_LABELS[paymentStatus]) {
    lines.push(`<b>Статус оплаты:</b> ${PAYMENT_STATUS_LABELS[paymentStatus]}`);
  }
  return lines;
}

const TITLES: Record<string, string> = {
  booking_created: "🗓 НОВАЯ ЗАПИСЬ",
  payment_reported: "💳 КЛИЕНТ СООБЩИЛ ОБ ОПЛАТЕ",
  payment_confirmed: "✅ ОПЛАТА ПОДТВЕРЖДЕНА",
  payment_rejected: "⛔ ОПЛАТА ОТКЛОНЕНА",
  payment_refunded: "↩️ ВОЗВРАТ ОПЛАТЫ",
  payment_verification_reminder: "⏰ ОПЛАТА ЖДЁТ ПРОВЕРКИ БОЛЕЕ 24 Ч",
  booking_cancelled: "❌ ЗАПИСЬ ОТМЕНЕНА",
  booking_rescheduled: "🔁 ЗАПИСЬ ПЕРЕНЕСЕНА",
  client_created: "👤 НОВЫЙ КЛИЕНТ",
  course_application: "🎓 НОВАЯ ЗАЯВКА НА ОБУЧЕНИЕ",
  test: "🔔 ТЕСТОВОЕ УВЕДОМЛЕНИЕ",
};

/**
 * Текст сообщения по событию. Не содержит секретов: токенов записи,
 * платёжных реквизитов, ссылок на оплату.
 */
export function renderNotification(eventType: string, payloadJson: Json): string {
  const p: Payload =
    payloadJson && typeof payloadJson === "object" && !Array.isArray(payloadJson) ? payloadJson : {};
  const late = eventType === "payment_reported" && p.late === true;
  const title = late
    ? "💳 КЛИЕНТ СООБЩИЛ ОБ ОПЛАТЕ ПОСЛЕ ИСТЕЧЕНИЯ БРОНИ"
    : (TITLES[eventType] ?? `Событие: ${escapeHtml(eventType)}`);
  const lines: string[] = [`<b>${title}</b>`, ""];

  switch (eventType) {
    case "client_created":
      lines.push(`<b>Имя:</b> ${escapeHtml(str(p, "client"))}`);
      lines.push(`<b>Телефон:</b> ${escapeHtml(formatKgPhone(str(p, "phone")))}`);
      break;
    case "course_application":
      lines.push(`<b>Курс:</b> ${escapeHtml(str(p, "course"))}`);
      lines.push(`<b>Имя:</b> ${escapeHtml(str(p, "client"))}`);
      lines.push(`<b>Телефон:</b> ${escapeHtml(formatKgPhone(str(p, "phone")))}`);
      if (str(p, "comment")) lines.push(`<b>Комментарий:</b> ${escapeHtml(str(p, "comment"))}`);
      break;
    case "test":
      lines.push("Бот настроен правильно. Уведомления будут приходить в этот чат.");
      break;
    case "booking_rescheduled": {
      const prev = str(p, "previous_starts_at");
      if (prev) lines.push(`<b>Было:</b> ${formatDate(prev)} в ${formatTime(prev)}`, "");
      lines.push(...bookingLines(p));
      break;
    }
    default:
      if (late) lines.push("Время брони уже освобождено — проверьте платёж и подтвердите, если время свободно.", "");
      lines.push(...bookingLines(p));
      if (str(p, "cancel_reason") && (eventType === "booking_cancelled" || eventType === "payment_rejected")) {
        lines.push(`<b>Причина:</b> ${escapeHtml(str(p, "cancel_reason"))}`);
      }
  }

  return lines.join("\n").slice(0, 4000);
}
