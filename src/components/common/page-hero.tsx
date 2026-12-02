import { SectionHeading } from "@/components/common/section-heading";

/** Шапка внутренней страницы */
export function PageHero({ eyebrow, title, description }: { eyebrow: string; title: string; description?: string | null }) {
  return (
    <section className="border-b border-border bg-[radial-gradient(ellipse_at_top,#18150f,transparent_60%)]">
      <div className="container-page py-16 sm:py-24">
        <div className="fade-up">
          <SectionHeading as="h1" eyebrow={eyebrow} title={title} description={description} />
        </div>
      </div>
    </section>
  );
}

export function DetailSkeleton() {
  return (
    <div className="container-page animate-pulse space-y-6 py-16" aria-busy="true" aria-label="Загрузка">
      <div className="h-4 w-32 rounded bg-muted" />
      <div className="h-12 w-2/3 rounded bg-muted" />
      <div className="grid gap-8 lg:grid-cols-2">
        <div className="aspect-[4/3] rounded-xl bg-muted" />
        <div className="space-y-3">
          <div className="h-4 rounded bg-muted" />
          <div className="h-4 w-5/6 rounded bg-muted" />
          <div className="h-4 w-4/6 rounded bg-muted" />
        </div>
      </div>
    </div>
  );
}
