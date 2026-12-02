import "server-only";

export type SendResult = { ok: true } | { ok: false; error: string; retryable: boolean };

/** Отправка сообщения через Telegram Bot API с таймаутом и разбором ошибок. */
export async function sendTelegramMessage(
  config: { token: string; chatId: string },
  text: string,
): Promise<SendResult> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);
  try {
    const response = await fetch(`https://api.telegram.org/bot${config.token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: config.chatId,
        text,
        parse_mode: "HTML",
        disable_web_page_preview: true,
      }),
      signal: controller.signal,
      cache: "no-store",
    });

    if (response.ok) return { ok: true };

    const body = (await response.json().catch(() => null)) as { description?: string } | null;
    const description = body?.description ?? `HTTP ${response.status}`;
    // 429 и 5xx — временные; 400/401/403 — ошибка настройки (неверный токен/чат)
    const retryable = response.status === 429 || response.status >= 500;
    return { ok: false, error: description, retryable };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { ok: false, error: `Network error: ${message}`, retryable: true };
  } finally {
    clearTimeout(timeout);
  }
}
