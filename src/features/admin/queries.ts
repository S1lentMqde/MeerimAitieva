import "server-only";
import { createSessionClient } from "@/lib/supabase/server";
import { many, one } from "@/lib/supabase/result";
import { addDaysToKey, studioInstant } from "@/lib/datetime";
import type {
  BookingHistoryRow,
  BookingRow,
  BookingStatus,
  CalendarData,
  DashboardStats,
  PaymentRow,
  PaymentStatus,
} from "@/types/database";

/**
 * Запросы панели администратора. Выполняются от имени сессии:
 * RLS отдаёт данные только пользователю с ролью admin.
 * Вызываются только из страниц, которые уже прошли requireAdminPage().
 */

export async function getDashboardStats(): Promise<DashboardStats> {
  const supabase = await createSessionClient();
  const { data, error } = await supabase.rpc("admin_dashboard_stats");
  if (error) throw new Error(`Не удалось загрузить статистику: ${error.message}`);
  return data as unknown as DashboardStats;
}

export type BookingListItem = BookingRow & { payments: Pick<PaymentRow, "status" | "amount_kgs" | "reported_at"> | null };

export type BookingFilters = {
  q?: string;
  master?: string;
  service?: string;
  from?: string;
  to?: string;
  status?: BookingStatus | "active";
  payment?: PaymentStatus;
  page?: number;
};

const PAGE_SIZE = 30;

function dayStartUtc(key: string): string {
  return studioInstant(key, "00:00");
}

export async function listBookings(filters: BookingFilters) {
  const supabase = await createSessionClient();
  const page = Math.max(1, filters.page ?? 1);

  // !inner — чтобы фильтр по статусу оплаты отбрасывал записи, а не только вложенные данные
  const select = filters.payment
    ? "*, payments!inner(status, amount_kgs, reported_at)"
    : "*, payments(status, amount_kgs, reported_at)";
  let query = supabase
    .from("bookings")
    .select(select, { count: "exact" })
    .order("starts_at", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);

  if (filters.q) {
    // Экранирование спецсимволов фильтра PostgREST (запятые, скобки, звёздочки)
    const term = filters.q.replace(/[%,()*\\]/g, " ").trim();
    const digits = term.replace(/\D/g, "");
    if (term) {
      query = query.or(
        digits.length >= 3 ? `client_name.ilike.*${term}*,client_phone.like.*${digits}*` : `client_name.ilike.*${term}*`,
      );
    }
  }
  if (filters.master) query = query.eq("master_id", filters.master);
  if (filters.service) query = query.eq("service_id", filters.service);
  if (filters.from) query = query.gte("starts_at", dayStartUtc(filters.from));
  if (filters.to) query = query.lt("starts_at", dayStartUtc(addDaysToKey(filters.to, 1)));
  if (filters.status === "active") query = query.in("status", ["held", "awaiting_verification", "confirmed"]);
  else if (filters.status) query = query.eq("status", filters.status);
  if (filters.payment) query = query.eq("payments.status", filters.payment);

  const result = await query;
  if (result.error) throw new Error(`Не удалось загрузить записи: ${result.error.message}`);
  return {
    items: (result.data ?? []) as unknown as BookingListItem[],
    total: result.count ?? 0,
    page,
    pageSize: PAGE_SIZE,
  };
}

export async function getBookingDetails(id: string) {
  const supabase = await createSessionClient();
  const booking = one(await supabase.from("bookings").select("*").eq("id", id).maybeSingle(), "запись");
  if (!booking) return null;
  const [payment, history] = await Promise.all([
    supabase.from("payments").select("*").eq("booking_id", id).maybeSingle(),
    supabase.from("booking_history").select("*").eq("booking_id", id).order("created_at", { ascending: true }),
  ]);
  return {
    booking,
    payment: one(payment, "оплату") as PaymentRow | null,
    history: many(history, "историю") as BookingHistoryRow[],
  };
}

export async function getAdminMasters() {
  const supabase = await createSessionClient();
  return many(await supabase.from("masters").select("*").order("sort_order").order("full_name"), "мастеров");
}

export async function getAdminServices() {
  const supabase = await createSessionClient();
  return many(await supabase.from("services").select("*").order("sort_order").order("name"), "услуги");
}

export async function getMasterDetails(id: string) {
  const supabase = await createSessionClient();
  const master = one(await supabase.from("masters").select("*").eq("id", id).maybeSingle(), "мастера");
  if (!master) return null;
  const [links, hours, breaks, timeOff] = await Promise.all([
    supabase.from("master_services").select("*").eq("master_id", id),
    supabase.from("master_working_hours").select("*").eq("master_id", id).order("weekday"),
    supabase.from("master_breaks").select("*").eq("master_id", id).order("weekday").order("date").order("start_time"),
    supabase.from("master_time_off").select("*").eq("master_id", id).order("start_date", { ascending: false }),
  ]);
  return {
    master,
    links: many(links, "услуги мастера"),
    hours: many(hours, "график"),
    breaks: many(breaks, "перерывы"),
    timeOff: many(timeOff, "отпуска"),
  };
}

export async function getAdminService(id: string) {
  const supabase = await createSessionClient();
  const service = one(await supabase.from("services").select("*").eq("id", id).maybeSingle(), "услугу");
  if (!service) return null;
  const links = many(await supabase.from("master_services").select("*").eq("service_id", id), "мастеров услуги");
  return { service, links };
}

export async function getAdminCourses() {
  const supabase = await createSessionClient();
  return many(await supabase.from("courses").select("*").order("sort_order").order("title"), "курсы");
}

export async function getAdminCourse(id: string) {
  const supabase = await createSessionClient();
  return one(await supabase.from("courses").select("*").eq("id", id).maybeSingle(), "курс");
}

export async function getApplications(status?: string) {
  const supabase = await createSessionClient();
  let query = supabase.from("course_applications").select("*").order("created_at", { ascending: false }).limit(200);
  if (status) query = query.eq("status", status as "new");
  return many(await query, "заявки");
}

export async function getAdminGallery() {
  const supabase = await createSessionClient();
  return many(
    await supabase.from("gallery").select("*").order("section").order("sort_order").order("created_at", { ascending: false }),
    "галерею",
  );
}

export async function getAdminReviews() {
  const supabase = await createSessionClient();
  return many(await supabase.from("reviews").select("*").order("created_at", { ascending: false }), "отзывы");
}

export async function getPaymentSettings() {
  const supabase = await createSessionClient();
  return one(await supabase.from("payment_settings").select("*").maybeSingle(), "настройки оплаты");
}

export async function getBookingSettings() {
  const supabase = await createSessionClient();
  return one(await supabase.from("booking_settings").select("*").maybeSingle(), "настройки записи");
}

export async function getAdminSiteSettings() {
  const supabase = await createSessionClient();
  return one(await supabase.from("site_settings").select("*").maybeSingle(), "настройки сайта");
}

export async function getNotifications() {
  const supabase = await createSessionClient();
  return many(
    await supabase.from("notification_outbox").select("*").order("id", { ascending: false }).limit(100),
    "уведомления",
  );
}

export async function getAuditLog() {
  const supabase = await createSessionClient();
  return many(await supabase.from("audit_logs").select("*").order("created_at", { ascending: false }).limit(100), "журнал");
}

export async function getClients(q?: string) {
  const supabase = await createSessionClient();
  let query = supabase.from("clients").select("*", { count: "exact" }).order("created_at", { ascending: false }).limit(100);
  if (q) {
    const term = q.replace(/[%,()*\\]/g, " ").trim();
    const digits = term.replace(/\D/g, "");
    if (term) query = query.or(digits.length >= 3 ? `full_name.ilike.*${term}*,phone_e164.like.*${digits}*` : `full_name.ilike.*${term}*`);
  }
  const result = await query;
  if (result.error) throw new Error(`Не удалось загрузить клиентов: ${result.error.message}`);
  return { items: result.data ?? [], total: result.count ?? 0 };
}

export async function getCalendar(from: string, to: string, masterId?: string | null): Promise<CalendarData> {
  const supabase = await createSessionClient();
  const { data, error } = await supabase.rpc("admin_calendar", { p_from: from, p_to: to, p_master_id: masterId ?? null });
  if (error) throw new Error(`Не удалось загрузить календарь: ${error.message}`);
  return data as unknown as CalendarData;
}

export async function getUpcomingBookings(limit = 8) {
  const supabase = await createSessionClient();
  return many(
    await supabase
      .from("bookings")
      .select("*, payments(status, amount_kgs, reported_at)")
      .gte("starts_at", new Date().toISOString())
      .in("status", ["held", "awaiting_verification", "confirmed"])
      .order("starts_at")
      .limit(limit),
    "ближайшие записи",
  ) as unknown as BookingListItem[];
}
