-- =============================================================================
-- Мээрим Айтиева — базовая схема
-- Все абсолютные моменты времени хранятся как timestamptz (UTC).
-- Расписание мастеров задаётся в локальном времени студии (Asia/Bishkek).
-- =============================================================================

create schema if not exists extensions;
create extension if not exists btree_gist with schema extensions;

-- ---------------------------------------------------------------------------
-- Типы
-- ---------------------------------------------------------------------------
create type public.booking_status as enum (
  'held',                  -- временная бронь на время оплаты
  'awaiting_verification', -- клиент сообщил об оплате
  'confirmed',             -- оплата подтверждена администратором
  'completed',
  'no_show',
  'cancelled',
  'expired'                -- бронь не оплачена вовремя
);

create type public.payment_status as enum (
  'pending',
  'awaiting_verification',
  'paid',
  'rejected',
  'refunded'
);

-- Категории услуг и галереи (единый справочник)
create domain public.work_category as text
  check (value in (
    'brows',          -- перманентный макияж бровей
    'lips',           -- перманентный макияж губ
    'eyeliner',       -- стрелки
    'lash_line',      -- межресничка
    'laser_removal',  -- лазерное удаление
    'correction',     -- перекрытие / исправление / обновление
    'lashes',         -- ресницы
    'lamination'      -- ламинирование и окрашивание
  ));

create domain public.phone_kg as text
  check (value ~ '^\+996[0-9]{9}$');

-- ---------------------------------------------------------------------------
-- Общая функция updated_at
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Профили и роли
-- ---------------------------------------------------------------------------
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text,
  role        text not null default 'user' check (role in ('user', 'admin')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Услуги
-- ---------------------------------------------------------------------------
create table public.services (
  id                 uuid primary key default gen_random_uuid(),
  slug               text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name               text not null check (char_length(name) between 2 and 120),
  short_description  text check (char_length(short_description) <= 300),
  description        text check (char_length(description) <= 5000),
  image_path         text,
  price_kgs          integer check (price_kgs >= 0 and price_kgs <= 10000000),
  duration_min       integer not null check (duration_min between 5 and 720),
  category           public.work_category not null,
  is_active          boolean not null default true,
  sort_order         integer not null default 0,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
comment on column public.services.price_kgs is 'NULL = цена ещё не задана администратором; онлайн-запись недоступна';

create index services_active_sort_idx on public.services (is_active, sort_order);
create trigger services_updated_at before update on public.services
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Мастера
-- ---------------------------------------------------------------------------
create table public.masters (
  id                       uuid primary key default gen_random_uuid(),
  slug                     text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  full_name                text not null check (char_length(full_name) between 2 and 120),
  job_title                text check (char_length(job_title) <= 120),
  experience_years         integer check (experience_years between 0 and 80),
  bio                      text check (char_length(bio) <= 5000),
  specializations          text[] not null default '{}',
  photo_path               text,
  is_active                boolean not null default true,
  accepts_online_booking   boolean not null default true, -- временное закрытие расписания
  sort_order               integer not null default 0,
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now()
);

create index masters_active_sort_idx on public.masters (is_active, sort_order);
create trigger masters_updated_at before update on public.masters
  for each row execute function public.set_updated_at();

-- Связь many-to-many с индивидуальными ценой и длительностью
create table public.master_services (
  master_id              uuid not null references public.masters (id) on delete cascade,
  service_id             uuid not null references public.services (id) on delete cascade,
  price_override_kgs     integer check (price_override_kgs >= 0 and price_override_kgs <= 10000000),
  duration_override_min  integer check (duration_override_min between 5 and 720),
  created_at             timestamptz not null default now(),
  primary key (master_id, service_id)
);
create index master_services_service_idx on public.master_services (service_id);

-- Регулярный график: ISO-день недели (1 = понедельник … 7 = воскресенье)
create table public.master_working_hours (
  id          uuid primary key default gen_random_uuid(),
  master_id   uuid not null references public.masters (id) on delete cascade,
  weekday     smallint not null check (weekday between 1 and 7),
  start_time  time not null,
  end_time    time not null,
  check (start_time < end_time),
  unique (master_id, weekday)
);

-- Перерывы: либо еженедельные (weekday), либо на конкретную дату (date)
create table public.master_breaks (
  id          uuid primary key default gen_random_uuid(),
  master_id   uuid not null references public.masters (id) on delete cascade,
  weekday     smallint check (weekday between 1 and 7),
  date        date,
  start_time  time not null,
  end_time    time not null,
  label       text check (char_length(label) <= 100),
  check (start_time < end_time),
  check ((weekday is null) <> (date is null))
);
create index master_breaks_master_idx on public.master_breaks (master_id);

-- Отпуска, выходные, закрытие и особые часы
--   vacation / day_off — весь день(и) нерабочие
--   closed             — закрыто: весь день или интервал start_time–end_time
--   custom_hours       — особые рабочие часы на одну дату (заменяют обычный график)
create table public.master_time_off (
  id          uuid primary key default gen_random_uuid(),
  master_id   uuid not null references public.masters (id) on delete cascade,
  kind        text not null check (kind in ('vacation', 'day_off', 'closed', 'custom_hours')),
  start_date  date not null,
  end_date    date not null,
  start_time  time,
  end_time    time,
  note        text check (char_length(note) <= 300),
  created_at  timestamptz not null default now(),
  check (end_date >= start_date),
  check ((start_time is null) = (end_time is null)),
  check (start_time is null or start_time < end_time),
  check (kind <> 'custom_hours' or (start_time is not null and start_date = end_date)),
  check (kind not in ('vacation', 'day_off') or start_time is null)
);
create index master_time_off_range_idx on public.master_time_off (master_id, start_date, end_date);

-- ---------------------------------------------------------------------------
-- Клиенты
-- ---------------------------------------------------------------------------
create table public.clients (
  id          uuid primary key default gen_random_uuid(),
  full_name   text not null check (char_length(full_name) between 2 and 100),
  phone_e164  public.phone_kg not null unique,
  notes       text check (char_length(notes) <= 2000),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create trigger clients_updated_at before update on public.clients
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Записи
-- ---------------------------------------------------------------------------
create table public.bookings (
  id                    uuid primary key default gen_random_uuid(),
  -- Неугадываемый токен для клиентских ссылок /booking/[token], /payment/[token]
  public_token          text not null unique
                          default replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''),
  client_id             uuid not null references public.clients (id) on delete restrict,
  master_id             uuid not null references public.masters (id) on delete restrict,
  service_id            uuid not null references public.services (id) on delete restrict,
  starts_at             timestamptz not null,
  ends_at               timestamptz not null,
  -- Конец занятого интервала с учётом технического перерыва после процедуры
  blocks_until          timestamptz not null,
  duration_min          integer not null check (duration_min between 5 and 720),
  price_kgs             integer not null check (price_kgs >= 0),
  service_name          text not null,
  master_name           text not null,
  client_name           text not null,
  client_phone          public.phone_kg not null,
  comment               text check (char_length(comment) <= 1000),
  status                public.booking_status not null default 'held',
  hold_expires_at       timestamptz,
  cancel_reason         text check (char_length(cancel_reason) <= 500),
  source                text not null default 'online' check (source in ('online', 'admin')),
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  check (ends_at > starts_at),
  check (blocks_until >= ends_at),
  check (status <> 'held' or hold_expires_at is not null),
  -- Главная гарантия от двойной записи: у одного мастера не может быть
  -- двух активных записей с пересекающимися интервалами. Проверяется самой
  -- PostgreSQL атомарно, в том числе при одновременных транзакциях.
  constraint bookings_no_overlap exclude using gist (
    master_id extensions.gist_uuid_ops with =,
    tstzrange(starts_at, blocks_until, '[)') with &&
  ) where (status in ('held', 'awaiting_verification', 'confirmed', 'completed', 'no_show'))
);

create index bookings_master_start_idx on public.bookings (master_id, starts_at);
create index bookings_starts_idx on public.bookings (starts_at);
create index bookings_status_idx on public.bookings (status);
create index bookings_hold_idx on public.bookings (hold_expires_at) where status = 'held';
create index bookings_client_idx on public.bookings (client_id);
create index bookings_service_idx on public.bookings (service_id);
create index bookings_phone_idx on public.bookings (client_phone);
create trigger bookings_updated_at before update on public.bookings
  for each row execute function public.set_updated_at();

create table public.booking_history (
  id           bigint generated always as identity primary key,
  booking_id   uuid not null references public.bookings (id) on delete cascade,
  actor_id     uuid references public.profiles (id) on delete set null,
  actor_kind   text not null check (actor_kind in ('client', 'admin', 'system')),
  action       text not null,
  from_status  public.booking_status,
  to_status    public.booking_status,
  details      jsonb not null default '{}'::jsonb,
  created_at   timestamptz not null default now()
);
create index booking_history_booking_idx on public.booking_history (booking_id, created_at);

-- ---------------------------------------------------------------------------
-- Оплаты
-- ---------------------------------------------------------------------------
create table public.payments (
  id                uuid primary key default gen_random_uuid(),
  booking_id        uuid not null unique references public.bookings (id) on delete cascade,
  amount_kgs        integer not null check (amount_kgs >= 0),
  status            public.payment_status not null default 'pending',
  -- Расширяемость: в будущем 'mbank_api' с автоматической проверкой
  provider          text not null default 'mbank_qr_manual',
  external_ref      text,
  reported_at       timestamptz,
  verified_at       timestamptz,
  verified_by       uuid references public.profiles (id) on delete set null,
  rejection_reason  text check (char_length(rejection_reason) <= 500),
  refunded_at       timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create index payments_status_idx on public.payments (status);
create trigger payments_updated_at before update on public.payments
  for each row execute function public.set_updated_at();

-- Одна строка: активный QR и параметры оплаты
create table public.payment_settings (
  id                    boolean primary key default true check (id),
  active_qr_path        text,
  qr_updated_at         timestamptz,
  hold_minutes          integer not null default 30 check (hold_minutes between 5 and 1440),
  recipient_name        text check (char_length(recipient_name) <= 120),
  instructions          text check (char_length(instructions) <= 2000),
  updated_at            timestamptz not null default now()
);
create trigger payment_settings_updated_at before update on public.payment_settings
  for each row execute function public.set_updated_at();

-- Одна строка: параметры онлайн-записи
create table public.booking_settings (
  id                 boolean primary key default true check (id),
  slot_step_min      integer not null default 30 check (slot_step_min in (10, 15, 20, 30, 60)),
  buffer_min         integer not null default 0 check (buffer_min between 0 and 120),
  min_lead_minutes   integer not null default 120 check (min_lead_minutes between 0 and 10080),
  max_days_ahead     integer not null default 60 check (max_days_ahead between 1 and 365),
  max_active_per_phone integer not null default 3 check (max_active_per_phone between 1 and 20),
  updated_at         timestamptz not null default now()
);
create trigger booking_settings_updated_at before update on public.booking_settings
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Обучение
-- ---------------------------------------------------------------------------
create table public.courses (
  id                 uuid primary key default gen_random_uuid(),
  slug               text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title              text not null check (char_length(title) between 2 and 160),
  short_description  text check (char_length(short_description) <= 400),
  description        text check (char_length(description) <= 8000),
  image_path         text,
  program            text[] not null default '{}',
  duration_text      text check (char_length(duration_text) <= 120),
  price_kgs          integer check (price_kgs >= 0 and price_kgs <= 100000000),
  format             text check (char_length(format) <= 120),
  certificate_info   text check (char_length(certificate_info) <= 1000),
  is_active          boolean not null default true,
  sort_order         integer not null default 0,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create trigger courses_updated_at before update on public.courses
  for each row execute function public.set_updated_at();

create table public.course_applications (
  id             uuid primary key default gen_random_uuid(),
  course_id      uuid references public.courses (id) on delete set null,
  course_title   text not null,
  full_name      text not null check (char_length(full_name) between 2 and 100),
  phone_e164     public.phone_kg not null,
  comment        text check (char_length(comment) <= 1000),
  status         text not null default 'new'
                   check (status in ('new', 'contacted', 'enrolled', 'rejected', 'archived')),
  admin_note     text check (char_length(admin_note) <= 2000),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index course_applications_status_idx on public.course_applications (status, created_at desc);
create trigger course_applications_updated_at before update on public.course_applications
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Галерея и отзывы
-- ---------------------------------------------------------------------------
create table public.gallery (
  id                 uuid primary key default gen_random_uuid(),
  section            text not null default 'works' check (section in ('works', 'education')),
  category           public.work_category,
  title              text check (char_length(title) <= 160),
  description        text check (char_length(description) <= 1000),
  image_path         text not null,          -- «после» или одиночное фото
  before_image_path  text,                   -- «до» (необязательно)
  is_published       boolean not null default true,
  sort_order         integer not null default 0,
  created_at         timestamptz not null default now(),
  check (section <> 'works' or category is not null)
);
create index gallery_public_idx on public.gallery (section, is_published, sort_order);

create table public.reviews (
  id            uuid primary key default gen_random_uuid(),
  source        text not null default 'salon' check (source in ('salon', 'education')),
  author_name   text not null check (char_length(author_name) between 1 and 100),
  avatar_path   text,
  text          text not null check (char_length(text) between 1 and 3000),
  rating        smallint not null check (rating between 1 and 5),
  review_date   date not null default current_date,
  is_published  boolean not null default false,
  created_at    timestamptz not null default now()
);
create index reviews_public_idx on public.reviews (source, is_published, review_date desc);

-- ---------------------------------------------------------------------------
-- Настройки сайта (одна строка)
-- ---------------------------------------------------------------------------
create table public.site_settings (
  id                        boolean primary key default true check (id),
  studio_name               text not null default 'Мээрим Айтиева',
  tagline                   text,
  description               text,
  hero_title                text,
  hero_subtitle             text,
  hero_image_path           text,
  phone                     text,
  whatsapp                  text,
  instagram                 text,
  telegram                  text,
  address                   text,
  map_embed_url             text check (map_embed_url is null or map_embed_url ~ '^https://'),
  map_link                  text check (map_link is null or map_link ~ '^https://'),
  working_hours_text        text,
  owner_name                text,
  owner_photo_path          text,
  owner_bio                 text,
  owner_experience          text,
  owner_achievements        text[] not null default '{}',
  owner_education           text[] not null default '{}',
  studio_history            text,
  education_hero_title      text,
  education_hero_subtitle   text,
  education_hero_image_path text,
  education_teacher_text    text,
  education_benefits        text[] not null default '{}',
  education_faq             jsonb not null default '[]'::jsonb
                              check (jsonb_typeof(education_faq) = 'array'),
  updated_at                timestamptz not null default now()
);
create trigger site_settings_updated_at before update on public.site_settings
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Очередь уведомлений (outbox) и журнал действий
-- ---------------------------------------------------------------------------
create table public.notification_outbox (
  id               bigint generated always as identity primary key,
  channel          text not null default 'telegram' check (channel in ('telegram')),
  event_type       text not null,
  payload          jsonb not null,
  status           text not null default 'pending' check (status in ('pending', 'sent', 'failed')),
  attempts         integer not null default 0,
  max_attempts     integer not null default 8,
  next_attempt_at  timestamptz not null default now(),
  locked_until     timestamptz,
  last_error       text,
  created_at       timestamptz not null default now(),
  sent_at          timestamptz
);
create index notification_outbox_due_idx on public.notification_outbox (next_attempt_at)
  where status = 'pending';

create table public.audit_logs (
  id           bigint generated always as identity primary key,
  actor_id     uuid references public.profiles (id) on delete set null,
  action       text not null,
  entity_type  text not null,
  entity_id    text,
  details      jsonb not null default '{}'::jsonb,
  created_at   timestamptz not null default now()
);
create index audit_logs_created_idx on public.audit_logs (created_at desc);
create index audit_logs_entity_idx on public.audit_logs (entity_type, entity_id);

-- Ограничение частоты запросов (фиксированное окно)
create table public.rate_limits (
  key           text primary key,
  window_start  timestamptz not null,
  count         integer not null
);
