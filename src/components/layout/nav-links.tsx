"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { NAV_LINKS } from "@/lib/constants";
import { cn } from "@/lib/utils";

type Variant = "desktop" | "mobile";

function isActive(pathname: string | null, href: string) {
  if (!pathname) return false;
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

const styles: Record<Variant, { base: string; active: string }> = {
  desktop: {
    base: "relative text-[0.74rem] tracking-[0.08em] whitespace-nowrap text-muted-foreground uppercase transition-colors hover:text-foreground after:absolute after:-bottom-1.5 after:left-0 after:h-px after:w-0 after:bg-gold after:transition-all hover:after:w-full",
    active: "text-foreground after:w-full",
  },
  mobile: {
    base: "border-b border-border py-4 font-display text-lg text-foreground/85 transition-colors hover:text-gold",
    active: "text-gold",
  },
};

function Links({ variant, pathname, onNavigate }: { variant: Variant; pathname: string | null; onNavigate?: () => void }) {
  return NAV_LINKS.map((link) => {
    const active = isActive(pathname, link.href);
    return (
      <Link
        key={link.href}
        href={link.href}
        onClick={onNavigate}
        aria-current={active ? "page" : undefined}
        className={cn(styles[variant].base, active && styles[variant].active)}
      >
        {link.label}
      </Link>
    );
  });
}

function ActiveLinks(props: { variant: Variant; onNavigate?: () => void }) {
  const pathname = usePathname();
  return <Links {...props} pathname={pathname} />;
}

/**
 * Подсветка текущего раздела зависит от URL, поэтому находится внутри Suspense:
 * статическая оболочка страницы рендерится сразу со ссылками без подсветки.
 */
export function NavLinks(props: { variant: Variant; onNavigate?: () => void }) {
  return (
    <Suspense fallback={<Links {...props} pathname={null} />}>
      <ActiveLinks {...props} />
    </Suspense>
  );
}
