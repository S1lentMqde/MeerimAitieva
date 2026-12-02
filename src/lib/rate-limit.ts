import "server-only";
import { createHmac } from "node:crypto";
import { getRateLimitSecret } from "@/lib/server-env";
import { createServiceClient } from "@/lib/supabase/service";

export type RateLimitRule = { limit: number; windowSeconds: number };

export const RATE_LIMITS = {
  loginPerIp: { limit: 10, windowSeconds: 15 * 60 },
  loginPerEmail: { limit: 5, windowSeconds: 15 * 60 },
  bookingPerIp: { limit: 10, windowSeconds: 60 * 60 },
  slotsPerIp: { limit: 120, windowSeconds: 10 * 60 },
  reportPaymentPerIp: { limit: 20, windowSeconds: 60 * 60 },
  applicationPerIp: { limit: 5, windowSeconds: 60 * 60 },
} satisfies Record<string, RateLimitRule>;

/** Ключи хэшируются (HMAC): в базе не хранятся IP-адреса и email в открытом виде. */
function hashKey(scope: string, identifier: string): string {
  const digest = createHmac("sha256", getRateLimitSecret()).update(identifier.toLowerCase()).digest("hex");
  return `${scope}:${digest.slice(0, 40)}`;
}

/**
 * Возвращает true, если запрос разрешён. Счётчик хранится в PostgreSQL,
 * поэтому работает между serverless-инстансами.
 * При недоступности базы запрос отклоняется (fail closed) для входа администратора
 * и разрешается для остальных — чтобы сбой счётчика не ломал запись клиентов.
 */
export async function checkRateLimit(
  scope: string,
  identifier: string,
  rule: RateLimitRule,
  { failClosed = false }: { failClosed?: boolean } = {},
): Promise<boolean> {
  try {
    const supabase = createServiceClient();
    const { data, error } = await supabase.rpc("check_rate_limit", {
      p_key: hashKey(scope, identifier),
      p_limit: rule.limit,
      p_window_seconds: rule.windowSeconds,
    });
    if (error) throw error;
    return data === true;
  } catch (error) {
    console.error("[rate-limit] check failed", scope, error);
    return !failClosed;
  }
}
