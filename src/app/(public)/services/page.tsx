import type { Metadata } from "next";
import { PageHero } from "@/components/common/page-hero";
import { ServicesGrid } from "@/components/sections/services-grid";
import { getServices } from "@/features/content/queries";

export const metadata: Metadata = {
  title: "Услуги и цены",
  description: "Перманентный макияж бровей и губ, стрелки, межресничка, лазерное удаление, ресницы и ламинирование. Фиксированные цены.",
  alternates: { canonical: "/services" },
};

export default async function ServicesPage() {
  const services = await getServices();
  return (
    <>
      <PageHero
        eyebrow="Каталог"
        title="Услуги студии"
        description="Выберите процедуру и запишитесь онлайн к подходящему мастеру на свободное время."
      />
      <section className="container-page py-16 sm:py-24">
        <ServicesGrid services={services} />
      </section>
    </>
  );
}
