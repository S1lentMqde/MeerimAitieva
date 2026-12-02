"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useState } from "react";
import {
  Bell,
  CalendarDays,
  ClipboardList,
  GraduationCap,
  Images,
  LayoutDashboard,
  Menu,
  QrCode,
  Scissors,
  Settings,
  Star,
  UserRound,
  Users,
} from "lucide-react";
import { useAdminHref } from "@/components/admin/admin-base";
import { buttonVariants } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

const ITEMS = [
  { sub: "/", label: "Обзор", icon: LayoutDashboard },
  { sub: "/bookings", label: "Записи", icon: ClipboardList },
  { sub: "/calendar", label: "Календарь", icon: CalendarDays },
  { sub: "/masters", label: "Мастера", icon: Users },
  { sub: "/services", label: "Услуги", icon: Scissors },
  { sub: "/clients", label: "Клиенты", icon: UserRound },
  { sub: "/payments", label: "Оплата и QR", icon: QrCode },
  { sub: "/courses", label: "Обучение", icon: GraduationCap },
  { sub: "/gallery", label: "Галерея", icon: Images },
  { sub: "/reviews", label: "Отзывы", icon: Star },
  { sub: "/notifications", label: "Уведомления", icon: Bell },
  { sub: "/settings", label: "Настройки сайта", icon: Settings },
] as const;

function Items({ pathname, onNavigate }: { pathname: string | null; onNavigate?: () => void }) {
  const href = useAdminHref();
  return ITEMS.map((item) => {
    const target = href(item.sub);
    const active = pathname
      ? item.sub === "/"
        ? pathname === target
        : pathname === target || pathname.startsWith(`${target}/`)
      : false;
    return (
      <Link
        key={item.sub}
        href={target}
        onClick={onNavigate}
        aria-current={active ? "page" : undefined}
        className={cn(
          "flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
          active && "bg-gold/10 text-champagne",
        )}
      >
        <item.icon className="size-4" />
        {item.label}
      </Link>
    );
  });
}

function ActiveItems(props: { onNavigate?: () => void }) {
  return <Items {...props} pathname={usePathname()} />;
}

function NavList(props: { onNavigate?: () => void }) {
  return (
    <nav aria-label="Разделы панели" className="flex flex-col gap-0.5">
      <Suspense fallback={<Items {...props} pathname={null} />}>
        <ActiveItems {...props} />
      </Suspense>
    </nav>
  );
}

export function AdminSidebar() {
  return <NavList />;
}

export function AdminMobileNav() {
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger className={cn(buttonVariants({ variant: "ghost", size: "icon-lg" }), "lg:hidden")} aria-label="Меню панели">
        <Menu className="size-5" />
      </SheetTrigger>
      <SheetContent side="left" className="w-72 bg-background p-4">
        <SheetTitle className="mb-4 px-3 font-display text-xl">Панель управления</SheetTitle>
        <NavList onNavigate={() => setOpen(false)} />
      </SheetContent>
    </Sheet>
  );
}
