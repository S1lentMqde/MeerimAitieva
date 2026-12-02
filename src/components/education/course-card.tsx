import Link from "next/link";
import { Award, Clock, MonitorSmartphone } from "lucide-react";
import { MediaImage } from "@/components/common/media-image";
import { Price } from "@/components/common/price";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { CourseRow } from "@/types/database";

export function CourseCard({ course }: { course: CourseRow }) {
  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-xl border border-border bg-card transition-colors hover:border-gold/40">
      <Link href={`/education/${course.slug}`} className="relative block aspect-[16/10] overflow-hidden" tabIndex={-1}>
        <MediaImage path={course.image_path} alt={course.title} sizes="(min-width: 1024px) 33vw, 100vw" className="transition-transform duration-700 group-hover:scale-[1.04]" placeholderLabel="Обучение" />
      </Link>
      <div className="flex flex-1 flex-col gap-4 p-6">
        <h3 className="font-display text-2xl leading-tight">
          <Link href={`/education/${course.slug}`} className="hover:text-champagne">{course.title}</Link>
        </h3>
        {course.short_description && <p className="line-clamp-3 text-sm text-muted-foreground">{course.short_description}</p>}
        <ul className="space-y-2 text-sm text-muted-foreground">
          {course.duration_text && <li className="flex items-center gap-2"><Clock className="size-4 text-gold" />{course.duration_text}</li>}
          {course.format && <li className="flex items-center gap-2"><MonitorSmartphone className="size-4 text-gold" />{course.format}</li>}
          {course.certificate_info && <li className="flex items-center gap-2"><Award className="size-4 text-gold" /><span className="line-clamp-1">{course.certificate_info}</span></li>}
        </ul>
        <div className="mt-auto flex items-end justify-between gap-4 border-t border-border pt-4">
          <Price amount={course.price_kgs} />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Link href={`/education/${course.slug}`} className={cn(buttonVariants({ variant: "gold-outline", size: "lg-pill" }))}>Программа</Link>
          <Link href={`/education/${course.slug}#apply`} className={cn(buttonVariants({ variant: "gold", size: "lg-pill" }))}>Записаться</Link>
        </div>
      </div>
    </article>
  );
}
