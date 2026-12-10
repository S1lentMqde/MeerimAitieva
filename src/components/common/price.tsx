import { formatKgs } from "@/lib/money";
import { cn } from "@/lib/utils";

export function Price({ amount, className }: { amount: number | null; className?: string }) {
  if (amount === null) {
    return <span className={cn("text-sm text-muted-foreground", className)}>Стоимость уточняется</span>;
  }
  return <span className={cn("font-display text-xl whitespace-nowrap text-champagne sm:text-2xl", className)}>{formatKgs(amount)}</span>;
}
