/**
 * Номера Кыргызстана: +996 и 9 цифр (код оператора + номер).
 * Принимаем ввод в свободной форме: «0700 123 456», «996700123456», «+996 (700) 12-34-56».
 */
export function normalizeKgPhone(input: string): string | null {
  const digits = input.replace(/\D/g, "");
  let national: string | null = null;

  if (digits.length === 12 && digits.startsWith("996")) national = digits.slice(3);
  else if (digits.length === 10 && digits.startsWith("0")) national = digits.slice(1);
  else if (digits.length === 9) national = digits;

  if (!national || !/^[2-9]\d{8}$/.test(national)) return null;
  return `+996${national}`;
}

/** +996700123456 → +996 700 123 456 */
export function formatKgPhone(e164: string): string {
  const m = /^\+996(\d{3})(\d{3})(\d{3})$/.exec(e164);
  return m ? `+996 ${m[1]} ${m[2]} ${m[3]}` : e164;
}

/** Ссылка WhatsApp по номеру в любом формате */
export function whatsappLink(phone: string | null | undefined, text?: string): string | null {
  if (!phone) return null;
  const normalized = normalizeKgPhone(phone);
  const digits = (normalized ?? phone).replace(/\D/g, "");
  if (digits.length < 9) return null;
  const query = text ? `?text=${encodeURIComponent(text)}` : "";
  return `https://wa.me/${digits}${query}`;
}

export function telLink(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const normalized = normalizeKgPhone(phone);
  return normalized ? `tel:${normalized}` : null;
}
