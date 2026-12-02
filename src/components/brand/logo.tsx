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
        className="flex size-9 items-center justify-center rounded-full border border-gold/50 font-display text-[1.05rem] text-gold transition-colors group-hover:border-gold group-hover:bg-gold/10"
      >
        МА
      </span>
      {!compact && (
        <span className="flex flex-col leading-none">
          <span className="font-display text-[1.35rem] tracking-wide text-foreground">Мээрим Айтиева</span>
          <span className="mt-1 text-[0.58rem] tracking-[0.34em] text-muted-foreground uppercase">
            beauty studio
          </span>
        </span>
      )}
    </Link>
  );
}
