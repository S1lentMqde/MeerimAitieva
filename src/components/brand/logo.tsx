import Link from "next/link";
import { cn } from "@/lib/utils";

export function Logo({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <Link
      href="/"
      className={cn("group inline-flex items-center gap-3", className)}
      aria-label="Мээрим Айтиева — на главную"
    >
      <span
        aria-hidden
        className="flex size-9 shrink-0 items-center justify-center rounded-full border border-gold/50 font-display text-[0.8rem] text-gold transition-colors group-hover:border-gold group-hover:bg-gold/10"
      >
        МА
      </span>
      {!compact && (
        <span className="flex min-w-0 flex-col leading-none">
          <span className="font-display text-[0.95rem] whitespace-nowrap text-foreground sm:text-[1.1rem]">Мээрим Айтиева</span>
          <span className="mt-1 text-[0.55rem] tracking-[0.3em] text-muted-foreground uppercase">
            beauty studio
          </span>
        </span>
      )}
    </Link>
  );
}
