import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Award, ChevronLeft, Clock, MonitorSmartphone } from "lucide-react";
import { DetailSkeleton } from "@/components/common/page-hero";
import { MediaImage } from "@/components/common/media-image";
import { Price } from "@/components/common/price";
import { ApplicationForm } from "@/components/education/application-form";
import { getCourseBySlug, getCourses } from "@/features/content/queries";
import { storageUrl } from "@/lib/storage";

export async function generateMetadata({ params }: PageProps<"/education/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const course = await getCourseBySlug(slug);
  if (!course) return { title: "Курс не найден", robots: { index: false } };
  const image = storageUrl(course.image_path);
  return {
    title: course.title,
    description: course.short_description ?? `Курс «${course.title}» — обучение в студии Мээрим Айтиева.`,
    alternates: { canonical: `/education/${course.slug}` },
    openGraph: { title: course.title, images: image ? [image] : undefined },
  };
}

export default function CoursePage({ params }: PageProps<"/education/[slug]">) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <CourseDetails params={params} />
    </Suspense>
  );
}

async function CourseDetails({ params }: Pick<PageProps<"/education/[slug]">, "params">) {
  const { slug } = await params;
  const [course, courses] = await Promise.all([getCourseBySlug(slug), getCourses()]);
  if (!course) notFound();

  return (
    <article className="container-page py-10 sm:py-16">
      <Link href="/education" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ChevronLeft className="size-4" /> Обучение
      </Link>
      <div className="mt-8 grid gap-10 lg:grid-cols-2 lg:gap-16">
        <div className="relative aspect-[4/3] overflow-hidden rounded-xl border border-border">
          <MediaImage path={course.image_path} alt={course.title} sizes="(min-width: 1024px) 50vw, 100vw" priority placeholderLabel="Обучение" />
        </div>
        <div className="space-y-8">
          <div className="space-y-4">
            <p className="eyebrow">Курс</p>
            <h1 className="font-display text-[1.85rem] leading-tight sm:text-4xl lg:text-5xl">{course.title}</h1>
            {course.short_description && <p className="text-lg text-foreground/75">{course.short_description}</p>}
          </div>
          <dl className="grid gap-4 rounded-xl border border-border bg-card p-6 sm:grid-cols-2">
            <div><dt className="text-xs tracking-[0.16em] text-muted-foreground uppercase">Стоимость</dt><dd className="mt-2"><Price amount={course.price_kgs} /></dd></div>
            {course.duration_text && <div><dt className="text-xs tracking-[0.16em] text-muted-foreground uppercase">Продолжительность</dt><dd className="mt-2 flex items-center gap-2"><Clock className="size-4 text-gold" />{course.duration_text}</dd></div>}
            {course.format && <div><dt className="text-xs tracking-[0.16em] text-muted-foreground uppercase">Формат</dt><dd className="mt-2 flex items-center gap-2"><MonitorSmartphone className="size-4 text-gold" />{course.format}</dd></div>}
            {course.certificate_info && <div className="sm:col-span-2"><dt className="text-xs tracking-[0.16em] text-muted-foreground uppercase">Сертификат</dt><dd className="mt-2 flex items-start gap-2"><Award className="mt-0.5 size-4 shrink-0 text-gold" />{course.certificate_info}</dd></div>}
          </dl>
          {course.description && <div className="whitespace-pre-line leading-relaxed text-foreground/80">{course.description}</div>}
        </div>
      </div>

      {course.program.length > 0 && (
        <section className="mt-16 space-y-6">
          <h2 className="font-display text-2xl sm:text-4xl">Программа обучения</h2>
          <ol className="grid gap-3 md:grid-cols-2">
            {course.program.map((item, i) => (
              <li key={`${i}-${item}`} className="flex gap-4 rounded-xl border border-border bg-card p-5">
                <span className="font-display text-2xl text-gold">{String(i + 1).padStart(2, "0")}</span>
                <span className="text-foreground/85">{item}</span>
              </li>
            ))}
          </ol>
        </section>
      )}

      <section id="apply" className="mt-16 scroll-mt-24 rounded-xl border border-border bg-card p-6 sm:p-10">
        <h2 className="mb-6 font-display text-2xl sm:mb-8 sm:text-4xl">Записаться на курс</h2>
        <ApplicationForm courses={courses.map((c) => ({ id: c.id, title: c.title }))} defaultCourseId={course.id} />
      </section>
    </article>
  );
}
