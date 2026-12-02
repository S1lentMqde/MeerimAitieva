import type { Metadata } from "next";
import { PageHero } from "@/components/common/page-hero";
import { ReviewsList } from "@/components/sections/reviews-list";
import { getReviews } from "@/features/content/queries";

export const metadata: Metadata = {
  title: "Отзывы клиентов",
  description: "Отзывы клиентов студии перманентного макияжа Мээрим Айтиева.",
  alternates: { canonical: "/reviews" },
};

export default async function ReviewsPage() {
  const reviews = await getReviews("salon");
  return (
    <>
      <PageHero eyebrow="Отзывы" title="Что говорят клиенты" />
      <section className="container-page py-16 sm:py-24">
        <ReviewsList reviews={reviews} />
      </section>
    </>
  );
}
