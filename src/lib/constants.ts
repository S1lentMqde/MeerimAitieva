import type {
  ApplicationStatus,
  BookingStatus,
  PaymentStatus,
  TimeOffKind,
  WorkCategory,
} from "@/types/database";

export const CATEGORY_LABELS: Record<WorkCategory, string> = {
  brows: "Перманентный макияж бровей",
  lips: "Перманентный макияж губ",
  eyeliner: "Стрелки",
  lash_line: "Межресничка",
  laser_removal: "Лазерное удаление",
  correction: "Коррекция и перекрытие",
  lashes: "Ресницы",
  lamination: "Ламинирование",
};

export const CATEGORIES = Object.keys(CATEGORY_LABELS) as WorkCategory[];

/** Категории фильтра галереи (как в ТЗ) */
export const GALLERY_CATEGORIES: WorkCategory[] = [
  "brows",
  "lips",
  "eyeliner",
  "lash_line",
  "laser_removal",
  "lashes",
  "lamination",
  "correction",
];

export const BOOKING_STATUS_LABELS: Record<BookingStatus, string> = {
  held: "Ожидает оплаты",
  awaiting_verification: "Оплата на проверке",
  confirmed: "Подтверждена",
  completed: "Завершена",
  no_show: "Клиент не пришёл",
  cancelled: "Отменена",
  expired: "Бронь истекла",
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  pending: "Ожидает оплаты",
  awaiting_verification: "Клиент сообщил об оплате",
  paid: "Оплачено",
  rejected: "Оплата не подтверждена",
  refunded: "Возврат",
};

export const APPLICATION_STATUS_LABELS: Record<ApplicationStatus, string> = {
  new: "Новая",
  contacted: "Связались",
  enrolled: "Записан(а)",
  rejected: "Отказ",
  archived: "Архив",
};

export const TIME_OFF_LABELS: Record<TimeOffKind, string> = {
  vacation: "Отпуск",
  day_off: "Выходной",
  closed: "Закрыто",
  custom_hours: "Особые часы",
};

export const NAV_LINKS = [
  { href: "/", label: "Главная" },
  { href: "/services", label: "Услуги" },
  { href: "/masters", label: "Наши мастера" },
  { href: "/gallery", label: "Наши работы" },
  { href: "/education", label: "Обучение" },
  { href: "/reviews", label: "Отзывы" },
  { href: "/contacts", label: "Контакты" },
] as const;
