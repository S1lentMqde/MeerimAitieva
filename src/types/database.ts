/**
 * Типы базы данных Supabase.
 * Написаны по миграциям в supabase/migrations. После подключения проекта
 * их можно перегенерировать: `npm run db:types` (формат совместим).
 */

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type BookingStatus =
  | "held"
  | "awaiting_verification"
  | "confirmed"
  | "completed"
  | "no_show"
  | "cancelled"
  | "expired";

export type PaymentStatus = "pending" | "awaiting_verification" | "paid" | "rejected" | "refunded";

export type WorkCategory =
  | "brows"
  | "lips"
  | "eyeliner"
  | "lash_line"
  | "laser_removal"
  | "correction"
  | "lashes"
  | "lamination";

export type TimeOffKind = "vacation" | "day_off" | "closed" | "custom_hours";
export type ApplicationStatus = "new" | "contacted" | "enrolled" | "rejected" | "archived";

type Table<Row, Required extends keyof Row = never> = {
  Row: Row;
  Insert: Partial<Row> & Pick<Row, Required>;
  Update: Partial<Row>;
  Relationships: [];
};

export type ProfileRow = {
  id: string;
  full_name: string | null;
  role: "user" | "admin";
  created_at: string;
  updated_at: string;
};

export type ServiceRow = {
  id: string;
  slug: string;
  name: string;
  short_description: string | null;
  description: string | null;
  image_path: string | null;
  price_kgs: number | null;
  duration_min: number;
  category: WorkCategory;
  is_active: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
};

export type MasterRow = {
  id: string;
  slug: string;
  full_name: string;
  job_title: string | null;
  experience_years: number | null;
  bio: string | null;
  specializations: string[];
  photo_path: string | null;
  is_active: boolean;
  accepts_online_booking: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
};

export type MasterServiceRow = {
  master_id: string;
  service_id: string;
  price_override_kgs: number | null;
  duration_override_min: number | null;
  created_at: string;
};

export type WorkingHoursRow = {
  id: string;
  master_id: string;
  weekday: number;
  start_time: string;
  end_time: string;
};

export type BreakRow = {
  id: string;
  master_id: string;
  weekday: number | null;
  date: string | null;
  start_time: string;
  end_time: string;
  label: string | null;
};

export type TimeOffRow = {
  id: string;
  master_id: string;
  kind: TimeOffKind;
  start_date: string;
  end_date: string;
  start_time: string | null;
  end_time: string | null;
  note: string | null;
  created_at: string;
};

export type ClientRow = {
  id: string;
  full_name: string;
  phone_e164: string;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export type BookingRow = {
  id: string;
  public_token: string;
  client_id: string;
  master_id: string;
  service_id: string;
  starts_at: string;
  ends_at: string;
  blocks_until: string;
  duration_min: number;
  price_kgs: number;
  service_name: string;
  master_name: string;
  client_name: string;
  client_phone: string;
  comment: string | null;
  status: BookingStatus;
  hold_expires_at: string | null;
  cancel_reason: string | null;
  source: "online" | "admin";
  created_at: string;
  updated_at: string;
};

export type BookingHistoryRow = {
  id: number;
  booking_id: string;
  actor_id: string | null;
  actor_kind: "client" | "admin" | "system";
  action: string;
  from_status: BookingStatus | null;
  to_status: BookingStatus | null;
  details: Json;
  created_at: string;
};

export type PaymentRow = {
  id: string;
  booking_id: string;
  amount_kgs: number;
  status: PaymentStatus;
  provider: string;
  external_ref: string | null;
  reported_at: string | null;
  verified_at: string | null;
  verified_by: string | null;
  rejection_reason: string | null;
  refunded_at: string | null;
  verification_reminder_at: string | null;
  created_at: string;
  updated_at: string;
};

export type PaymentSettingsRow = {
  id: boolean;
  active_qr_path: string | null;
  qr_updated_at: string | null;
  hold_minutes: number;
  recipient_name: string | null;
  instructions: string | null;
  updated_at: string;
};

export type BookingSettingsRow = {
  id: boolean;
  slot_step_min: number;
  buffer_min: number;
  min_lead_minutes: number;
  max_days_ahead: number;
  max_active_per_phone: number;
  updated_at: string;
};

export type CourseRow = {
  id: string;
  slug: string;
  title: string;
  short_description: string | null;
  description: string | null;
  image_path: string | null;
  program: string[];
  duration_text: string | null;
  price_kgs: number | null;
  format: string | null;
  certificate_info: string | null;
  is_active: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
};

export type CourseApplicationRow = {
  id: string;
  course_id: string | null;
  course_title: string;
  full_name: string;
  phone_e164: string;
  comment: string | null;
  status: ApplicationStatus;
  admin_note: string | null;
  created_at: string;
  updated_at: string;
};

export type GalleryRow = {
  id: string;
  section: "works" | "education";
  category: WorkCategory | null;
  title: string | null;
  description: string | null;
  image_path: string;
  before_image_path: string | null;
  is_published: boolean;
  sort_order: number;
  created_at: string;
};

export type ReviewRow = {
  id: string;
  source: "salon" | "education";
  author_name: string;
  avatar_path: string | null;
  text: string;
  rating: number;
  review_date: string;
  is_published: boolean;
  created_at: string;
};

export type FaqItem = { q: string; a: string };

export type SiteSettingsRow = {
  id: boolean;
  studio_name: string;
  tagline: string | null;
  description: string | null;
  hero_title: string | null;
  hero_subtitle: string | null;
  hero_image_path: string | null;
  phone: string | null;
  whatsapp: string | null;
  instagram: string | null;
  telegram: string | null;
  address: string | null;
  map_embed_url: string | null;
  map_link: string | null;
  working_hours_text: string | null;
  owner_name: string | null;
  owner_photo_path: string | null;
  owner_bio: string | null;
  owner_experience: string | null;
  owner_achievements: string[];
  owner_education: string[];
  studio_history: string | null;
  education_hero_title: string | null;
  education_hero_subtitle: string | null;
  education_hero_image_path: string | null;
  education_teacher_text: string | null;
  education_benefits: string[];
  education_faq: Json;
  updated_at: string;
};

export type NotificationRow = {
  id: number;
  channel: "telegram";
  event_type: string;
  payload: Json;
  status: "pending" | "sent" | "failed";
  attempts: number;
  max_attempts: number;
  next_attempt_at: string;
  locked_until: string | null;
  last_error: string | null;
  created_at: string;
  sent_at: string | null;
};

export type AuditLogRow = {
  id: number;
  actor_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  details: Json;
  created_at: string;
};

export type ServiceMasterOption = {
  master_id: string;
  slug: string;
  full_name: string;
  job_title: string | null;
  photo_path: string | null;
  experience_years: number | null;
  price_kgs: number | null;
  duration_min: number;
  bookable: boolean;
};

export type Slot = { starts_at: string; ends_at: string };

export type PublicBooking = {
  status: BookingStatus;
  service_name: string;
  service_slug: string;
  master_name: string;
  master_slug: string;
  starts_at: string;
  ends_at: string;
  duration_min: number;
  price_kgs: number;
  client_name: string;
  client_phone_masked: string;
  comment: string | null;
  hold_expires_at: string | null;
  cancel_reason: string | null;
  created_at: string;
  payment_status: PaymentStatus | null;
  amount_kgs: number | null;
  reported_at: string | null;
  qr_path: string | null;
  recipient_name: string | null;
  instructions: string | null;
  server_now: string;
};

export type DashboardStats = {
  today_bookings: number;
  week_bookings: number;
  clients_total: number;
  clients_new_month: number;
  payments_pending: number;
  payments_awaiting: number;
  payments_paid_month: number;
  revenue_month: number;
  revenue_total: number;
  applications_new: number;
  notifications_failed: number;
  notifications_pending: number;
  series: { date: string; bookings: number; revenue: number }[];
};

export type CalendarData = {
  windows: {
    master_id: string;
    date: string;
    work_start: string;
    work_end: string;
    blocks: { start: string; end: string }[];
  }[];
  bookings: {
    id: string;
    master_id: string;
    starts_at: string;
    ends_at: string;
    status: BookingStatus;
    service_name: string;
    client_name: string;
    client_phone: string;
    payment_status: PaymentStatus | null;
  }[];
};

export type Database = {
  public: {
    Tables: {
      profiles: Table<ProfileRow, "id">;
      services: Table<ServiceRow, "slug" | "name" | "duration_min" | "category">;
      masters: Table<MasterRow, "slug" | "full_name">;
      master_services: Table<MasterServiceRow, "master_id" | "service_id">;
      master_working_hours: Table<WorkingHoursRow, "master_id" | "weekday" | "start_time" | "end_time">;
      master_breaks: Table<BreakRow, "master_id" | "start_time" | "end_time">;
      master_time_off: Table<TimeOffRow, "master_id" | "kind" | "start_date" | "end_date">;
      clients: Table<ClientRow, "full_name" | "phone_e164">;
      bookings: Table<
        BookingRow,
        | "client_id"
        | "master_id"
        | "service_id"
        | "starts_at"
        | "ends_at"
        | "blocks_until"
        | "duration_min"
        | "price_kgs"
        | "service_name"
        | "master_name"
        | "client_name"
        | "client_phone"
      >;
      booking_history: Table<BookingHistoryRow, "booking_id" | "actor_kind" | "action">;
      payments: Table<PaymentRow, "booking_id" | "amount_kgs">;
      payment_settings: Table<PaymentSettingsRow>;
      booking_settings: Table<BookingSettingsRow>;
      courses: Table<CourseRow, "slug" | "title">;
      course_applications: Table<CourseApplicationRow, "course_title" | "full_name" | "phone_e164">;
      gallery: Table<GalleryRow, "image_path">;
      reviews: Table<ReviewRow, "author_name" | "text" | "rating">;
      site_settings: Table<SiteSettingsRow>;
      notification_outbox: Table<NotificationRow, "event_type" | "payload">;
      audit_logs: Table<AuditLogRow, "action" | "entity_type">;
      rate_limits: Table<{ key: string; window_start: string; count: number }, "key" | "window_start" | "count">;
    };
    Views: Record<never, never>;
    Functions: {
      is_admin: { Args: Record<never, never>; Returns: boolean };
      get_available_slots: {
        Args: { p_master_id: string; p_service_id: string; p_date: string };
        Returns: Slot[];
      };
      get_available_dates: {
        Args: { p_master_id: string; p_service_id: string; p_from: string; p_to: string };
        Returns: string[];
      };
      get_service_masters: { Args: { p_service_id: string }; Returns: ServiceMasterOption[] };
      create_booking_hold: {
        Args: {
          p_master_id: string;
          p_service_id: string;
          p_starts_at: string;
          p_client_name: string;
          p_client_phone: string;
          p_comment?: string | null;
        };
        Returns: { booking_id: string; public_token: string; hold_expires_at: string }[];
      };
      get_booking_public: { Args: { p_token: string }; Returns: Json };
      report_payment: { Args: { p_token: string }; Returns: string };
      submit_course_application: {
        Args: { p_course_id: string; p_full_name: string; p_phone: string; p_comment?: string | null };
        Returns: string;
      };
      check_rate_limit: {
        Args: { p_key: string; p_limit: number; p_window_seconds: number };
        Returns: boolean;
      };
      expire_holds: { Args: Record<never, never>; Returns: number };
      enqueue_verification_reminders: { Args: Record<never, never>; Returns: number };
      claim_notifications: { Args: { p_limit?: number }; Returns: NotificationRow[] };
      complete_notification: {
        Args: { p_id: number; p_success: boolean; p_error?: string | null };
        Returns: undefined;
      };
      admin_confirm_payment: { Args: { p_booking_id: string }; Returns: undefined };
      admin_reject_payment: { Args: { p_booking_id: string; p_reason?: string | null }; Returns: undefined };
      admin_refund_payment: { Args: { p_booking_id: string; p_reason?: string | null }; Returns: undefined };
      admin_cancel_booking: { Args: { p_booking_id: string; p_reason?: string | null }; Returns: undefined };
      admin_reschedule_booking: {
        Args: { p_booking_id: string; p_new_starts_at: string; p_new_master_id?: string | null };
        Returns: undefined;
      };
      admin_set_booking_outcome: {
        Args: { p_booking_id: string; p_status: BookingStatus };
        Returns: undefined;
      };
      admin_get_reschedule_slots: {
        Args: { p_booking_id: string; p_master_id: string | null; p_date: string };
        Returns: Slot[];
      };
      admin_dashboard_stats: { Args: Record<never, never>; Returns: Json };
      admin_calendar: {
        Args: { p_from: string; p_to: string; p_master_id?: string | null };
        Returns: Json;
      };
      admin_retry_notification: { Args: { p_id: number }; Returns: undefined };
      admin_write_audit: {
        Args: { p_action: string; p_entity_type: string; p_entity_id: string; p_details?: Json };
        Returns: undefined;
      };
    };
    Enums: {
      booking_status: BookingStatus;
      payment_status: PaymentStatus;
    };
    CompositeTypes: Record<never, never>;
  };
};
