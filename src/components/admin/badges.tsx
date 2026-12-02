import { APPLICATION_STATUS_LABELS, BOOKING_STATUS_LABELS, PAYMENT_STATUS_LABELS } from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { ApplicationStatus, BookingStatus, PaymentStatus } from "@/types/database";

type Tone = "neutral" | "pending" | "success" | "danger" | "info";

const TONE: Record<Tone, string> = {
  neutral: "border-border text-muted-foreground",
  pending: "border-warning/40 bg-warning/10 text-warning",
  success: "border-success/40 bg-success/10 text-success",
  danger: "border-destructive/40 bg-destructive/10 text-destructive",
  info: "border-gold/40 bg-gold/10 text-champagne",
};

// Статус всегда передаётся текстом, не только цветом
export function Pill({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  return (
    <span className={cn("inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs", TONE[tone])}>
      {children}
    </span>
  );
}

const BOOKING_TONE: Record<BookingStatus, Tone> = {
  held: "pending",
  awaiting_verification: "info",
  confirmed: "success",
  completed: "neutral",
  no_show: "danger",
  cancelled: "danger",
  expired: "neutral",
};

const PAYMENT_TONE: Record<PaymentStatus, Tone> = {
  pending: "pending",
  awaiting_verification: "info",
  paid: "success",
  rejected: "danger",
  refunded: "neutral",
};

const APPLICATION_TONE: Record<ApplicationStatus, Tone> = {
  new: "info",
  contacted: "pending",
  enrolled: "success",
  rejected: "danger",
  archived: "neutral",
};

export function BookingStatusBadge({ status }: { status: BookingStatus }) {
  return <Pill tone={BOOKING_TONE[status]}>{BOOKING_STATUS_LABELS[status]}</Pill>;
}

export function PaymentStatusBadge({ status }: { status: PaymentStatus | null | undefined }) {
  if (!status) return <Pill tone="neutral">—</Pill>;
  return <Pill tone={PAYMENT_TONE[status]}>{PAYMENT_STATUS_LABELS[status]}</Pill>;
}

export function ApplicationStatusBadge({ status }: { status: ApplicationStatus }) {
  return <Pill tone={APPLICATION_TONE[status]}>{APPLICATION_STATUS_LABELS[status]}</Pill>;
}
