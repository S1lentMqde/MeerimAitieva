"use client";

import { Button } from "@/components/ui/button";

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-6 px-6 text-center">
      <p className="eyebrow">Что-то пошло не так</p>
      <h1 className="font-display text-[1.85rem] leading-tight sm:text-5xl">Не удалось загрузить страницу</h1>
      <p className="max-w-md text-muted-foreground">Попробуйте обновить страницу через несколько секунд.</p>
      <Button variant="gold" size="xl" onClick={reset}>
        Обновить
      </Button>
    </main>
  );
}
