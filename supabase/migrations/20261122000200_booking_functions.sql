-- =============================================================================
-- Бизнес-логика записи, оплаты и уведомлений.
-- Все функции SECURITY DEFINER имеют пустой search_path и полностью
-- квалифицированные имена объектов.
-- Коды ошибок (message) — стабильные идентификаторы, которые сервер
-- переводит в понятные клиенту сообщения.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Роли
-- ---------------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
  );
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Новые пользователи всегда получают роль 'user'.
  -- Роль 'admin' назначается только сервисным ключом (scripts/create-admin.ts).
  insert into public.profiles (id, full_name)
  values (new.id, new.raw_user_meta_data ->> 'full_name')
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Служебные помощники
-- ---------------------------------------------------------------------------
create or replace function public._require_admin()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
end;
$$;

create or replace function public._enqueue_notification(p_event text, p_payload jsonb)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.notification_outbox (event_type, payload) values (p_event, p_payload);
$$;

create or replace function public._booking_payload(p_booking_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'booking_id', b.id,
    'service', b.service_name,
    'master', b.master_name,
    'client', b.client_name,
    'phone', b.client_phone,
    'starts_at', b.starts_at,
    'duration_min', b.duration_min,
    'price_kgs', b.price_kgs,
    'booking_status', b.status,
    'payment_status', p.status,
    'cancel_reason', b.cancel_reason
  )
  from public.bookings b
  left join public.payments p on p.booking_id = b.id
  where b.id = p_booking_id;
$$;

create or replace function public._log_booking(
  p_booking_id uuid,
  p_actor_kind text,
  p_action text,
  p_from public.booking_status,
  p_to public.booking_status,
  p_details jsonb default '{}'::jsonb
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.booking_history (booking_id, actor_id, actor_kind, action, from_status, to_status, details)
  values (
    p_booking_id,
    case when p_actor_kind = 'admin' then auth.uid() else null end,
    p_actor_kind, p_action, p_from, p_to, coalesce(p_details, '{}'::jsonb)
  );
$$;

create or replace function public._audit(
  p_action text,
  p_entity_type text,
  p_entity_id text,
  p_details jsonb default '{}'::jsonb
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
  values (auth.uid(), p_action, p_entity_type, p_entity_id, coalesce(p_details, '{}'::jsonb));
$$;

-- Публичная функция для записи в журнал из server actions администратора
create or replace function public.admin_write_audit(
  p_action text,
  p_entity_type text,
  p_entity_id text,
  p_details jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public._require_admin();
  perform public._audit(left(p_action, 100), left(p_entity_type, 50), left(p_entity_id, 100), p_details);
end;
$$;

-- ---------------------------------------------------------------------------
-- Расписание мастера на конкретную дату
-- ---------------------------------------------------------------------------

-- Рабочее окно мастера на дату (0 или 1 строка)
create or replace function public._master_day_window(p_master_id uuid, p_date date)
returns table (work_start time, work_end time)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_custom record;
begin
  -- Отпуск / выходной / полное закрытие — день нерабочий
  if exists (
    select 1 from public.master_time_off t
    where t.master_id = p_master_id
      and p_date between t.start_date and t.end_date
      and (t.kind in ('vacation', 'day_off') or (t.kind = 'closed' and t.start_time is null))
  ) then
    return;
  end if;

  -- Особые часы на эту дату заменяют обычный график
  select t.start_time, t.end_time into v_custom
  from public.master_time_off t
  where t.master_id = p_master_id and t.kind = 'custom_hours' and t.start_date = p_date
  order by t.created_at desc
  limit 1;

  if found then
    work_start := v_custom.start_time;
    work_end := v_custom.end_time;
    return next;
    return;
  end if;

  return query
    select h.start_time, h.end_time
    from public.master_working_hours h
    where h.master_id = p_master_id
      and h.weekday = extract(isodow from p_date)::smallint;
end;
$$;

-- Недоступные интервалы внутри рабочего дня: перерывы и частичное закрытие
create or replace function public._master_day_blocks(p_master_id uuid, p_date date)
returns table (block_start time, block_end time)
language sql
stable
security definer
set search_path = ''
as $$
  select b.start_time, b.end_time
  from public.master_breaks b
  where b.master_id = p_master_id
    and (b.date = p_date or b.weekday = extract(isodow from p_date)::smallint)
  union all
  select t.start_time, t.end_time
  from public.master_time_off t
  where t.master_id = p_master_id
    and t.kind = 'closed'
    and t.start_time is not null
    and p_date between t.start_date and t.end_date;
$$;

-- ---------------------------------------------------------------------------
-- Ядро: расчёт свободных интервалов.
-- Единственный источник правды для показа слотов, создания брони и переноса.
-- ---------------------------------------------------------------------------
create or replace function public._compute_slots(
  p_master_id uuid,
  p_service_id uuid,
  p_date date,
  p_exclude_booking_id uuid default null,
  p_admin_mode boolean default false,  -- перенос администратором: без ограничений lead/горизонта/цены
  p_duration_min integer default null  -- явная длительность (для переноса существующей записи)
)
returns table (starts_at timestamptz, ends_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_tz constant text := 'Asia/Bishkek';
  v_today date := (now() at time zone v_tz)::date;
  v_step integer;
  v_buffer integer;
  v_lead integer;
  v_max_days integer;
  v_duration integer;
  v_earliest timestamptz;
  v_blocks tsrange[];
  w record;
  v_local_start timestamp;
  v_local_end timestamp;
  v_start timestamptz;
  v_end timestamptz;
  v_block_end timestamptz;
begin
  if p_master_id is null or p_service_id is null or p_date is null then
    return;
  end if;

  select s.slot_step_min, s.buffer_min, s.min_lead_minutes, s.max_days_ahead
    into v_step, v_buffer, v_lead, v_max_days
  from public.booking_settings s where s.id;

  v_step := coalesce(v_step, 30);
  v_buffer := coalesce(v_buffer, 0);
  v_lead := coalesce(v_lead, 0);
  v_max_days := coalesce(v_max_days, 60);

  if p_date < v_today then
    return;
  end if;
  if not p_admin_mode and p_date > v_today + v_max_days then
    return;
  end if;

  -- Мастер должен выполнять услугу; оба должны быть активны.
  -- Для онлайн-записи дополнительно: открыта запись и задана цена.
  select coalesce(ms.duration_override_min, sv.duration_min)
    into v_duration
  from public.master_services ms
  join public.services sv on sv.id = ms.service_id
  join public.masters m on m.id = ms.master_id
  where ms.master_id = p_master_id
    and ms.service_id = p_service_id
    and sv.is_active
    and m.is_active
    and (
      p_admin_mode
      or (m.accepts_online_booking and coalesce(ms.price_override_kgs, sv.price_kgs) is not null)
    );

  if v_duration is null then
    return;
  end if;
  if p_duration_min is not null then
    v_duration := p_duration_min;
  end if;

  v_earliest := case
    when p_admin_mode then now()
    else now() + make_interval(mins => v_lead)
  end;

  select coalesce(array_agg(tsrange(p_date + bl.block_start, p_date + bl.block_end, '[)')), '{}')
    into v_blocks
  from public._master_day_blocks(p_master_id, p_date) bl;

  for w in select * from public._master_day_window(p_master_id, p_date) loop
    v_local_start := p_date + w.work_start;
    loop
      v_local_end := v_local_start + make_interval(mins => v_duration);
      exit when v_local_end > p_date + w.work_end;

      v_start := v_local_start at time zone v_tz;
      v_end := v_local_end at time zone v_tz;
      v_block_end := v_end + make_interval(mins => v_buffer);

      if v_start >= v_earliest
        and not exists (
          select 1 from unnest(v_blocks) r
          where r && tsrange(v_local_start, v_local_end, '[)')
        )
        and not exists (
          select 1 from public.bookings b
          where b.master_id = p_master_id
            and b.status in ('held', 'awaiting_verification', 'confirmed', 'completed', 'no_show')
            and (b.status <> 'held' or b.hold_expires_at > now())
            and (p_exclude_booking_id is null or b.id <> p_exclude_booking_id)
            and tstzrange(b.starts_at, b.blocks_until, '[)') && tstzrange(v_start, v_block_end, '[)')
        )
      then
        starts_at := v_start;
        ends_at := v_end;
        return next;
      end if;

      v_local_start := v_local_start + make_interval(mins => v_step);
    end loop;
  end loop;
end;
$$;

-- Публичная обёртка: свободные слоты для клиента
create or replace function public.get_available_slots(p_master_id uuid, p_service_id uuid, p_date date)
returns table (starts_at timestamptz, ends_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select c.starts_at, c.ends_at
  from public._compute_slots(p_master_id, p_service_id, p_date) c
  order by c.starts_at;
$$;

-- Даты, в которые есть хотя бы один свободный слот
create or replace function public.get_available_dates(
  p_master_id uuid,
  p_service_id uuid,
  p_from date,
  p_to date
)
returns setof date
language sql
stable
security definer
set search_path = ''
as $$
  with bounds as (
    select
      greatest(p_from, (now() at time zone 'Asia/Bishkek')::date) as d_from,
      least(
        p_to,
        p_from + 62,
        (now() at time zone 'Asia/Bishkek')::date + coalesce((select s.max_days_ahead from public.booking_settings s where s.id), 60)
      ) as d_to
  )
  select d::date
  from bounds, generate_series(bounds.d_from, bounds.d_to, interval '1 day') d
  where exists (select 1 from public._compute_slots(p_master_id, p_service_id, d::date))
  order by 1;
$$;

-- Мастера, выполняющие услугу, с итоговыми ценой и длительностью
create or replace function public.get_service_masters(p_service_id uuid)
returns table (
  master_id uuid,
  slug text,
  full_name text,
  job_title text,
  photo_path text,
  experience_years integer,
  price_kgs integer,
  duration_min integer,
  bookable boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    m.id, m.slug, m.full_name, m.job_title, m.photo_path, m.experience_years,
    coalesce(ms.price_override_kgs, sv.price_kgs),
    coalesce(ms.duration_override_min, sv.duration_min),
    m.accepts_online_booking and coalesce(ms.price_override_kgs, sv.price_kgs) is not null
  from public.master_services ms
  join public.masters m on m.id = ms.master_id
  join public.services sv on sv.id = ms.service_id
  where ms.service_id = p_service_id and m.is_active and sv.is_active
  order by m.sort_order, m.full_name;
$$;

-- ---------------------------------------------------------------------------
-- Истечение временных броней
-- ---------------------------------------------------------------------------
create or replace function public._expire_holds(p_master_id uuid default null)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  with expired as (
    update public.bookings b
       set status = 'expired'
     where b.status = 'held'
       and b.hold_expires_at <= now()
       and (p_master_id is null or b.master_id = p_master_id)
    returning b.id
  ), logged as (
    insert into public.booking_history (booking_id, actor_kind, action, from_status, to_status)
    select e.id, 'system', 'hold_expired', 'held', 'expired' from expired e
    returning 1
  )
  select count(*) into v_count from logged;
  return v_count;
end;
$$;

create or replace function public.expire_holds()
returns integer
language sql
security definer
set search_path = ''
as $$
  select public._expire_holds(null);
$$;

-- ---------------------------------------------------------------------------
-- Создание временной брони (клиент)
-- ---------------------------------------------------------------------------
create or replace function public.create_booking_hold(
  p_master_id uuid,
  p_service_id uuid,
  p_starts_at timestamptz,
  p_client_name text,
  p_client_phone text,
  p_comment text default null
)
returns table (booking_id uuid, public_token text, hold_expires_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_tz constant text := 'Asia/Bishkek';
  v_name text := btrim(coalesce(p_client_name, ''));
  v_comment text := nullif(btrim(coalesce(p_comment, '')), '');
  v_hold_minutes integer;
  v_buffer integer;
  v_max_active integer;
  v_active integer;
  v_duration integer;
  v_price integer;
  v_service_name text;
  v_master_name text;
  v_client_id uuid;
  v_is_new_client boolean;
  v_booking_id uuid;
  v_token text;
  v_expires timestamptz;
begin
  if char_length(v_name) < 2 or char_length(v_name) > 100 then
    raise exception 'INVALID_NAME' using errcode = '22023';
  end if;
  if p_client_phone is null or p_client_phone !~ '^\+996[0-9]{9}$' then
    raise exception 'INVALID_PHONE' using errcode = '22023';
  end if;
  if v_comment is not null and char_length(v_comment) > 1000 then
    raise exception 'INVALID_COMMENT' using errcode = '22023';
  end if;
  if p_starts_at is null or p_master_id is null or p_service_id is null then
    raise exception 'SLOT_UNAVAILABLE' using errcode = 'P0001';
  end if;

  -- Сериализуем создание броней одного мастера: проверка + вставка атомарны.
  perform pg_advisory_xact_lock(hashtextextended('booking-master:' || p_master_id::text, 0));

  perform public._expire_holds(p_master_id);

  select ps.hold_minutes into v_hold_minutes from public.payment_settings ps where ps.id;
  select bs.buffer_min, bs.max_active_per_phone into v_buffer, v_max_active
  from public.booking_settings bs where bs.id;
  v_hold_minutes := coalesce(v_hold_minutes, 30);
  v_buffer := coalesce(v_buffer, 0);
  v_max_active := coalesce(v_max_active, 3);

  -- Защита от злоупотреблений: ограничение активных неоплаченных броней на номер
  select count(*) into v_active
  from public.bookings b
  where b.client_phone = p_client_phone
    and b.status in ('held', 'awaiting_verification')
    and b.starts_at > now();
  if v_active >= v_max_active then
    raise exception 'TOO_MANY_ACTIVE_BOOKINGS' using errcode = 'P0001';
  end if;

  -- Повторная проверка слота по тем же правилам, что видит клиент
  if not exists (
    select 1
    from public._compute_slots(p_master_id, p_service_id, (p_starts_at at time zone v_tz)::date) c
    where c.starts_at = p_starts_at
  ) then
    raise exception 'SLOT_UNAVAILABLE' using errcode = 'P0001';
  end if;

  -- Цена и длительность берутся только из базы
  select
    coalesce(ms.duration_override_min, sv.duration_min),
    coalesce(ms.price_override_kgs, sv.price_kgs),
    sv.name,
    m.full_name
  into v_duration, v_price, v_service_name, v_master_name
  from public.master_services ms
  join public.services sv on sv.id = ms.service_id
  join public.masters m on m.id = ms.master_id
  where ms.master_id = p_master_id and ms.service_id = p_service_id;

  insert into public.clients as c (full_name, phone_e164)
  values (v_name, p_client_phone)
  on conflict (phone_e164) do update set full_name = excluded.full_name
  returning c.id, (c.xmax = 0) into v_client_id, v_is_new_client;

  v_expires := now() + make_interval(mins => v_hold_minutes);

  begin
    insert into public.bookings as bk (
      client_id, master_id, service_id, starts_at, ends_at, blocks_until,
      duration_min, price_kgs, service_name, master_name, client_name, client_phone,
      comment, status, hold_expires_at, source
    ) values (
      v_client_id, p_master_id, p_service_id, p_starts_at,
      p_starts_at + make_interval(mins => v_duration),
      p_starts_at + make_interval(mins => v_duration + v_buffer),
      v_duration, v_price, v_service_name, v_master_name, v_name, p_client_phone,
      v_comment, 'held', v_expires, 'online'
    )
    returning bk.id, bk.public_token into v_booking_id, v_token;
  exception when exclusion_violation then
    raise exception 'SLOT_UNAVAILABLE' using errcode = 'P0001';
  end;

  insert into public.payments (booking_id, amount_kgs) values (v_booking_id, v_price);

  perform public._log_booking(v_booking_id, 'client', 'created', null, 'held');
  perform public._enqueue_notification('booking_created', public._booking_payload(v_booking_id));
  if v_is_new_client then
    perform public._enqueue_notification(
      'client_created',
      jsonb_build_object('client', v_name, 'phone', p_client_phone)
    );
  end if;

  booking_id := v_booking_id;
  public_token := v_token;
  hold_expires_at := v_expires;
  return next;
end;
$$;

-- ---------------------------------------------------------------------------
-- Данные записи для клиента по секретному токену
-- ---------------------------------------------------------------------------
create or replace function public.get_booking_public(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_booking_id uuid;
  v_result jsonb;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then
    return null;
  end if;

  select b.id into v_booking_id from public.bookings b where b.public_token = p_token;
  if v_booking_id is null then
    return null;
  end if;

  -- Ленивое истечение именно этой брони
  with expired as (
    update public.bookings b
       set status = 'expired'
     where b.id = v_booking_id and b.status = 'held' and b.hold_expires_at <= now()
    returning b.id
  )
  insert into public.booking_history (booking_id, actor_kind, action, from_status, to_status)
  select e.id, 'system', 'hold_expired', 'held', 'expired' from expired e;

  select jsonb_build_object(
    'status', b.status,
    'service_name', b.service_name,
    'service_slug', sv.slug,
    'master_name', b.master_name,
    'master_slug', m.slug,
    'starts_at', b.starts_at,
    'ends_at', b.ends_at,
    'duration_min', b.duration_min,
    'price_kgs', b.price_kgs,
    'client_name', b.client_name,
    'client_phone_masked', left(b.client_phone, 4) || ' *** *** ' || right(b.client_phone, 3),
    'comment', b.comment,
    'hold_expires_at', b.hold_expires_at,
    'cancel_reason', b.cancel_reason,
    'created_at', b.created_at,
    'payment_status', p.status,
    'amount_kgs', p.amount_kgs,
    'reported_at', p.reported_at,
    'qr_path', ps.active_qr_path,
    'recipient_name', ps.recipient_name,
    'instructions', ps.instructions,
    'server_now', now()
  )
  into v_result
  from public.bookings b
  join public.services sv on sv.id = b.service_id
  join public.masters m on m.id = b.master_id
  left join public.payments p on p.booking_id = b.id
  left join public.payment_settings ps on ps.id
  where b.id = v_booking_id;

  return v_result;
end;
$$;

-- ---------------------------------------------------------------------------
-- «Я оплатил» — только уведомление, НЕ подтверждение поступления денег
-- ---------------------------------------------------------------------------
create or replace function public.report_payment(p_token text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_booking public.bookings;
  v_payment public.payments;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then
    raise exception 'BOOKING_NOT_FOUND' using errcode = 'P0001';
  end if;

  select * into v_booking from public.bookings b where b.public_token = p_token for update;
  if not found then
    raise exception 'BOOKING_NOT_FOUND' using errcode = 'P0001';
  end if;

  select * into v_payment from public.payments p where p.booking_id = v_booking.id for update;

  if v_booking.status = 'awaiting_verification' or v_payment.status = 'awaiting_verification' then
    return 'already_reported';
  end if;

  if v_booking.status = 'held' and v_booking.hold_expires_at <= now() then
    update public.bookings set status = 'expired' where id = v_booking.id;
    perform public._log_booking(v_booking.id, 'system', 'hold_expired', 'held', 'expired');
    v_booking.status := 'expired';
  end if;

  -- Клиент оплатил после окончания брони: деньги не должны потеряться.
  -- Время уже освобождено; администратор проверит платёж и при подтверждении
  -- ограничение исключения решит, свободно ли ещё это время.
  if v_booking.status = 'expired' and v_payment.status = 'pending' then
    update public.payments set status = 'awaiting_verification', reported_at = now() where id = v_payment.id;
    perform public._log_booking(v_booking.id, 'client', 'payment_reported_late', 'expired', 'expired');
    perform public._enqueue_notification(
      'payment_reported',
      public._booking_payload(v_booking.id) || jsonb_build_object('late', true)
    );
    return 'reported_late';
  end if;

  if v_booking.status <> 'held' or v_payment.status <> 'pending' then
    raise exception 'INVALID_STATE' using errcode = 'P0001';
  end if;

  update public.bookings set status = 'awaiting_verification' where id = v_booking.id;
  update public.payments set status = 'awaiting_verification', reported_at = now() where id = v_payment.id;

  perform public._log_booking(v_booking.id, 'client', 'payment_reported', 'held', 'awaiting_verification');
  perform public._enqueue_notification('payment_reported', public._booking_payload(v_booking.id));
  return 'reported';
end;
$$;

-- ---------------------------------------------------------------------------
-- Действия администратора
-- ---------------------------------------------------------------------------
create or replace function public.admin_confirm_payment(p_booking_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_booking public.bookings;
  v_payment public.payments;
begin
  perform public._require_admin();

  select * into v_booking from public.bookings where id = p_booking_id for update;
  if not found then
    raise exception 'BOOKING_NOT_FOUND' using errcode = 'P0001';
  end if;
  select * into v_payment from public.payments where booking_id = p_booking_id for update;

  -- Защита от повторной обработки
  if v_payment.status = 'paid' then
    raise exception 'ALREADY_PAID' using errcode = 'P0001';
  end if;
  if v_payment.status not in ('pending', 'awaiting_verification')
     or v_booking.status not in ('held', 'awaiting_verification', 'expired') then
    raise exception 'INVALID_STATE' using errcode = 'P0001';
  end if;

  -- Если бронь уже истекла, время могло быть занято: решает ограничение исключения
  begin
    update public.bookings set status = 'confirmed' where id = p_booking_id;
  exception when exclusion_violation then
    raise exception 'SLOT_UNAVAILABLE' using errcode = 'P0001';
  end;

  update public.payments
     set status = 'paid', verified_at = now(), verified_by = auth.uid(), rejection_reason = null
   where id = v_payment.id;

  perform public._log_booking(p_booking_id, 'admin', 'payment_confirmed', v_booking.status, 'confirmed');
  perform public._audit('payment_confirmed', 'booking', p_booking_id::text,
    jsonb_build_object('amount_kgs', v_payment.amount_kgs));
  perform public._enqueue_notification('payment_confirmed', public._booking_payload(p_booking_id));
end;
$$;

create or replace function public.admin_reject_payment(p_booking_id uuid, p_reason text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_booking public.bookings;
  v_payment public.payments;
  v_reason text := left(nullif(btrim(coalesce(p_reason, '')), ''), 500);
begin
  perform public._require_admin();

  select * into v_booking from public.bookings where id = p_booking_id for update;
  if not found then
    raise exception 'BOOKING_NOT_FOUND' using errcode = 'P0001';
  end if;
  select * into v_payment from public.payments where booking_id = p_booking_id for update;

  if v_payment.status not in ('pending', 'awaiting_verification') then
    raise exception 'INVALID_STATE' using errcode = 'P0001';
  end if;

  update public.payments
     set status = 'rejected', verified_at = now(), verified_by = auth.uid(), rejection_reason = v_reason
   where id = v_payment.id;

  if v_booking.status in ('held', 'awaiting_verification', 'expired') then
    update public.bookings
       set status = 'cancelled', cancel_reason = coalesce(v_reason, 'Оплата не подтверждена')
     where id = p_booking_id;
  end if;

  perform public._log_booking(p_booking_id, 'admin', 'payment_rejected', v_booking.status, 'cancelled',
    jsonb_build_object('reason', v_reason));
  perform public._audit('payment_rejected', 'booking', p_booking_id::text, jsonb_build_object('reason', v_reason));
  perform public._enqueue_notification('payment_rejected', public._booking_payload(p_booking_id));
end;
$$;

create or replace function public.admin_refund_payment(p_booking_id uuid, p_reason text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_booking public.bookings;
  v_payment public.payments;
  v_reason text := left(nullif(btrim(coalesce(p_reason, '')), ''), 500);
begin
  perform public._require_admin();

  select * into v_booking from public.bookings where id = p_booking_id for update;
  if not found then
    raise exception 'BOOKING_NOT_FOUND' using errcode = 'P0001';
  end if;
  select * into v_payment from public.payments where booking_id = p_booking_id for update;

  if v_payment.status <> 'paid' then
    raise exception 'INVALID_STATE' using errcode = 'P0001';
  end if;

  update public.payments set status = 'refunded', refunded_at = now() where id = v_payment.id;

  if v_booking.status = 'confirmed' then
    update public.bookings
       set status = 'cancelled', cancel_reason = coalesce(v_reason, 'Возврат оплаты')
     where id = p_booking_id;
  end if;

  perform public._log_booking(p_booking_id, 'admin', 'payment_refunded', v_booking.status,
    case when v_booking.status = 'confirmed' then 'cancelled'::public.booking_status else v_booking.status end,
    jsonb_build_object('reason', v_reason));
  perform public._audit('payment_refunded', 'booking', p_booking_id::text,
    jsonb_build_object('amount_kgs', v_payment.amount_kgs, 'reason', v_reason));
  perform public._enqueue_notification('payment_refunded', public._booking_payload(p_booking_id));
end;
$$;

create or replace function public.admin_cancel_booking(p_booking_id uuid, p_reason text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_booking public.bookings;
  v_reason text := left(nullif(btrim(coalesce(p_reason, '')), ''), 500);
begin
  perform public._require_admin();

  select * into v_booking from public.bookings where id = p_booking_id for update;
  if not found then
    raise exception 'BOOKING_NOT_FOUND' using errcode = 'P0001';
  end if;
  if v_booking.status not in ('held', 'awaiting_verification', 'confirmed') then
    raise exception 'INVALID_STATE' using errcode = 'P0001';
  end if;

  update public.bookings set status = 'cancelled', cancel_reason = v_reason where id = p_booking_id;

  perform public._log_booking(p_booking_id, 'admin', 'cancelled', v_booking.status, 'cancelled',
    jsonb_build_object('reason', v_reason));
  perform public._audit('booking_cancelled', 'booking', p_booking_id::text, jsonb_build_object('reason', v_reason));
  perform public._enqueue_notification('booking_cancelled', public._booking_payload(p_booking_id));
end;
$$;

create or replace function public.admin_reschedule_booking(
  p_booking_id uuid,
  p_new_starts_at timestamptz,
  p_new_master_id uuid default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tz constant text := 'Asia/Bishkek';
  v_booking public.bookings;
  v_master_id uuid;
  v_master_name text;
  v_buffer integer;
begin
  perform public._require_admin();

  select * into v_booking from public.bookings where id = p_booking_id;
  if not found then
    raise exception 'BOOKING_NOT_FOUND' using errcode = 'P0001';
  end if;
  v_master_id := coalesce(p_new_master_id, v_booking.master_id);

  -- Блокировки мастеров в детерминированном порядке (исключает взаимоблокировку)
  perform pg_advisory_xact_lock(hashtextextended('booking-master:' || m, 0))
  from unnest(array[least(v_master_id::text, v_booking.master_id::text),
                    greatest(v_master_id::text, v_booking.master_id::text)]) as m;

  select * into v_booking from public.bookings where id = p_booking_id for update;
  if v_booking.status not in ('held', 'awaiting_verification', 'confirmed') then
    raise exception 'INVALID_STATE' using errcode = 'P0001';
  end if;

  perform public._expire_holds(v_master_id);

  if not exists (
    select 1
    from public._compute_slots(
      v_master_id, v_booking.service_id, (p_new_starts_at at time zone v_tz)::date,
      p_booking_id, true, v_booking.duration_min
    ) c
    where c.starts_at = p_new_starts_at
  ) then
    raise exception 'SLOT_UNAVAILABLE' using errcode = 'P0001';
  end if;

  select m.full_name into v_master_name from public.masters m where m.id = v_master_id;
  select coalesce((select bs.buffer_min from public.booking_settings bs where bs.id), 0) into v_buffer;

  begin
    update public.bookings
       set starts_at = p_new_starts_at,
           ends_at = p_new_starts_at + make_interval(mins => v_booking.duration_min),
           blocks_until = p_new_starts_at + make_interval(mins => v_booking.duration_min + v_buffer),
           master_id = v_master_id,
           master_name = v_master_name
     where id = p_booking_id;
  exception when exclusion_violation then
    raise exception 'SLOT_UNAVAILABLE' using errcode = 'P0001';
  end;

  perform public._log_booking(p_booking_id, 'admin', 'rescheduled', v_booking.status, v_booking.status,
    jsonb_build_object(
      'from_starts_at', v_booking.starts_at, 'to_starts_at', p_new_starts_at,
      'from_master', v_booking.master_name, 'to_master', v_master_name));
  perform public._audit('booking_rescheduled', 'booking', p_booking_id::text,
    jsonb_build_object('from', v_booking.starts_at, 'to', p_new_starts_at));
  perform public._enqueue_notification(
    'booking_rescheduled',
    public._booking_payload(p_booking_id) || jsonb_build_object('previous_starts_at', v_booking.starts_at)
  );
end;
$$;

create or replace function public.admin_set_booking_outcome(p_booking_id uuid, p_status public.booking_status)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_booking public.bookings;
begin
  perform public._require_admin();
  if p_status not in ('completed', 'no_show') then
    raise exception 'INVALID_STATE' using errcode = 'P0001';
  end if;

  select * into v_booking from public.bookings where id = p_booking_id for update;
  if not found then
    raise exception 'BOOKING_NOT_FOUND' using errcode = 'P0001';
  end if;
  if v_booking.status <> 'confirmed' then
    raise exception 'INVALID_STATE' using errcode = 'P0001';
  end if;

  update public.bookings set status = p_status where id = p_booking_id;
  perform public._log_booking(p_booking_id, 'admin', p_status::text, 'confirmed', p_status);
  perform public._audit('booking_' || p_status::text, 'booking', p_booking_id::text);
end;
$$;

-- Админ: доступные слоты для переноса (без ограничений lead/горизонта)
create or replace function public.admin_get_reschedule_slots(
  p_booking_id uuid,
  p_master_id uuid,
  p_date date
)
returns table (starts_at timestamptz, ends_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_booking public.bookings;
begin
  perform public._require_admin();
  select * into v_booking from public.bookings where id = p_booking_id;
  if not found then
    return;
  end if;
  return query
    select c.starts_at, c.ends_at
    from public._compute_slots(
      coalesce(p_master_id, v_booking.master_id), v_booking.service_id, p_date,
      p_booking_id, true, v_booking.duration_min
    ) c
    order by c.starts_at;
end;
$$;

-- ---------------------------------------------------------------------------
-- Заявка на обучение
-- ---------------------------------------------------------------------------
create or replace function public.submit_course_application(
  p_course_id uuid,
  p_full_name text,
  p_phone text,
  p_comment text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := btrim(coalesce(p_full_name, ''));
  v_comment text := nullif(btrim(coalesce(p_comment, '')), '');
  v_title text;
  v_id uuid;
begin
  if char_length(v_name) < 2 or char_length(v_name) > 100 then
    raise exception 'INVALID_NAME' using errcode = '22023';
  end if;
  if p_phone is null or p_phone !~ '^\+996[0-9]{9}$' then
    raise exception 'INVALID_PHONE' using errcode = '22023';
  end if;
  if v_comment is not null and char_length(v_comment) > 1000 then
    raise exception 'INVALID_COMMENT' using errcode = '22023';
  end if;

  select c.title into v_title from public.courses c where c.id = p_course_id and c.is_active;
  if v_title is null then
    raise exception 'COURSE_NOT_FOUND' using errcode = 'P0001';
  end if;

  insert into public.course_applications (course_id, course_title, full_name, phone_e164, comment)
  values (p_course_id, v_title, v_name, p_phone, v_comment)
  returning id into v_id;

  perform public._enqueue_notification('course_application', jsonb_build_object(
    'application_id', v_id, 'course', v_title, 'client', v_name, 'phone', p_phone, 'comment', v_comment));
  return v_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Очередь уведомлений
-- ---------------------------------------------------------------------------
create or replace function public.claim_notifications(p_limit integer default 20)
returns setof public.notification_outbox
language sql
security definer
set search_path = ''
as $$
  update public.notification_outbox o
     set locked_until = now() + interval '2 minutes',
         attempts = o.attempts + 1
   where o.id in (
     select q.id from public.notification_outbox q
     where q.status = 'pending'
       and q.next_attempt_at <= now()
       and (q.locked_until is null or q.locked_until < now())
     order by q.id
     limit greatest(1, least(p_limit, 100))
     for update skip locked
   )
  returning o.*;
$$;

create or replace function public.complete_notification(p_id bigint, p_success boolean, p_error text default null)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.notification_outbox o
     set status = case
                    when p_success then 'sent'
                    when o.attempts >= o.max_attempts then 'failed'
                    else 'pending'
                  end,
         sent_at = case when p_success then now() else null end,
         last_error = case when p_success then null else left(p_error, 1000) end,
         locked_until = null,
         -- экспоненциальная пауза: 1, 2, 4 … минут, не более часа
         next_attempt_at = case
                             when p_success then o.next_attempt_at
                             else now() + least(interval '60 minutes', interval '1 minute' * power(2, greatest(o.attempts - 1, 0)))
                           end
   where o.id = p_id;
$$;

-- Админ: повторить неудавшееся уведомление
create or replace function public.admin_retry_notification(p_id bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public._require_admin();
  update public.notification_outbox
     set status = 'pending', attempts = 0, next_attempt_at = now(), locked_until = null
   where id = p_id and status = 'failed';
end;
$$;

-- Напоминание администратору о неподтверждённых оплатах (> 24 ч)
alter table public.payments add column verification_reminder_at timestamptz;

create or replace function public.enqueue_verification_reminders()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  with due as (
    update public.payments p
       set verification_reminder_at = now()
     where p.status = 'awaiting_verification'
       and p.reported_at < now() - interval '24 hours'
       and p.verification_reminder_at is null
    returning p.booking_id
  ), q as (
    insert into public.notification_outbox (event_type, payload)
    select 'payment_verification_reminder', public._booking_payload(d.booking_id) from due d
    returning 1
  )
  select count(*) into v_count from q;
  return v_count;
end;
$$;

-- ---------------------------------------------------------------------------
-- Ограничение частоты запросов
-- ---------------------------------------------------------------------------
create or replace function public.check_rate_limit(p_key text, p_limit integer, p_window_seconds integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  insert into public.rate_limits as r (key, window_start, count)
  values (left(p_key, 200), now(), 1)
  on conflict (key) do update
    set count = case
                  when r.window_start < now() - make_interval(secs => p_window_seconds) then 1
                  else r.count + 1
                end,
        window_start = case
                         when r.window_start < now() - make_interval(secs => p_window_seconds) then now()
                         else r.window_start
                       end
  returning r.count into v_count;
  return v_count <= p_limit;
end;
$$;

create or replace function public.cleanup_rate_limits()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.rate_limits where window_start < now() - interval '1 day';
$$;

-- ---------------------------------------------------------------------------
-- Статистика и календарь для панели администратора
-- ---------------------------------------------------------------------------
create or replace function public.admin_dashboard_stats()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_tz constant text := 'Asia/Bishkek';
  v_today date := (now() at time zone v_tz)::date;
  v_week_start date := date_trunc('week', v_today::timestamp)::date;
  v_month_start date := date_trunc('month', v_today::timestamp)::date;
  v_result jsonb;
begin
  perform public._require_admin();

  select jsonb_build_object(
    'today_bookings', (
      select count(*) from public.bookings b
      where (b.starts_at at time zone v_tz)::date = v_today
        and b.status in ('awaiting_verification', 'confirmed', 'completed')
           or ((b.starts_at at time zone v_tz)::date = v_today and b.status = 'held' and b.hold_expires_at > now())
    ),
    'week_bookings', (
      select count(*) from public.bookings b
      where (b.starts_at at time zone v_tz)::date between v_week_start and v_week_start + 6
        and (b.status in ('awaiting_verification', 'confirmed', 'completed')
             or (b.status = 'held' and b.hold_expires_at > now()))
    ),
    'clients_total', (select count(*) from public.clients),
    'clients_new_month', (select count(*) from public.clients c where (c.created_at at time zone v_tz)::date >= v_month_start),
    'payments_pending', (
      select count(*) from public.payments p join public.bookings b on b.id = p.booking_id
      where p.status = 'pending' and b.status = 'held' and b.hold_expires_at > now()
    ),
    'payments_awaiting', (select count(*) from public.payments p where p.status = 'awaiting_verification'),
    'payments_paid_month', (
      select count(*) from public.payments p
      where p.status = 'paid' and (p.verified_at at time zone v_tz)::date >= v_month_start
    ),
    'revenue_month', (
      select coalesce(sum(p.amount_kgs), 0) from public.payments p
      where p.status = 'paid' and (p.verified_at at time zone v_tz)::date >= v_month_start
    ),
    'revenue_total', (select coalesce(sum(p.amount_kgs), 0) from public.payments p where p.status = 'paid'),
    'applications_new', (select count(*) from public.course_applications a where a.status = 'new'),
    'notifications_failed', (select count(*) from public.notification_outbox o where o.status = 'failed'),
    'notifications_pending', (select count(*) from public.notification_outbox o where o.status = 'pending'),
    'series', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'date', d::date,
        'bookings', (
          select count(*) from public.bookings b
          where (b.created_at at time zone v_tz)::date = d::date
        ),
        'revenue', (
          select coalesce(sum(p.amount_kgs), 0) from public.payments p
          where p.status = 'paid' and (p.verified_at at time zone v_tz)::date = d::date
        )
      ) order by d), '[]'::jsonb)
      from generate_series(v_today - 13, v_today, interval '1 day') d
    )
  ) into v_result;

  return v_result;
end;
$$;

create or replace function public.admin_calendar(p_from date, p_to date, p_master_id uuid default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_tz constant text := 'Asia/Bishkek';
  v_to date := least(p_to, p_from + 45);
  v_result jsonb;
begin
  perform public._require_admin();

  select jsonb_build_object(
    'windows', coalesce((
      select jsonb_agg(jsonb_build_object(
        'master_id', m.id,
        'date', d::date,
        'work_start', w.work_start,
        'work_end', w.work_end,
        'blocks', coalesce((
          select jsonb_agg(jsonb_build_object('start', bl.block_start, 'end', bl.block_end))
          from public._master_day_blocks(m.id, d::date) bl
        ), '[]'::jsonb)
      ))
      from public.masters m
      cross join generate_series(p_from, v_to, interval '1 day') d
      cross join lateral public._master_day_window(m.id, d::date) w
      where m.is_active and (p_master_id is null or m.id = p_master_id)
    ), '[]'::jsonb),
    'bookings', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', b.id,
        'master_id', b.master_id,
        'starts_at', b.starts_at,
        'ends_at', b.ends_at,
        'status', b.status,
        'service_name', b.service_name,
        'client_name', b.client_name,
        'client_phone', b.client_phone,
        'payment_status', p.status
      ) order by b.starts_at)
      from public.bookings b
      left join public.payments p on p.booking_id = b.id
      where b.starts_at >= (p_from::timestamp at time zone v_tz)
        and b.starts_at < ((v_to + 1)::timestamp at time zone v_tz)
        and b.status in ('held', 'awaiting_verification', 'confirmed', 'completed', 'no_show')
        and (b.status <> 'held' or b.hold_expires_at > now())
        and (p_master_id is null or b.master_id = p_master_id)
    ), '[]'::jsonb)
  ) into v_result;

  return v_result;
end;
$$;
