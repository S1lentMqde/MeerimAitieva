import "server-only";
import { ConfigurationError } from "@/lib/env";

/** Секреты, доступные только на сервере. Никогда не импортируйте из клиентского кода. */

export function getServiceRoleKey(): string {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!key) {
    throw new ConfigurationError("SUPABASE_SERVICE_ROLE_KEY не задан (Supabase → Project Settings → API)");
  }
  return key;
}

export function getTelegramConfig(): { token: string; chatId: string } | null {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const chatId = process.env.TELEGRAM_CHAT_ID?.trim();
  if (!token || !chatId) return null;
  return { token, chatId };
}

export function getCronSecret(): string | null {
  const secret = process.env.CRON_SECRET?.trim();
  return secret && secret.length >= 32 ? secret : null;
}

export function getRateLimitSecret(): string {
  const secret = process.env.RATE_LIMIT_SECRET?.trim();
  if (secret && secret.length >= 32) return secret;
  if (process.env.NODE_ENV === "production") {
    throw new ConfigurationError("RATE_LIMIT_SECRET не задан или короче 32 символов");
  }
  return "development-only-rate-limit-secret-not-for-production";
}
