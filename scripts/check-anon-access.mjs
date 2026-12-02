// Проверка: что видит публичный (anon/publishable) ключ Supabase.
// Публичные таблицы должны читаться, приватные — нет (ошибка прав или 0 строк из-за RLS).
// Запуск: node scripts/check-anon-access.mjs
import fs from "node:fs";
import { createClient } from "@supabase/supabase-js";

const env = Object.fromEntries(
  fs
    .readFileSync(new URL("../.env.local", import.meta.url), "utf8")
    .split(/\r?\n/)
    .filter((l) => /^[A-Z0-9_]+=/.test(l))
    .map((l) => {
      const i = l.indexOf("=");
      return [l.slice(0, i), l.slice(i + 1).trim().replace(/^"|"$/g, "")];
    }),
);

const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
  auth: { persistSession: false },
});

const publicTables = ["site_settings", "services"];
const privateTables = ["bookings", "clients", "payments", "audit_logs", "notification_outbox"];
let failed = false;

for (const t of publicTables) {
  const r = await sb.from(t).select("*").limit(50);
  if (r.error) {
    failed = true;
    console.log(`✗ ${t}: ${r.error.message}`);
  } else {
    const extra = t === "services" ? ` — ${r.data.map((s) => s.slug).join(", ")}` : "";
    console.log(`✓ ${t}: читается, строк ${r.data.length}${extra}`);
    if (r.data.length === 0) failed = true;
  }
}

for (const t of privateTables) {
  const r = await sb.from(t).select("*").limit(1);
  if (r.error || r.data.length === 0) {
    console.log(`✓ ${t}: закрыт для анонима (${r.error ? r.error.message : "0 строк"})`);
  } else {
    failed = true;
    console.log(`✗ ${t}: аноним видит данные!`);
  }
}

process.exit(failed ? 1 : 0);
