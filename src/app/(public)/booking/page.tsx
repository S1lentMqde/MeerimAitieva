import type { Metadata } from "next";
import { Suspense } from "react";
import { BookingWizard } from "@/components/booking/booking-wizard";
import { PageHero } from "@/components/common/page-hero";
import { Skeleton } from "@/components/ui/skeleton";
import { getBookingCatalog } from "@/features/booking/catalog";

export const metadata: Metadata = {
  title: "Онлайн-запись",
  description: "Запишитесь на процедуру онлайн: выберите услугу, мастера, дату и свободное время.",
  alternates: { canonical: "/booking" },
};

function WizardSkeleton() {
  return (
    <div className="grid gap-10 lg:grid-cols-[240px_1fr]" aria-busy="true" aria-label="Загрузка">
      <div className="hidden space-y-2 lg:block">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-10 rounded-lg" />
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-28 rounded-xl" />
        ))}
      </div>
    </div>
  );
}

export default async function BookingPage() {
  const catalog = await getBookingCatalog();
  return (
    <>
      <PageHero
        eyebrow="Онлайн-запись"
        title="Запись на процедуру"
        description="Несколько шагов — и время закреплено за вами. Оплата через QR-код MBANK."
      />
      <section className="container-page py-12 sm:py-16">
        {/* Мастер записи читает параметры URL на клиенте */}
        <Suspense fallback={<WizardSkeleton />}>
          <BookingWizard catalog={catalog} />
        </Suspense>
      </section>
    </>
  );
}
