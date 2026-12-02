import { Award, GraduationCap } from "lucide-react";
import { MediaImage } from "@/components/common/media-image";
import { SectionHeading } from "@/components/common/section-heading";
import type { SiteSettings } from "@/features/content/queries";

export function AboutOwner({ settings }: { settings: SiteSettings }) {
  const name = settings.owner_name || "Мээрим Айтиева";
  const hasDetails =
    settings.owner_bio ||
    settings.owner_experience ||
    settings.owner_achievements.length > 0 ||
    settings.owner_education.length > 0 ||
    settings.studio_history;

  return (
    <div className="grid items-center gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20">
      <div className="relative mx-auto aspect-[4/5] w-full max-w-md overflow-hidden rounded-xl border border-border lg:max-w-none">
        <MediaImage
          path={settings.owner_photo_path}
          alt={name}
          sizes="(min-width: 1024px) 45vw, 100vw"
          placeholderLabel="Фото владельца"
        />
        <div className="pointer-events-none absolute inset-4 rounded-lg border border-gold/20" />
      </div>

      <div className="space-y-8">
        <SectionHeading eyebrow="О студии" title={name} description={settings.owner_experience} />
        {hasDetails ? (
          <>
            {settings.owner_bio && (
              <p className="whitespace-pre-line leading-relaxed text-foreground/80">{settings.owner_bio}</p>
            )}
            {(settings.owner_achievements.length > 0 || settings.owner_education.length > 0) && (
              <div className="grid gap-6 sm:grid-cols-2">
                {settings.owner_achievements.length > 0 && (
                  <div className="space-y-3">
                    <h3 className="flex items-center gap-2 text-xs tracking-[0.18em] text-gold uppercase">
                      <Award className="size-4" /> Достижения
                    </h3>
                    <ul className="space-y-2 text-sm text-muted-foreground">
                      {settings.owner_achievements.map((a) => (
                        <li key={a} className="border-l border-gold/30 pl-3">{a}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {settings.owner_education.length > 0 && (
                  <div className="space-y-3">
                    <h3 className="flex items-center gap-2 text-xs tracking-[0.18em] text-gold uppercase">
                      <GraduationCap className="size-4" /> Образование и сертификаты
                    </h3>
                    <ul className="space-y-2 text-sm text-muted-foreground">
                      {settings.owner_education.map((e) => (
                        <li key={e} className="border-l border-gold/30 pl-3">{e}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
            {settings.studio_history && (
              <div className="space-y-2 border-t border-border pt-6">
                <h3 className="text-xs tracking-[0.18em] text-gold uppercase">История студии</h3>
                <p className="whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
                  {settings.studio_history}
                </p>
              </div>
            )}
          </>
        ) : (
          <p className="text-muted-foreground">
            Биография, опыт, достижения и сертификаты будут добавлены администратором.
          </p>
        )}
      </div>
    </div>
  );
}
