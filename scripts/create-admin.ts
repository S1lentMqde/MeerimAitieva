/**
 * Создание (или повышение) администратора.
 *   npm run create-admin -- admin@example.com "Надёжный пароль"
 * Требует SUPABASE_SERVICE_ROLE_KEY в .env.local. Пароль не сохраняется нигде,
 * кроме Supabase Auth (хэш bcrypt).
 */
import { config } from "dotenv";
import { createClient } from "@supabase/supabase-js";

config({ path: ".env.local" });

const [email, password] = process.argv.slice(2);
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

async function main() {
  if (!url || !serviceKey) throw new Error("Заполните NEXT_PUBLIC_SUPABASE_URL и SUPABASE_SERVICE_ROLE_KEY в .env.local");
  if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error("Укажите email: npm run create-admin -- email пароль");
  if (!password || password.length < 12) throw new Error("Пароль должен быть не короче 12 символов");

  const supabase = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

  let userId: string | null = null;
  const created = await supabase.auth.admin.createUser({ email, password, email_confirm: true });
  if (created.data.user) {
    userId = created.data.user.id;
    console.log("Пользователь создан");
  } else {
    // Пользователь уже существует — найдём его
    for (let page = 1; page <= 50 && !userId; page++) {
      const list = await supabase.auth.admin.listUsers({ page, perPage: 200 });
      if (list.error) throw list.error;
      userId = list.data.users.find((u) => u.email?.toLowerCase() === email.toLowerCase())?.id ?? null;
      if (list.data.users.length < 200) break;
    }
    if (!userId) throw created.error ?? new Error("Не удалось создать пользователя");
    const upd = await supabase.auth.admin.updateUserById(userId, { password });
    if (upd.error) throw upd.error;
    console.log("Пользователь существует — пароль обновлён");
  }

  const { error } = await supabase.from("profiles").upsert({ id: userId, role: "admin" }, { onConflict: "id" });
  if (error) throw error;
  console.log(`Готово: ${email} — администратор`);
}

main().catch((error) => {
  console.error("Ошибка:", error instanceof Error ? error.message : error);
  process.exit(1);
});
