-- =============================================================================
-- Row Level Security и права на функции
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Включаем RLS на всех таблицах
-- ---------------------------------------------------------------------------
alter table public.profiles              enable row level security;
alter table public.services              enable row level security;
alter table public.masters               enable row level security;
alter table public.master_services       enable row level security;
alter table public.master_working_hours  enable row level security;
alter table public.master_breaks         enable row level security;
alter table public.master_time_off       enable row level security;
alter table public.clients               enable row level security;
alter table public.bookings              enable row level security;
alter table public.booking_history       enable row level security;
alter table public.payments              enable row level security;
alter table public.payment_settings      enable row level security;
alter table public.booking_settings      enable row level security;
alter table public.courses               enable row level security;
alter table public.course_applications   enable row level security;
alter table public.gallery               enable row level security;
alter table public.reviews               enable row level security;
alter table public.site_settings         enable row level security;
alter table public.notification_outbox   enable row level security;
alter table public.audit_logs            enable row level security;
alter table public.rate_limits           enable row level security;

-- ---------------------------------------------------------------------------
-- Профили: пользователь видит свой профиль, администратор — все.
-- Политик на insert/update нет: роль нельзя изменить через API.
-- ---------------------------------------------------------------------------
create policy profiles_select on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.is_admin());

-- ---------------------------------------------------------------------------
-- Публичный контент: чтение активного, полное управление — администратор
-- ---------------------------------------------------------------------------
create policy services_public_read on public.services
  for select to anon, authenticated
  using (is_active or public.is_admin());
create policy services_admin_write on public.services
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy masters_public_read on public.masters
  for select to anon, authenticated
  using (is_active or public.is_admin());
create policy masters_admin_write on public.masters
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy master_services_public_read on public.master_services
  for select to anon, authenticated
  using (
    public.is_admin() or (
      exists (select 1 from public.masters m where m.id = master_id and m.is_active)
      and exists (select 1 from public.services s where s.id = service_id and s.is_active)
    )
  );
create policy master_services_admin_write on public.master_services
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy courses_public_read on public.courses
  for select to anon, authenticated
  using (is_active or public.is_admin());
create policy courses_admin_write on public.courses
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy gallery_public_read on public.gallery
  for select to anon, authenticated
  using (is_published or public.is_admin());
create policy gallery_admin_write on public.gallery
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy reviews_public_read on public.reviews
  for select to anon, authenticated
  using (is_published or public.is_admin());
create policy reviews_admin_write on public.reviews
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy site_settings_public_read on public.site_settings
  for select to anon, authenticated
  using (true);
create policy site_settings_admin_update on public.site_settings
  for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy booking_settings_public_read on public.booking_settings
  for select to anon, authenticated
  using (true);
create policy booking_settings_admin_update on public.booking_settings
  for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- Только администратор
-- ---------------------------------------------------------------------------
create policy working_hours_admin on public.master_working_hours
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy breaks_admin on public.master_breaks
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy time_off_admin on public.master_time_off
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy payment_settings_admin_read on public.payment_settings
  for select to authenticated
  using (public.is_admin());
create policy payment_settings_admin_update on public.payment_settings
  for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy clients_admin_read on public.clients
  for select to authenticated
  using (public.is_admin());
create policy clients_admin_update on public.clients
  for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Записи и оплаты изменяются только через функции (переходы статусов)
create policy bookings_admin_read on public.bookings
  for select to authenticated
  using (public.is_admin());

create policy booking_history_admin_read on public.booking_history
  for select to authenticated
  using (public.is_admin());

create policy payments_admin_read on public.payments
  for select to authenticated
  using (public.is_admin());

create policy course_applications_admin_read on public.course_applications
  for select to authenticated
  using (public.is_admin());
create policy course_applications_admin_update on public.course_applications
  for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy course_applications_admin_delete on public.course_applications
  for delete to authenticated
  using (public.is_admin());

create policy notification_outbox_admin_read on public.notification_outbox
  for select to authenticated
  using (public.is_admin());

create policy audit_logs_admin_read on public.audit_logs
  for select to authenticated
  using (public.is_admin());

-- rate_limits: политик нет — доступ только через функцию check_rate_limit

-- ---------------------------------------------------------------------------
-- Табличные привилегии: анонимному пользователю закрываем приватные таблицы
-- полностью (вторая линия защиты поверх RLS).
-- ---------------------------------------------------------------------------
revoke all on table
  public.profiles, public.master_working_hours, public.master_breaks, public.master_time_off,
  public.clients, public.bookings, public.booking_history, public.payments, public.payment_settings,
  public.course_applications, public.notification_outbox, public.audit_logs, public.rate_limits
from anon;

-- Записи/оплаты/история/журналы не изменяются напрямую даже администратором
revoke insert, update, delete on table
  public.bookings, public.payments, public.booking_history,
  public.notification_outbox, public.audit_logs, public.rate_limits, public.profiles
from authenticated;

-- ---------------------------------------------------------------------------
-- Права на функции. По умолчанию в Postgres EXECUTE выдаётся PUBLIC,
-- а Supabase выдаёт его anon/authenticated — отзываем и выдаём точечно.
-- ---------------------------------------------------------------------------
revoke execute on all functions in schema public from public;
revoke execute on all functions in schema public from anon, authenticated;

-- Используется в политиках RLS — нужен всем ролям
grant execute on function public.is_admin() to anon, authenticated, service_role;

-- Публичное чтение расписания (не раскрывает персональных данных)
grant execute on function public.get_available_slots(uuid, uuid, date) to anon, authenticated, service_role;
grant execute on function public.get_available_dates(uuid, uuid, date, date) to anon, authenticated, service_role;
grant execute on function public.get_service_masters(uuid) to anon, authenticated, service_role;

-- Публичные операции записи: только сервер (после Zod-валидации и rate limit)
grant execute on function public.create_booking_hold(uuid, uuid, timestamptz, text, text, text) to service_role;
grant execute on function public.get_booking_public(text) to service_role;
grant execute on function public.report_payment(text) to service_role;
grant execute on function public.submit_course_application(uuid, text, text, text) to service_role;
grant execute on function public.check_rate_limit(text, integer, integer) to service_role;
grant execute on function public.cleanup_rate_limits() to service_role;
grant execute on function public.expire_holds() to service_role;
grant execute on function public.enqueue_verification_reminders() to service_role;
grant execute on function public.claim_notifications(integer) to service_role;
grant execute on function public.complete_notification(bigint, boolean, text) to service_role;

-- Администратор (каждая функция дополнительно проверяет is_admin())
grant execute on function public.admin_confirm_payment(uuid) to authenticated;
grant execute on function public.admin_reject_payment(uuid, text) to authenticated;
grant execute on function public.admin_refund_payment(uuid, text) to authenticated;
grant execute on function public.admin_cancel_booking(uuid, text) to authenticated;
grant execute on function public.admin_reschedule_booking(uuid, timestamptz, uuid) to authenticated;
grant execute on function public.admin_set_booking_outcome(uuid, public.booking_status) to authenticated;
grant execute on function public.admin_get_reschedule_slots(uuid, uuid, date) to authenticated;
grant execute on function public.admin_dashboard_stats() to authenticated;
grant execute on function public.admin_calendar(date, date, uuid) to authenticated;
grant execute on function public.admin_retry_notification(bigint) to authenticated;
grant execute on function public.admin_write_audit(text, text, text, jsonb) to authenticated;

-- Внутренние функции (_*) никому не выдаются: вызываются только из других
-- SECURITY DEFINER функций, выполняющихся от имени владельца.
