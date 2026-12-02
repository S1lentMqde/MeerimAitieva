import "server-only";
import { getTelegramConfig } from "@/lib/server-env";
import { createServiceClient } from "@/lib/supabase/service";
import { sendTelegramMessage } from "@/lib/telegram/client";
import { renderNotification } from "@/lib/telegram/templates";

export type DispatchSummary = {
  configured: boolean;
  claimed: number;
  sent: number;
  failed: number;
};

/**
 * Отправляет накопившиеся уведомления из notification_outbox.
 * Если бот не настроен, уведомления остаются в очереди (ничего не теряется
 * и не изображается успешная отправка).
 * При временной ошибке запись возвращается в очередь с увеличивающейся паузой.
 */
export async function dispatchNotifications(limit = 20): Promise<DispatchSummary> {
  const config = getTelegramConfig();
  if (!config) return { configured: false, claimed: 0, sent: 0, failed: 0 };

  const supabase = createServiceClient();
  const { data: items, error } = await supabase.rpc("claim_notifications", { p_limit: limit });
  if (error) {
    console.error("[telegram] claim failed", error);
    return { configured: true, claimed: 0, sent: 0, failed: 0 };
  }

  let sent = 0;
  let failed = 0;
  for (const item of items ?? []) {
    const result = await sendTelegramMessage(config, renderNotification(item.event_type, item.payload));
    if (result.ok) sent += 1;
    else failed += 1;

    const { error: completeError } = await supabase.rpc("complete_notification", {
      p_id: item.id,
      p_success: result.ok,
      p_error: result.ok ? null : result.error,
    });
    if (completeError) console.error("[telegram] complete failed", item.id, completeError);
  }

  return { configured: true, claimed: items?.length ?? 0, sent, failed };
}

/** Безопасный вызов из after(): ошибки не должны влиять на ответ пользователю. */
export async function dispatchNotificationsSafely(): Promise<void> {
  try {
    await dispatchNotifications();
  } catch (error) {
    console.error("[telegram] dispatch failed", error);
  }
}
