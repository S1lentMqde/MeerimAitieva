import type { Metadata } from "next";
import Link from "next/link";
import { io } from "next/cache";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { AdminPageHeader } from "@/components/admin/page-header";
import { buttonVariants } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { Button } from "@/components/ui/button";
import { getAdminMasters, getCalendar } from "@/features/admin/queries";
import { adminHref } from "@/lib/admin-path";
import { BOOKING_STATUS_LABELS } from "@/lib/constants";
import { WEEKDAYS, addDaysToKey, dateKeyToLocalDate, formatDateKey, formatTime, toDateKey, todayKey } from "@/lib/datetime";
import { cn } from "@/lib/utils";
import type { CalendarData } from "@/types/database";

export const metadata: Metadata = { title: "Календарь" };

type View = "day" | "week" | "month";
const DAY_START = 8 * 60;
const DAY_END = 21 * 60;
const PX_PER_MIN = 0.9;

const toMin = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};
const isoWeekday = (key: string) => ((dateKeyToLocalDate(key).getDay() + 6) % 7) + 1;
const startOfWeekKey = (key: string) => addDaysToKey(key, 1 - isoWeekday(key));

function range(view: View, anchor: string): { from: string; to: string; days: string[] } {
  if (view === "day") return { from: anchor, to: anchor, days: [anchor] };
  if (view === "week") {
    const from = startOfWeekKey(anchor);
    const days = Array.from({ length: 7 }, (_, i) => addDaysToKey(from, i));
    return { from, to: days[6], days };
  }
  const first = `${anchor.slice(0, 7)}-01`;
  const gridStart = startOfWeekKey(first);
  const days = Array.from({ length: 42 }, (_, i) => addDaysToKey(gridStart, i));
  return { from: days[0], to: days[41], days };
}

function shift(view: View, anchor: string, dir: 1 | -1): string {
  if (view === "day") return addDaysToKey(anchor, dir);
  if (view === "week") return addDaysToKey(anchor, 7 * dir);
  const [y, m] = anchor.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + dir, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-01`;
}

const STATUS_STYLE: Record<string, string> = {
  held: "border-warning/60 bg-warning/15",
  awaiting_verification: "border-gold/70 bg-gold/20",
  confirmed: "border-success/60 bg-success/15",
  completed: "border-border bg-muted",
  no_show: "border-destructive/50 bg-destructive/10",
};

export default async function CalendarPage({ searchParams }: PageProps<"/cp-internal/calendar">) {
  const sp = await searchParams;
  // «Сегодня» зависит от текущего времени — вычисляется только в запросе, не при пререндере
  await io();
  const view: View = sp.view === "week" || sp.view === "month" ? sp.view : "day";
  const anchor = typeof sp.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.date) ? sp.date : todayKey();
  const masterParam = typeof sp.master === "string" && /^[0-9a-f-]{36}$/i.test(sp.master) ? sp.master : null;

  const { from, to, days } = range(view, anchor);
  const [masters, data] = await Promise.all([getAdminMasters(), getCalendar(from, to, masterParam)]);
  const shown = masters.filter((m) => m.is_active && (!masterParam || m.id === masterParam));

  const href = (changes: Partial<{ view: View; date: string; master: string | null }>) => {
    const qs = new URLSearchParams({ view, date: anchor });
    if (masterParam) qs.set("master", masterParam);
    for (const [k, v] of Object.entries(changes)) {
      if (v) qs.set(k, v);
      else qs.delete(k);
    }
    return `${adminHref("/calendar")}?${qs}`;
  };

  const title =
    view === "month"
      ? dateKeyToLocalDate(anchor).toLocaleDateString("ru-RU", { month: "long", year: "numeric" })
      : view === "week"
        ? `${formatDateKey(days[0])} – ${formatDateKey(days[6])}`
        : formatDateKey(anchor);

  return (
    <>
      <AdminPageHeader title="Календарь" description="Светлое — рабочее время мастера, штриховка — перерывы, блоки — записи" />
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <div className="flex rounded-lg border border-border p-0.5">
          {(["day", "week", "month"] as View[]).map((v) => (
            <Link key={v} href={href({ view: v })} className={cn("rounded-md px-3 py-1.5 text-sm", v === view ? "bg-gold/15 text-champagne" : "text-muted-foreground hover:text-foreground")}>
              {v === "day" ? "День" : v === "week" ? "Неделя" : "Месяц"}
            </Link>
          ))}
        </div>
        <div className="flex items-center gap-1">
          <Link href={href({ date: shift(view, anchor, -1) })} className={cn(buttonVariants({ variant: "outline", size: "icon" }))} aria-label="Назад"><ChevronLeft /></Link>
          <Link href={href({ date: todayKey() })} className={cn(buttonVariants({ variant: "outline", size: "default" }))}>Сегодня</Link>
          <Link href={href({ date: shift(view, anchor, 1) })} className={cn(buttonVariants({ variant: "outline", size: "icon" }))} aria-label="Вперёд"><ChevronRight /></Link>
        </div>
        <p className="font-display text-xl capitalize">{title}</p>
        <form method="get" className="ml-auto flex items-center gap-2">
          <input type="hidden" name="view" value={view} />
          <input type="hidden" name="date" value={anchor} />
          <NativeSelect name="master" defaultValue={masterParam ?? ""} aria-label="Мастер">
            <option value="">Все мастера</option>
            {masters.filter((m) => m.is_active).map((m) => <option key={m.id} value={m.id}>{m.full_name}</option>)}
          </NativeSelect>
          <Button type="submit" variant="outline">Показать</Button>
        </form>
      </div>

      {shown.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border p-10 text-center text-muted-foreground">Нет активных мастеров.</p>
      ) : view === "month" ? (
        <MonthGrid days={days} anchor={anchor} data={data} dayHref={(d) => href({ view: "day", date: d })} />
      ) : (
        <TimeGrid days={days} masters={shown.map((m) => ({ id: m.id, name: m.full_name }))} data={data} />
      )}
    </>
  );
}

function MonthGrid({ days, anchor, data, dayHref }: { days: string[]; anchor: string; data: CalendarData; dayHref: (d: string) => string }) {
  const month = anchor.slice(0, 7);
  const counts = new Map<string, number>();
  for (const b of data.bookings) {
    const key = toDateKey(b.starts_at);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const working = new Set(data.windows.map((w) => w.date));
  const today = todayKey();
  return (
    <div className="overflow-hidden rounded-xl border border-border">
      <div className="grid grid-cols-7 bg-muted/50 text-center text-xs text-muted-foreground">
        {WEEKDAYS.map((d) => <div key={d.iso} className="py-2">{d.short}</div>)}
      </div>
      <div className="grid grid-cols-7 gap-px bg-border">
        {days.map((d) => {
          const n = counts.get(d) ?? 0;
          return (
            <Link
              key={d}
              href={dayHref(d)}
              className={cn(
                "flex min-h-20 flex-col gap-1 bg-card p-2 text-sm hover:bg-muted/60 sm:min-h-24",
                d.slice(0, 7) !== month && "opacity-40",
                !working.has(d) && "bg-background",
              )}
            >
              <span className={cn("tabular-nums", d === today && "text-gold")}>{Number(d.slice(8))}</span>
              {n > 0 && <span className="mt-auto rounded bg-gold/15 px-1.5 py-0.5 text-xs text-champagne">{n} зап.</span>}
              {!working.has(d) && <span className="mt-auto text-[0.65rem] text-muted-foreground">выходной</span>}
            </Link>
          );
        })}
      </div>
    </div>
  );
}

function TimeGrid({ days, masters, data }: { days: string[]; masters: { id: string; name: string }[]; data: CalendarData }) {
  const height = (DAY_END - DAY_START) * PX_PER_MIN;
  const hours = Array.from({ length: (DAY_END - DAY_START) / 60 + 1 }, (_, i) => DAY_START / 60 + i);
  const columns = days.flatMap((d) => masters.map((m) => ({ day: d, master: m })));
  const top = (min: number) => (Math.min(Math.max(min, DAY_START), DAY_END) - DAY_START) * PX_PER_MIN;

  return (
    <div className="overflow-x-auto rounded-xl border border-border bg-card">
      <div className="flex" style={{ minWidth: 64 + columns.length * (masters.length > 1 || days.length > 1 ? 130 : 260) }}>
        <div className="w-16 shrink-0 border-r border-border">
          <div className="h-14 border-b border-border" />
          <div className="relative" style={{ height }}>
            {hours.map((h) => (
              <span key={h} className="absolute right-2 -translate-y-1/2 text-[0.65rem] text-muted-foreground tabular-nums" style={{ top: (h * 60 - DAY_START) * PX_PER_MIN }}>
                {String(h).padStart(2, "0")}:00
              </span>
            ))}
          </div>
        </div>
        {columns.map(({ day, master }) => {
          const window = data.windows.find((w) => w.date === day && w.master_id === master.id);
          const bookings = data.bookings.filter((b) => b.master_id === master.id && toDateKey(b.starts_at) === day);
          return (
            <div key={`${day}-${master.id}`} className="min-w-0 flex-1 border-r border-border last:border-r-0">
              <div className="flex h-14 flex-col justify-center border-b border-border px-2 text-xs">
                <span className="truncate text-foreground">{master.name}</span>
                <span className="text-muted-foreground">{WEEKDAYS[isoWeekday(day) - 1].short}, {formatDateKey(day).slice(0, 5)}</span>
              </div>
              <div className="relative bg-background" style={{ height }}>
                {hours.map((h) => (
                  <div key={h} className="absolute inset-x-0 border-t border-border/40" style={{ top: (h * 60 - DAY_START) * PX_PER_MIN }} />
                ))}
                {window && (
                  <div
                    className="absolute inset-x-0 bg-white/[0.045]"
                    style={{ top: top(toMin(window.work_start)), height: top(toMin(window.work_end)) - top(toMin(window.work_start)) }}
                    title={`Рабочее время ${window.work_start.slice(0, 5)}–${window.work_end.slice(0, 5)}`}
                  />
                )}
                {window?.blocks.map((bl, i) => (
                  <div
                    key={i}
                    className="absolute inset-x-0 bg-[repeating-linear-gradient(45deg,transparent,transparent_4px,rgb(255_255_255/0.07)_4px,rgb(255_255_255/0.07)_8px)]"
                    style={{ top: top(toMin(bl.start)), height: top(toMin(bl.end)) - top(toMin(bl.start)) }}
                    title={`Перерыв ${bl.start.slice(0, 5)}–${bl.end.slice(0, 5)}`}
                  />
                ))}
                {!window && <p className="absolute inset-x-0 top-4 text-center text-xs text-muted-foreground">Выходной</p>}
                {bookings.map((b) => {
                  const s = toMin(formatTime(b.starts_at));
                  const e = toMin(formatTime(b.ends_at)) || 24 * 60;
                  return (
                    <Link
                      key={b.id}
                      href={adminHref(`/bookings/${b.id}`)}
                      className={cn("absolute inset-x-1 overflow-hidden rounded-md border px-1.5 py-1 text-[0.7rem] leading-tight hover:brightness-125", STATUS_STYLE[b.status])}
                      style={{ top: top(s) + 1, height: Math.max(22, top(e) - top(s) - 2) }}
                      title={`${formatTime(b.starts_at)}–${formatTime(b.ends_at)} · ${b.client_name} · ${b.service_name} · ${BOOKING_STATUS_LABELS[b.status]}`}
                    >
                      <span className="block font-medium tabular-nums">{formatTime(b.starts_at)} {b.client_name}</span>
                      <span className="block truncate text-muted-foreground">{b.service_name}</span>
                      <span className="block truncate">{BOOKING_STATUS_LABELS[b.status]}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
