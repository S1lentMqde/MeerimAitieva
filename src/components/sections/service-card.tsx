import Link from "next/link";
import { Clock } from "lucide-react";
import { MediaImage } from "@/components/common/media-image";
import { Price } from "@/components/common/price";
import { buttonVariants } from "@/components/ui/button";
import { CATEGORY_LABELS } from "@/lib/constants";
import { formatDuration } from "@/lib/datetime";
import { cn } from "@/lib/utils";
import type { ServiceRow } from "@/types/database";

export function ServiceCard({ service, priority = false }: { service: ServiceRow; priority?: boolean }) {
  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-xl border border-border bg-card transition-colors duration-300 hover:border-gold/40">
      <Link href={`/services/${service.slug}`} className="relative block aspect-[4/3] overflow-hidden" tabIndex={-1}>
        <MediaImage
          path={service.image_path}
          alt={service.name}
          sizes="(min-width: 1280px) 400px, (min-width: 640px) 50vw, 100vw"
          priority={priority}
          className="transition-transform duration-700 ease-out group-hover:scale-[1.04]"
          placeholderLabel={CATEGORY_LABELS[service.category]}
        />
      </Link>
      <div className="flex flex-1 flex-col gap-4 p-5 sm:p-6">
        <p className="eyebrow text-[0.62rem]">{CATEGORY_LABELS[service.category]}</p>
        <h3 className="font-display text-xl leading-snug text-foreground sm:text-[1.35rem]">
          <Link href={`/services/${service.slug}`} className="transition-colors hover:text-champagne">
            {service.name}
          </Link>
        </h3>
        {service.short_description && (
          <p className="line-clamp-3 text-sm leading-relaxed text-muted-foreground">{service.short_description}</p>
        )}
        <div className="mt-auto flex flex-wrap items-end justify-between gap-x-4 gap-y-2 border-t border-border pt-4">
          <Price amount={service.price_kgs} />
          <span className="flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
            <Clock className="size-3.5 text-gold" /> {formatDuration(service.duration_min)}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Link
            href={`/services/${service.slug}`}
            className={cn(buttonVariants({ variant: "gold-outline", size: "lg-pill" }), "w-full px-2 sm:px-3")}
          >
            Подробнее
          </Link>
          <Link
            href={`/booking?service=${service.slug}`}
            className={cn(buttonVariants({ variant: "gold", size: "lg-pill" }), "w-full px-2 sm:px-3")}
          >
            Записаться
          </Link>
        </div>
      </div>
    </article>
  );
}
