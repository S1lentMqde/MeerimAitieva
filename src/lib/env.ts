import { z } from "zod";

/**
 * Переменные окружения. Публичные (NEXT_PUBLIC_*) встраиваются в клиентский код
 * при сборке, поэтому к ним обращаемся напрямую через process.env.NAME.
 */

const publicSchema = z.object({
  siteUrl: z.url().default("http://localhost:3000"),
  supabaseUrl: z.url().optional(),
  supabaseAnonKey: z.string().min(20).optional(),
});

const parsedPublic = publicSchema.safeParse({
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL || undefined,
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL || undefined,
  supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || undefined,
});

if (!parsedPublic.success) {
  // Ошибка конфигурации видна сразу при запуске, а не в виде странного поведения позже
  throw new Error(`Некорректные публичные переменные окружения: ${z.prettifyError(parsedPublic.error)}`);
}

export const publicEnv = parsedPublic.data;

export function isSupabaseConfigured(): boolean {
  return Boolean(publicEnv.supabaseUrl && publicEnv.supabaseAnonKey);
}

export class ConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ConfigurationError";
  }
}

export function requireSupabasePublic(): { url: string; anonKey: string } {
  if (!publicEnv.supabaseUrl || !publicEnv.supabaseAnonKey) {
    throw new ConfigurationError(
      "Supabase не настроен: заполните NEXT_PUBLIC_SUPABASE_URL и NEXT_PUBLIC_SUPABASE_ANON_KEY в .env.local",
    );
  }
  return { url: publicEnv.supabaseUrl, anonKey: publicEnv.supabaseAnonKey };
}

const ADMIN_PATH_RE = /^\/[a-z0-9][a-z0-9-]{5,63}$/;

/** Скрытый адрес панели администратора. Только для серверного кода и proxy. */
export function getAdminPath(): string {
  const value = process.env.ADMIN_PATH?.trim();
  if (!value || !ADMIN_PATH_RE.test(value)) {
    throw new ConfigurationError(
      "ADMIN_PATH не задан или некорректен: пример /control-panel-meerim-7391 (латиница, цифры, дефис, 6–64 символа)",
    );
  }
  return value;
}

export function getAdminPathOrNull(): string | null {
  try {
    return getAdminPath();
  } catch {
    return null;
  }
}
