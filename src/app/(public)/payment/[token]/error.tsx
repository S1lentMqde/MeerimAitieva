"use client";

import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Страница ошибки оплаты */
export default function PaymentError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <section className="container-page flex min-h-[60vh] flex-col items-center justify-center gap-6 py-20 text-center">
      <span className="flex size-14 items-center justify-center rounded-full border border-destructive/40 text-destructive">
        <AlertTriangle className="size-6" />
      </span>
      <h1 className="font-display text-2xl leading-tight sm:text-4xl">Не удалось открыть страницу оплаты</h1>
      <p className="max-w-md text-muted-foreground">
        Ваша бронь не потеряна. Попробуйте обновить страницу. Если ошибка повторяется, свяжитесь с администратором.
      </p>
      <div className="flex flex-col gap-3 sm:flex-row">
        <Button variant="gold" size="xl" onClick={reset}>
          Попробовать снова
        </Button>
        <Link href="/contacts" className={cn(buttonVariants({ variant: "gold-outline", size: "xl" }))}>
          Контакты
        </Link>
      </div>
    </section>
  );
}
