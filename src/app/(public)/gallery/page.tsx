import type { Metadata } from "next";
import { PageHero } from "@/components/common/page-hero";
import { GalleryGrid } from "@/components/sections/gallery-grid";
import { getGallery } from "@/features/content/queries";

export const metadata: Metadata = {
  title: "Наши работы",
  description: "Портфолио студии: перманентный макияж бровей и губ, стрелки, межресничка, ресницы — фото до и после.",
  alternates: { canonical: "/gallery" },
};

export default async function GalleryPage() {
  const items = await getGallery("works");
  return (
    <>
      <PageHero eyebrow="Портфолио" title="Наши работы" description="Нажмите на фото, чтобы увеличить и сравнить «до» и «после»." />
      <section className="container-page py-16 sm:py-24">
        <GalleryGrid items={items} />
      </section>
    </>
  );
}
