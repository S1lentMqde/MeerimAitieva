-- =============================================================================
-- Явные табличные привилегии для ролей Data API.
--
-- Новые проекты Supabase могут не выдавать anon/authenticated/service_role
-- права на создаваемые таблицы автоматически (Data API → «Automatically expose
-- new tables» выключено). Тогда PostgREST отвечает
-- «permission denied for table …», даже если политики RLS разрешают доступ.
--
-- Здесь права выдаются явно и ровно в объёме политик RLS: привилегия
-- открывает таблицу для роли, а RLS дальше ограничивает строки.
-- Каждая новая таблица в будущих миграциях должна получать свои GRANT.
-- =============================================================================

grant usage on schema public to anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- service_role: серверный ключ (только на сервере), RLS обходится
-- ---------------------------------------------------------------------------
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;

-- ---------------------------------------------------------------------------
-- anon: только чтение публичного контента (строки фильтрует RLS)
-- ---------------------------------------------------------------------------
grant select on table
  public.services, public.masters, public.master_services, public.courses,
  public.gallery, public.reviews, public.site_settings, public.booking_settings
to anon;

-- ---------------------------------------------------------------------------
-- authenticated: администратор (каждая политика проверяет is_admin())
-- ---------------------------------------------------------------------------
-- Чтение
grant select on table
  public.profiles,
  public.services, public.masters, public.master_services, public.courses,
  public.gallery, public.reviews, public.site_settings, public.booking_settings,
  public.master_working_hours, public.master_breaks, public.master_time_off,
  public.payment_settings, public.clients,
  public.bookings, public.booking_history, public.payments,
  public.course_applications, public.notification_outbox, public.audit_logs
to authenticated;

-- Полное управление каталогом и расписанием (политики «for all»)
grant insert, update, delete on table
  public.services, public.masters, public.master_services, public.courses,
  public.gallery, public.reviews,
  public.master_working_hours, public.master_breaks, public.master_time_off
to authenticated;

-- Только изменение (политики «for update»)
grant update on table
  public.site_settings, public.booking_settings, public.payment_settings,
  public.clients, public.course_applications
to authenticated;

-- Удаление заявок на обучение
grant delete on table public.course_applications to authenticated;

-- Записи, оплаты, история, очередь уведомлений, журнал, профили и rate_limits
-- остаются без прав на запись для anon/authenticated: изменяются только через
-- SECURITY DEFINER функции или серверным ключом.
