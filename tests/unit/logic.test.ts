import { describe, expect, it } from "vitest";
import { createHoldSchema, contactFormSchema } from "@/features/booking/schemas";
import { slugify } from "@/features/admin/form-data";
import { formatDuration, studioInstant, toDateKey, formatTime, addDaysToKey } from "@/lib/datetime";
import { errorCodeFrom, userMessageFromDbError } from "@/lib/errors";
import { formatKgPhone, normalizeKgPhone, whatsappLink } from "@/lib/phone";
import { instagramLink, telegramLink } from "@/lib/social";
import { escapeHtml, renderNotification } from "@/lib/telegram/templates";
import { detectImageType } from "@/lib/upload";
import { safeMapEmbed } from "@/components/sections/contacts-section";

describe("телефон +996", () => {
  it.each([
    ["+996 700 123 456", "+996700123456"],
    ["996700123456", "+996700123456"],
    ["0700 12-34-56", "+996700123456"],
    ["(555) 123 456", "+996555123456"],
    ["+996 (312) 66-00-00", "+996312660000"],
  ])("%s → %s", (input, expected) => {
    expect(normalizeKgPhone(input)).toBe(expected);
  });

  it.each(["", "123", "+7 999 123 45 67", "+996 000 123 456", "+996 700 123 45", "+996 700 123 4567"])(
    "отклоняет %s",
    (input) => expect(normalizeKgPhone(input)).toBeNull(),
  );

  it("форматирует и строит ссылку WhatsApp", () => {
    expect(formatKgPhone("+996700123456")).toBe("+996 700 123 456");
    expect(whatsappLink("0700123456", "Привет")).toBe("https://wa.me/996700123456?text=%D0%9F%D1%80%D0%B8%D0%B2%D0%B5%D1%82");
  });
});

describe("время студии (Asia/Bishkek, UTC+6)", () => {
  it("локальное время → UTC", () => {
    expect(studioInstant("2026-11-25", "14:00")).toBe("2026-11-25T08:00:00.000Z");
  });
  it("UTC → локальная дата и время", () => {
    expect(toDateKey("2026-11-25T20:30:00.000Z")).toBe("2026-11-26");
    expect(formatTime("2026-11-25T08:00:00.000Z")).toBe("14:00");
  });
  it("арифметика календарных дат и длительность", () => {
    expect(addDaysToKey("2026-12-31", 1)).toBe("2027-01-01");
    expect(formatDuration(150)).toBe("2 ч 30 мин");
    expect(formatDuration(45)).toBe("45 мин");
  });
});

describe("валидация записи", () => {
  const base = {
    masterId: "11111111-1111-4111-8111-111111111111",
    serviceId: "22222222-2222-4222-8222-222222222222",
    startsAt: "2026-11-25T08:00:00.000Z",
    name: "Алина",
    phone: "0700 123 456",
    consent: true,
  };
  it("нормализует телефон", () => {
    const r = createHoldSchema.parse(base);
    expect(r.phone).toBe("+996700123456");
  });
  it("требует согласие и корректное имя", () => {
    expect(createHoldSchema.safeParse({ ...base, consent: false }).success).toBe(false);
    expect(contactFormSchema.safeParse({ ...base, name: "<script>" }).success).toBe(false);
  });
  it("ловушка для ботов", () => {
    expect(createHoldSchema.safeParse({ ...base, website: "spam" }).success).toBe(false);
  });
  it("не принимает цену или длительность от клиента (поля игнорируются)", () => {
    const r = createHoldSchema.parse({ ...base, price: 1 } as typeof base);
    expect(r).not.toHaveProperty("price");
  });
});

describe("загрузка файлов: тип по сигнатуре", () => {
  it("распознаёт JPEG/PNG/WebP", () => {
    expect(detectImageType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))?.ext).toBe("jpg");
    expect(detectImageType(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))?.ext).toBe("png");
    expect(detectImageType(new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]))?.ext).toBe("webp");
  });
  it("отклоняет SVG, HTML и прочее, даже с «картиночным» содержимым в начале", () => {
    expect(detectImageType(new TextEncoder().encode("<svg onload=alert(1)>"))).toBeNull();
    expect(detectImageType(new TextEncoder().encode("<html>"))).toBeNull();
    expect(detectImageType(new Uint8Array([0x47, 0x49, 0x46, 0x38]))).toBeNull(); // GIF
  });
});

describe("уведомления Telegram", () => {
  const payload = {
    service: "Перманентный макияж бровей",
    master: "Айжан",
    client: "Алина <b>",
    phone: "+996700123456",
    starts_at: "2026-11-25T08:00:00.000Z",
    duration_min: 120,
    price_kgs: 5000,
    payment_status: "pending",
    booking_id: "x",
  };
  it("формат как в ТЗ", () => {
    const text = renderNotification("booking_created", payload);
    expect(text).toContain("НОВАЯ ЗАПИСЬ");
    expect(text).toContain("Дата:</b> 25.11.2026");
    expect(text).toContain("Время:</b> 14:00");
    expect(text).toContain("5 000 KGS");
    expect(text).toContain("Ожидает оплаты");
    expect(text).toContain("+996 700 123 456");
  });
  it("экранирует данные клиента", () => {
    expect(renderNotification("booking_created", payload)).toContain("Алина &lt;b&gt;");
    expect(escapeHtml("a&b<c>")).toBe("a&amp;b&lt;c&gt;");
  });
  it("не включает токен записи и ссылки на оплату", () => {
    const text = renderNotification("booking_created", { ...payload, public_token: "f".repeat(64) });
    expect(text).not.toContain("f".repeat(64));
    expect(text).not.toMatch(/https?:\/\//);
  });
  it("поздняя оплата помечается отдельно", () => {
    expect(renderNotification("payment_reported", { ...payload, late: true })).toContain("ПОСЛЕ ИСТЕЧЕНИЯ БРОНИ");
  });
});

describe("ошибки базы → понятные сообщения", () => {
  it("распознаёт коды", () => {
    expect(errorCodeFrom({ message: "SLOT_UNAVAILABLE" })).toBe("SLOT_UNAVAILABLE");
    expect(userMessageFromDbError({ message: "ALREADY_PAID" })).toContain("уже подтверждена");
    expect(userMessageFromDbError({ message: "random internal detail" })).not.toContain("internal");
  });
});

describe("безопасные ссылки", () => {
  it("соцсети", () => {
    expect(instagramLink("@meerim.pmu")).toBe("https://instagram.com/meerim.pmu");
    expect(instagramLink("https://www.instagram.com/meerim.pmu/")).toBe("https://instagram.com/meerim.pmu");
    expect(instagramLink("javascript:alert(1)")).toBeNull();
    expect(telegramLink("t.me/studio")).toBe("https://t.me/studio");
  });
  it("карта — только разрешённые домены по https", () => {
    expect(safeMapEmbed("https://www.google.com/maps/embed?pb=1")).toContain("google.com");
    expect(safeMapEmbed("https://evil.example/maps")).toBeNull();
    expect(safeMapEmbed("javascript:alert(1)")).toBeNull();
  });
  it("slug из кириллицы", () => {
    expect(slugify("Перманентный макияж бровей")).toBe("permanentnyy-makiyazh-brovey");
    expect(slugify("Мээрим Айтиева")).toBe("meerim-aytieva");
  });
});
