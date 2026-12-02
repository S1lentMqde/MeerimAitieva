import { timingSafeEqual } from "node:crypto";
import { headers } from "next/headers";
import { getCronSecret } from "@/lib/server-env";
import { createServiceClient } from "@/lib/supabase/service";
import { dispatchNotifications } from "@/lib/telegram/dispatcher";

/**
 * Периодическое обслуживание (вызывается планировщиком раз в минуту):
 *  - освобождение просроченных броней (дублирует pg_cron — безопасно, операция идемпотентна);
 *  - напоминания о неподтверждённых оплатах;
 *  - повторная отправка уведомлений из очереди.
 * Защищено секретом: Authorization: Bearer <CRON_SECRET>.
 */

function authorized(header: string | null, secret: string): boolean {
  if (!header?.startsWith("Bearer ")) return false;
  const given = Buffer.from(header.slice(7));
  const expected = Buffer.from(secret);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

async function handle(): Promise<Response> {
  const secret = getCronSecret();
  if (!secret) return Response.json({ error: "CRON_SECRET не задан (минимум 32 символа)" }, { status: 503 });
  if (!authorized((await headers()).get("authorization"), secret)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = createServiceClient();
  const [expired, reminders] = await Promise.all([
    supabase.rpc("expire_holds"),
    supabase.rpc("enqueue_verification_reminders"),
  ]);
  if (expired.error) console.error("[cron] expire_holds failed", expired.error);
  if (reminders.error) console.error("[cron] reminders failed", reminders.error);

  const notifications = await dispatchNotifications(50);

  return Response.json(
    { expiredHolds: expired.data ?? null, reminders: reminders.data ?? null, notifications },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export const GET = handle;
export const POST = handle;
