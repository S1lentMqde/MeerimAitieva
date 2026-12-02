-- =============================================================================
-- Периодические задачи (pg_cron, встроен в Supabase).
-- Если расширение недоступно (например, в тестовой среде), миграция
-- пропускается без ошибки — ленивое истечение броней всё равно работает
-- при каждом создании брони и открытии страницы оплаты.
-- =============================================================================

do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;

    -- Освобождение просроченных броней — каждую минуту
    perform cron.schedule('expire-booking-holds', '* * * * *', 'select public.expire_holds()');

    -- Напоминания о неподтверждённых оплатах — каждые 30 минут
    perform cron.schedule('payment-verification-reminders', '*/30 * * * *',
      'select public.enqueue_verification_reminders()');

    -- Очистка счётчиков rate limit — раз в сутки
    perform cron.schedule('cleanup-rate-limits', '15 3 * * *', 'select public.cleanup_rate_limits()');
  else
    raise notice 'pg_cron недоступен: периодические задачи не созданы';
  end if;
end;
$$;

-- Повторная отправка Telegram-уведомлений выполняется через
-- /api/cron/maintenance (см. README: pg_net + pg_cron или внешний планировщик).
