import { Star } from "lucide-react";
import { EmptyState } from "@/components/common/empty-state";
import { storageUrl } from "@/lib/storage";
import { formatDate } from "@/lib/datetime";
import type { ReviewRow } from "@/types/database";
import Image from "next/image";

function Stars({ rating }: { rating: number }) {
  return (
    <div className="flex gap-0.5" role="img" aria-label={`Оценка ${rating} из 5`}>
      {Array.from({ length: 5 }, (_, i) => (
        <Star key={i} className={i < rating ? "size-4 fill-gold text-gold" : "size-4 text-border"} />
      ))}
    </div>
  );
}

export function ReviewsList({ reviews, limit }: { reviews: ReviewRow[]; limit?: number }) {
  if (reviews.length === 0) {
    return <EmptyState title="Отзывы появятся здесь" description="Отзывы клиентов публикуются администратором после проверки." />;
  }
  const list = limit ? reviews.slice(0, limit) : reviews;
  return (
    <ul className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
      {list.map((r) => {
        const avatar = storageUrl(r.avatar_path);
        return (
          <li key={r.id}>
            <figure className="flex h-full flex-col gap-5 rounded-xl border border-border bg-card p-5 sm:p-7">
              <Stars rating={r.rating} />
              <blockquote className="flex-1 text-base leading-relaxed text-foreground/90 sm:text-lg">
                «{r.text}»
              </blockquote>
              <figcaption className="flex items-center gap-3 border-t border-border pt-5">
                <span className="relative flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-full border border-gold/30 bg-graphite font-display text-gold">
                  {avatar ? (
                    <Image src={avatar} alt="" fill sizes="44px" className="object-cover" />
                  ) : (
                    r.author_name.slice(0, 1).toUpperCase()
                  )}
                </span>
                <span>
                  <span className="block text-sm text-foreground">{r.author_name}</span>
                  <time dateTime={r.review_date} className="text-xs text-muted-foreground">
                    {formatDate(r.review_date)}
                  </time>
                </span>
              </figcaption>
            </figure>
          </li>
        );
      })}
    </ul>
  );
}
