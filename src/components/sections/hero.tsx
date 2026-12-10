import Link from "next/link";
import { MediaImage } from "@/components/common/media-image";
import { buttonVariants } from "@/components/ui/button";
import type { SiteSettings } from "@/features/content/queries";
import { cn } from "@/lib/utils";

export function Hero({ settings }: { settings: SiteSettings }) {
  return (
    <section className="relative isolate -mt-16 flex min-h-[92svh] items-end overflow-hidden lg:-mt-20">
      <div className="absolute inset-0 -z-10">
        <MediaImage
          path={settings.hero_image_path}
          alt="Студия Мээрим Айтиева"
          sizes="100vw"
          priority
          className="object-[center_30%]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/60 to-background/20" />
        <div className="absolute inset-0 bg-gradient-to-r from-background/80 via-transparent to-transparent" />
      </div>

      <div className="container-page pt-32 pb-12 sm:pt-36 sm:pb-24">
        <div className="fade-up max-w-3xl space-y-6 sm:space-y-7">
          <div className="flex items-center gap-4">
            <span className="gold-rule shrink-0" />
            <p className="eyebrow">{settings.tagline || "Студия перманентного макияжа"}</p>
          </div>
          <h1 className="font-display text-[2.4rem] leading-[1.05] text-foreground sm:text-6xl lg:text-[5.25rem]">
            {settings.hero_title || settings.studio_name}
          </h1>
          <p className="max-w-xl text-base leading-relaxed text-foreground/75 sm:text-lg">
            {settings.hero_subtitle ||
              "Перманентный макияж, коррекция и эстетические процедуры. Запишитесь онлайн за пару минут — без переписки."}
          </p>
          <div className="flex flex-col gap-3 pt-2 sm:flex-row">
            <Link href="/booking" className={cn(buttonVariants({ variant: "gold", size: "xl" }))}>
              Записаться на процедуру
            </Link>
            <Link href="/gallery" className={cn(buttonVariants({ variant: "gold-outline", size: "xl" }))}>
              Наши работы
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
