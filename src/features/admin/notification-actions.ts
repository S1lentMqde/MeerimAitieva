"use server";

import { z } from "zod";
import { ensure, runAdminAction } from "@/features/admin/guard";
import { fail, ok, type ActionResult } from "@/lib/errors";
import { getTelegramConfig } from "@/lib/server-env";
import { createServiceClient } from "@/lib/supabase/service";
import { dispatchNotifications } from "@/lib/telegram/dispatcher";

export async function sendTestNotificationAction(): Promise<ActionResult> {
  return runAdminAction(async () => {
    if (!getTelegramConfig()) {
      return fail("Бот не настроен: задайте TELEGRAM_BOT_TOKEN и TELEGRAM_CHAT_ID в переменных окружения");
    }
    // Вставка в очередь закрыта для роли authenticated — используем сервисный ключ после проверки роли
    ensure(
      await createServiceClient().from("notification_outbox").insert({ event_type: "test", payload: {} }),
      "Не удалось поставить уведомление в очередь",
    );
    const summary = await dispatchNotifications();
    if (summary.failed > 0) return fail("Telegram отклонил сообщение — проверьте токен и chat_id (подробности в журнале ниже)");
    return ok(undefined, "Тестовое уведомление отправлено");
  });
}

export async function dispatchNowAction(): Promise<ActionResult> {
  return runAdminAction(async () => {
    const summary = await dispatchNotifications(50);
    if (!summary.configured) return fail("Бот не настроен: уведомления ждут в очереди");
    return ok(undefined, `Отправлено: ${summary.sent}, ошибок: ${summary.failed}`);
  });
}

export async function retryNotificationAction(id: number): Promise<ActionResult> {
  if (!z.number().int().positive().safeParse(id).success) return fail("Некорректное уведомление");
  return runAdminAction(async ({ supabase }) => {
    ensure(await supabase.rpc("admin_retry_notification", { p_id: id }), "Не удалось повторить");
    await dispatchNotifications();
    return ok(undefined, "Уведомление отправлено повторно");
  });
}
