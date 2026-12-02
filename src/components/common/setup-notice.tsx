import { isSupabaseConfigured } from "@/lib/env";

/** Явное сообщение вместо пустого сайта, если база данных ещё не подключена. */
export function SetupNotice() {
  if (isSupabaseConfigured()) return null;
  return (
    <div role="alert" className="border-b border-warning/30 bg-warning/10">
      <p className="container-page py-3 text-sm text-warning">
        Сайт ещё не подключён к базе данных: заполните переменные Supabase в .env.local (см. README → «Быстрый старт»).
      </p>
    </div>
  );
}
