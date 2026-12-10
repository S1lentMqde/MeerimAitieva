import Link from "next/link";
import { MediaImage } from "@/components/common/media-image";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { MasterWithServices } from "@/features/content/queries";

export function experienceLabel(years: number | null): string | null {
  if (years === null) return null;
  const mod10 = years % 10;
  const mod100 = years % 100;
  const word =
    mod10 === 1 && mod100 !== 11 ? "год" : mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14) ? "года" : "лет";
  return `Опыт ${years} ${word}`;
}

export function MasterCard({ master }: { master: MasterWithServices }) {
  const tags = master.specializations.length > 0 ? master.specializations : master.services.map((s) => s.name);
  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-xl border border-border bg-card transition-colors hover:border-gold/40">
      <Link href={`/masters/${master.slug}`} className="relative block aspect-[4/5] overflow-hidden" tabIndex={-1}>
        <MediaImage
          path={master.photo_path}
          alt={master.full_name}
          sizes="(min-width: 1280px) 400px, (min-width: 640px) 50vw, 100vw"
          className="transition-transform duration-700 group-hover:scale-[1.03]"
          placeholderLabel="Фото мастера"
        />
        <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/80 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 p-5 sm:p-6">
          <h3 className="font-display text-2xl leading-tight text-foreground">{master.full_name}</h3>
          {master.job_title && <p className="mt-1 text-sm text-champagne">{master.job_title}</p>}
        </div>
      </Link>
      <div className="flex flex-1 flex-col gap-4 p-5 sm:p-6">
        {experienceLabel(master.experience_years) && (
          <p className="eyebrow text-[0.62rem]">{experienceLabel(master.experience_years)}</p>
        )}
        {master.bio && <p className="line-clamp-3 text-sm leading-relaxed text-muted-foreground">{master.bio}</p>}
        {tags.length > 0 && (
          <ul className="flex flex-wrap gap-2" aria-label="Специализации">
            {tags.slice(0, 5).map((t) => (
              <li key={t} className="rounded-full border border-border px-3 py-1 text-xs text-muted-foreground">
                {t}
              </li>
            ))}
          </ul>
        )}
        <Link
          href={`/booking?master=${master.slug}`}
          className={cn(buttonVariants({ variant: "gold", size: "lg-pill" }), "mt-auto w-full")}
        >
          Записаться к мастеру
        </Link>
      </div>
    </article>
  );
}
