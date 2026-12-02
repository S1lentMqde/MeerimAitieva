import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { SectionHeading } from "@/components/common/section-heading";
import { AboutOwner } from "@/components/sections/about-owner";
import { ContactsSection } from "@/components/sections/contacts-section";
import { GalleryGrid } from "@/components/sections/gallery-grid";
import { Hero } from "@/components/sections/hero";
import { MasterCard } from "@/components/sections/master-card";
import { ReviewsList } from "@/components/sections/reviews-list";
import { ServicesGrid } from "@/components/sections/services-grid";
import { EmptyState } from "@/components/common/empty-state";
import { StructuredData } from "@/components/seo/structured-data";
import { getGallery, getMasters, getReviews, getServices, getSiteSettings } from "@/features/content/queries";

function MoreLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="group inline-flex items-center gap-2 text-xs tracking-[0.18em] text-champagne uppercase hover:text-gold"
    >
      {label} <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
    </Link>
  );
}

export default async function HomePage() {
  const [settings, services, masters, gallery, reviews] = await Promise.all([
    getSiteSettings(),
    getServices(),
    getMasters(),
    getGallery("works"),
    getReviews("salon"),
  ]);

  return (
    <>
      <StructuredData settings={settings} />
      <Hero settings={settings} />

      <section id="about" className="container-page py-24 sm:py-32">
        <AboutOwner settings={settings} />
      </section>

      <section id="services" className="border-y border-border bg-graphite/50 py-24 sm:py-32">
        <div className="container-page space-y-14">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <SectionHeading
              eyebrow="Услуги"
              title="Процедуры студии"
              description="Фиксированная стоимость и точная длительность — вы заранее знаете, сколько займёт визит."
            />
            <MoreLink href="/services" label="Все услуги" />
          </div>
          <ServicesGrid services={services} />
        </div>
      </section>

      <section id="masters" className="container-page space-y-14 py-24 sm:py-32">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <SectionHeading eyebrow="Команда" title="Наши мастера" />
          {masters.length > 0 && <MoreLink href="/masters" label="Все мастера" />}
        </div>
        {masters.length > 0 ? (
          <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
            {masters.slice(0, 3).map((m) => (
              <MasterCard key={m.id} master={m} />
            ))}
          </div>
        ) : (
          <EmptyState title="Информация о мастерах скоро появится" />
        )}
      </section>

      <section id="gallery" className="border-y border-border bg-graphite/50 py-24 sm:py-32">
        <div className="container-page space-y-14">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <SectionHeading eyebrow="Портфолио" title="Наши работы" description="Результаты до и после процедур." />
            {gallery.length > 0 && <MoreLink href="/gallery" label="Вся галерея" />}
          </div>
          <GalleryGrid items={gallery.slice(0, 8)} showFilters={false} />
        </div>
      </section>

      <section id="reviews" className="container-page space-y-14 py-24 sm:py-32">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <SectionHeading eyebrow="Отзывы" title="Что говорят клиенты" />
          {reviews.length > 3 && <MoreLink href="/reviews" label="Все отзывы" />}
        </div>
        <ReviewsList reviews={reviews} limit={3} />
      </section>

      <section id="contacts" className="border-t border-border bg-graphite/50 py-24 sm:py-32">
        <div className="container-page">
          <ContactsSection settings={settings} />
        </div>
      </section>
    </>
  );
}
