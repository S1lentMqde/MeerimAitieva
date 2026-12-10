import type { Metadata } from "next";
import Link from "next/link";
import { Check } from "lucide-react";
import { EmptyState } from "@/components/common/empty-state";
import { MediaImage } from "@/components/common/media-image";
import { SectionHeading } from "@/components/common/section-heading";
import { ApplicationForm } from "@/components/education/application-form";
import { CourseCard } from "@/components/education/course-card";
import { GalleryGrid } from "@/components/sections/gallery-grid";
import { ReviewsList } from "@/components/sections/reviews-list";
import { buttonVariants } from "@/components/ui/button";
import { getCourses, getGallery, getReviews, getSiteSettings } from "@/features/content/queries";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Обучение перманентному макияжу",
  description: "Курсы перманентного макияжа от Мээрим Айтиевой: программа, формат, сертификат и запись на обучение.",
  alternates: { canonical: "/education" },
};

export default async function EducationPage() {
  const [settings, courses, gallery, reviews] = await Promise.all([
    getSiteSettings(),
    getCourses(),
    getGallery("education"),
    getReviews("education"),
  ]);

  return (
    <>
      <section className="relative isolate -mt-16 flex min-h-[80svh] items-end overflow-hidden lg:-mt-20">
        <div className="absolute inset-0 -z-10">
          <MediaImage path={settings.education_hero_image_path} alt="Обучение в студии" sizes="100vw" priority />
          <div className="absolute inset-0 bg-gradient-to-t from-background via-background/70 to-background/20" />
        </div>
        <div className="container-page pt-36 pb-16 sm:pb-24">
          <div className="fade-up max-w-3xl space-y-6">
            <div className="flex items-center gap-4"><span className="gold-rule" /><p className="eyebrow">Академия</p></div>
            <h1 className="font-display text-[2rem] leading-[1.08] sm:text-5xl lg:text-6xl">{settings.education_hero_title || "Обучение перманентному макияжу"}</h1>
            <p className="max-w-xl text-lg text-foreground/75">
              {settings.education_hero_subtitle || "Практические курсы для начинающих и действующих мастеров."}
            </p>
            <Link href="#apply" className={cn(buttonVariants({ variant: "gold", size: "xl" }))}>Записаться на обучение</Link>
          </div>
        </div>
      </section>

      <section className="container-page grid gap-12 py-24 lg:grid-cols-2 lg:gap-20">
        <div className="relative aspect-[4/5] overflow-hidden rounded-xl border border-border">
          <MediaImage path={settings.owner_photo_path} alt={settings.owner_name || "Преподаватель"} sizes="(min-width: 1024px) 50vw, 100vw" placeholderLabel="Преподаватель" />
        </div>
        <div className="space-y-8 self-center">
          <SectionHeading eyebrow="Преподаватель" title={settings.owner_name || "Мээрим Айтиева"} />
          <p className="whitespace-pre-line leading-relaxed text-foreground/80">
            {settings.education_teacher_text || "Информация о преподавателе будет добавлена администратором."}
          </p>
          {settings.education_benefits.length > 0 && (
            <ul className="space-y-3">
              {settings.education_benefits.map((b) => (
                <li key={b} className="flex gap-3"><Check className="mt-0.5 size-5 shrink-0 text-gold" />{b}</li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section id="courses" className="border-y border-border bg-graphite/50 py-24">
        <div className="container-page space-y-12">
          <SectionHeading eyebrow="Программы" title="Курсы" />
          {courses.length > 0 ? (
            <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
              {courses.map((c) => <CourseCard key={c.id} course={c} />)}
            </div>
          ) : (
            <EmptyState title="Набор на курсы скоро откроется" description="Оставьте контакты на странице контактов, и мы сообщим о старте." />
          )}
        </div>
      </section>

      {gallery.length > 0 && (
        <section className="container-page space-y-12 py-24">
          <SectionHeading eyebrow="Ученики" title="Работы и процесс обучения" />
          <GalleryGrid items={gallery} showFilters={false} />
        </section>
      )}

      {reviews.length > 0 && (
        <section className="border-t border-border py-24">
          <div className="container-page space-y-12">
            <SectionHeading eyebrow="Отзывы учеников" title="Что говорят выпускники" />
            <ReviewsList reviews={reviews} />
          </div>
        </section>
      )}

      {settings.education_faq.length > 0 && (
        <section className="container-page space-y-10 py-24">
          <SectionHeading eyebrow="FAQ" title="Частые вопросы" />
          <div className="divide-y divide-border rounded-xl border border-border">
            {settings.education_faq.map((item) => (
              <details key={item.q} className="group p-6 [&_summary::-webkit-details-marker]:hidden">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-display text-xl">
                  {item.q}
                  <span className="text-gold transition-transform group-open:rotate-45">+</span>
                </summary>
                <p className="mt-4 whitespace-pre-line text-muted-foreground">{item.a}</p>
              </details>
            ))}
          </div>
        </section>
      )}

      <section id="apply" className="scroll-mt-24 border-t border-border bg-graphite/50 py-24">
        <div className="container-page grid gap-12 lg:grid-cols-[0.8fr_1.2fr]">
          <SectionHeading eyebrow="Заявка" title="Записаться на обучение" description="Оставьте заявку — мы свяжемся, расскажем о ближайших датах и ответим на вопросы." />
          <div className="rounded-xl border border-border bg-card p-6 sm:p-8">
            <ApplicationForm courses={courses.map((c) => ({ id: c.id, title: c.title }))} />
          </div>
        </div>
      </section>
    </>
  );
}
