import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ChevronLeft, Clock } from "lucide-react";
import { DetailSkeleton } from "@/components/common/page-hero";
import { MediaImage } from "@/components/common/media-image";
import { Price } from "@/components/common/price";
import { MasterCard } from "@/components/sections/master-card";
import { buttonVariants } from "@/components/ui/button";
import { getMasters, getServiceBySlug } from "@/features/content/queries";
import { CATEGORY_LABELS } from "@/lib/constants";
import { formatDuration } from "@/lib/datetime";
import { storageUrl } from "@/lib/storage";
import { cn } from "@/lib/utils";

export async function generateMetadata({ params }: PageProps<"/services/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const service = await getServiceBySlug(slug);
  if (!service) return { title: "Услуга не найдена", robots: { index: false } };
  const image = storageUrl(service.image_path);
  return {
    title: service.name,
    description: service.short_description ?? `${service.name} в студии Мээрим Айтиева. Онлайн-запись.`,
    alternates: { canonical: `/services/${service.slug}` },
    openGraph: { title: service.name, images: image ? [image] : undefined },
  };
}

export default function ServicePage({ params }: PageProps<"/services/[slug]">) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <ServiceDetails params={params} />
    </Suspense>
  );
}

async function ServiceDetails({ params }: Pick<PageProps<"/services/[slug]">, "params">) {
  const { slug } = await params;
  const [service, masters] = await Promise.all([getServiceBySlug(slug), getMasters()]);
  if (!service) notFound();
  const serviceMasters = masters.filter((m) => m.services.some((s) => s.id === service.id));

  return (
    <article>
      <div className="container-page py-10 sm:py-16">
        <Link href="/services" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ChevronLeft className="size-4" /> Все услуги
        </Link>
        <div className="mt-8 grid gap-10 lg:grid-cols-2 lg:gap-16">
          <div className="relative aspect-[4/3] overflow-hidden rounded-xl border border-border lg:aspect-[4/5]">
            <MediaImage
              path={service.image_path}
              alt={service.name}
              sizes="(min-width: 1024px) 50vw, 100vw"
              priority
              placeholderLabel={CATEGORY_LABELS[service.category]}
            />
          </div>
          <div className="flex flex-col gap-8">
            <div className="space-y-4">
              <p className="eyebrow">{CATEGORY_LABELS[service.category]}</p>
              <h1 className="font-display text-[1.85rem] leading-tight sm:text-4xl lg:text-5xl">{service.name}</h1>
              {service.short_description && (
                <p className="text-lg leading-relaxed text-foreground/75">{service.short_description}</p>
              )}
            </div>
            <dl className="grid grid-cols-2 gap-4 rounded-xl border border-border bg-card p-6">
              <div>
                <dt className="text-xs tracking-[0.16em] text-muted-foreground uppercase">Стоимость</dt>
                <dd className="mt-2">
                  <Price amount={service.price_kgs} />
                </dd>
              </div>
              <div>
                <dt className="text-xs tracking-[0.16em] text-muted-foreground uppercase">Длительность</dt>
                <dd className="mt-2 flex items-center gap-2 font-display text-2xl text-champagne">
                  <Clock className="size-5 text-gold" /> {formatDuration(service.duration_min)}
                </dd>
              </div>
            </dl>
            {service.description && (
              <div className="whitespace-pre-line leading-relaxed text-foreground/80">{service.description}</div>
            )}
            {service.price_kgs !== null ? (
              <Link href={`/booking?service=${service.slug}`} className={cn(buttonVariants({ variant: "gold", size: "xl" }), "self-start")}>
                Записаться на процедуру
              </Link>
            ) : (
              <p className="text-sm text-muted-foreground">
                Онлайн-запись откроется после того, как студия укажет стоимость. Пока можно связаться с администратором
                на странице <Link href="/contacts" className="text-gold underline-offset-4 hover:underline">контактов</Link>.
              </p>
            )}
          </div>
        </div>
      </div>

      {serviceMasters.length > 0 && (
        <section className="border-t border-border bg-graphite/50 py-16 sm:py-24">
          <div className="container-page space-y-10">
            <h2 className="font-display text-2xl sm:text-4xl">Мастера, выполняющие процедуру</h2>
            <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
              {serviceMasters.map((m) => (
                <MasterCard key={m.id} master={m} />
              ))}
            </div>
          </div>
        </section>
      )}
    </article>
  );
}
