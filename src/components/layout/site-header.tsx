"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Menu } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { NavLinks } from "@/components/layout/nav-links";
import { buttonVariants } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={cn(
        "sticky top-0 z-40 w-full transition-[background-color,border-color,backdrop-filter] duration-300",
        scrolled ? "border-b border-border bg-background/85 backdrop-blur-md" : "border-b border-transparent",
      )}
    >
      <div className="container-page flex h-16 items-center justify-between gap-3 sm:gap-6 lg:h-20">
        <Logo className="min-w-0" />

        <nav aria-label="Основная навигация" className="hidden items-center gap-6 xl:flex">
          <NavLinks variant="desktop" />
        </nav>

        <div className="flex items-center gap-2">
          <Link href="/booking" className={cn(buttonVariants({ variant: "gold", size: "lg-pill" }), "hidden sm:inline-flex")}>
            Записаться
          </Link>
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger
              className={cn(buttonVariants({ variant: "ghost", size: "icon-lg" }), "size-11 xl:hidden")}
              aria-label="Открыть меню"
            >
              <Menu className="size-5" />
            </SheetTrigger>
            <SheetContent side="right" className="w-[85%] border-border bg-background p-0 sm:max-w-sm">
              <SheetTitle className="sr-only">Меню</SheetTitle>
              <div className="flex h-16 items-center px-6">
                <Logo compact />
              </div>
              <nav aria-label="Мобильная навигация" className="flex flex-col px-6 pt-4">
                <NavLinks variant="mobile" onNavigate={() => setOpen(false)} />
              </nav>
              <div className="mt-auto p-6">
                <Link
                  href="/booking"
                  onClick={() => setOpen(false)}
                  className={cn(buttonVariants({ variant: "gold", size: "xl" }), "w-full")}
                >
                  Записаться на процедуру
                </Link>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
