import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ChevronLeft } from "lucide-react";
import { DetailSkeleton } from "@/components/common/page-hero";
import { MediaImage } from "@/components/common/media-image";
import { experienceLabel } from "@/components/sections/master-card";
import { buttonVariants } from "@/components/ui/button";
import { getMasterBySlug } from "@/features/content/queries";
import { storageUrl } from "@/lib/storage";
import { cn } from "@/lib/utils";

export async function generateMetadata({ params }: PageProps<"/masters/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const master = await getMasterBySlug(slug);
  if (!master) return { title: "Мастер не найден", robots: { index: false } };
  const image = storageUrl(master.photo_path);
  return {
    title: master.full_name,
    description: master.bio?.slice(0, 160) ?? `${master.full_name} — мастер студии Мээрим Айтиева.`,
    alternates: { canonical: `/masters/${master.slug}` },
    openGraph: { title: master.full_name, images: image ? [image] : undefined },
  };
}

export default function MasterPage({ params }: PageProps<"/masters/[slug]">) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <MasterDetails params={params} />
    </Suspense>
  );
}

async function MasterDetails({ params }: Pick<PageProps<"/masters/[slug]">, "params">) {
  const { slug } = await params;
  const master = await getMasterBySlug(slug);
  if (!master) notFound();

  return (
    <article className="container-page py-10 sm:py-16">
      <Link href="/masters" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ChevronLeft className="size-4" /> Все мастера
      </Link>
      <div className="mt-8 grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
        <div className="relative aspect-[4/5] overflow-hidden rounded-xl border border-border">
          <MediaImage path={master.photo_path} alt={master.full_name} sizes="(min-width: 1024px) 45vw, 100vw" priority placeholderLabel="Фото мастера" />
        </div>
        <div className="flex flex-col gap-8">
          <div className="space-y-3">
            {experienceLabel(master.experience_years) && <p className="eyebrow">{experienceLabel(master.experience_years)}</p>}
            <h1 className="font-display text-[2rem] leading-tight sm:text-5xl">{master.full_name}</h1>
            {master.job_title && <p className="text-lg text-champagne">{master.job_title}</p>}
          </div>
          {master.bio && <p className="whitespace-pre-line leading-relaxed text-foreground/80">{master.bio}</p>}
          {master.specializations.length > 0 && (
            <div className="space-y-3">
              <h2 className="text-xs tracking-[0.18em] text-gold uppercase">Специализации</h2>
              <ul className="flex flex-wrap gap-2">
                {master.specializations.map((s) => (
                  <li key={s} className="rounded-full border border-border px-3 py-1.5 text-sm text-muted-foreground">{s}</li>
                ))}
              </ul>
            </div>
          )}
          {master.services.length > 0 && (
            <div className="space-y-3">
              <h2 className="text-xs tracking-[0.18em] text-gold uppercase">Процедуры</h2>
              <ul className="divide-y divide-border rounded-xl border border-border">
                {master.services.map((s) => (
                  <li key={s.id} className="flex items-center justify-between gap-4 px-5 py-4">
                    <Link href={`/services/${s.slug}`} className="hover:text-gold">{s.name}</Link>
                    <Link
                      href={`/booking?service=${s.slug}&master=${master.slug}`}
                      className="shrink-0 text-xs tracking-[0.14em] text-champagne uppercase hover:text-gold"
                    >
                      Записаться
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <Link href={`/booking?master=${master.slug}`} className={cn(buttonVariants({ variant: "gold", size: "xl" }), "self-start")}>
            Записаться к мастеру
          </Link>
        </div>
      </div>
    </article>
  );
}
