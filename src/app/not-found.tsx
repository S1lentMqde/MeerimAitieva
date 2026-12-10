import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function NotFound() {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-6 px-6 text-center">
      <p className="eyebrow">Ошибка 404</p>
      <h1 className="font-display text-[1.85rem] leading-tight sm:text-5xl">Страница не найдена</h1>
      <p className="max-w-md text-muted-foreground">Возможно, ссылка устарела или была введена с ошибкой.</p>
      <Link href="/" className={cn(buttonVariants({ variant: "gold", size: "xl" }))}>
        На главную
      </Link>
    </main>
  );
}
