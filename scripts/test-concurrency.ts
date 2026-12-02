/**
 * Тест одновременной записи на РЕАЛЬНОЙ базе Supabase (используйте тестовый проект!).
 *   npm run test:concurrency
 * Создаёт временного мастера с графиком, отправляет 20 параллельных запросов
 * на один и тот же слот и проверяет, что успешен ровно один. Затем всё удаляет.
 */
import { config } from "dotenv";
import { createClient } from "@supabase/supabase-js";

config({ path: ".env.local" });

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const PARALLEL = 20;

async function main() {
  if (!url || !key) throw new Error("Заполните NEXT_PUBLIC_SUPABASE_URL и SUPABASE_SERVICE_ROLE_KEY в .env.local");
  const db = createClient(url, key, { auth: { persistSession: false } });
  const suffix = Date.now().toString(36);

  const service = await db
    .from("services")
    .insert({ slug: `concurrency-test-${suffix}`, name: "Тест параллельной записи", duration_min: 120, price_kgs: 1, category: "brows", is_active: true })
    .select("id")
    .single();
  if (service.error) throw service.error;
  const master = await db.from("masters").insert({ slug: `concurrency-test-${suffix}`, full_name: "Тестовый мастер", is_active: true }).select("id").single();
  if (master.error) throw master.error;

  const cleanup = async () => {
    // Удаляем только клиентов, созданных этим тестом (по записям тестового мастера)
    const own = await db.from("bookings").select("client_id").eq("master_id", master.data.id);
    const clientIds = [...new Set((own.data ?? []).map((b) => b.client_id as string))];
    await db.from("bookings").delete().eq("master_id", master.data.id);
    if (clientIds.length > 0) await db.from("clients").delete().in("id", clientIds);
    await db.from("masters").delete().eq("id", master.data.id);
    await db.from("services").delete().eq("id", service.data.id);
  };

  try {
    await db.from("master_services").insert({ master_id: master.data.id, service_id: service.data.id });
    await db.from("master_working_hours").insert(
      [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ master_id: master.data.id, weekday, start_time: "09:00", end_time: "18:00" })),
    );

    const date = new Date(Date.now() + 10 * 86_400_000).toISOString().slice(0, 10);
    const slots = await db.rpc("get_available_slots", { p_master_id: master.data.id, p_service_id: service.data.id, p_date: date });
    if (slots.error || !slots.data?.length) throw slots.error ?? new Error("Нет свободных слотов для теста");
    const startsAt = slots.data[2].starts_at;

    const results = await Promise.all(
      Array.from({ length: PARALLEL }, (_, i) =>
        db.rpc("create_booking_hold", {
          p_master_id: master.data.id,
          p_service_id: service.data.id,
          p_starts_at: startsAt,
          p_client_name: `Тест ${i}`,
          p_client_phone: `+99677${String(1000000 + i).slice(-7)}`,
          p_comment: null,
        }),
      ),
    );

    const ok = results.filter((r) => !r.error).length;
    const taken = results.filter((r) => r.error?.message.includes("SLOT_UNAVAILABLE")).length;
    const other = results.filter((r) => r.error && !r.error.message.includes("SLOT_UNAVAILABLE"));
    console.log(`Параллельных запросов: ${PARALLEL}; успешно: ${ok}; «время занято»: ${taken}; прочие ошибки: ${other.length}`);
    other.forEach((r) => console.log("  ", r.error?.message));
    if (ok !== 1 || other.length > 0) throw new Error("ПРОВАЛ: ожидался ровно один успешный запрос");
    console.log("УСПЕХ: двойная запись невозможна");
  } finally {
    await cleanup();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
