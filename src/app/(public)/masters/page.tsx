import type { Metadata } from "next";
import { EmptyState } from "@/components/common/empty-state";
import { PageHero } from "@/components/common/page-hero";
import { MasterCard } from "@/components/sections/master-card";
import { getMasters } from "@/features/content/queries";

export const metadata: Metadata = {
  title: "Наши мастера",
  description: "Мастера студии Мээрим Айтиева: опыт, специализации и онлайн-запись.",
  alternates: { canonical: "/masters" },
};

export default async function MastersPage() {
  const masters = await getMasters();
  return (
    <>
      <PageHero eyebrow="Команда" title="Наши мастера" description="Выберите мастера и запишитесь на удобное время." />
      <section className="container-page py-16 sm:py-24">
        {masters.length > 0 ? (
          <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
            {masters.map((m) => (
              <MasterCard key={m.id} master={m} />
            ))}
          </div>
        ) : (
          <EmptyState title="Информация о мастерах скоро появится" />
        )}
      </section>
    </>
  );
}
