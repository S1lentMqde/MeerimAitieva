import { Clock, MapPin, MessageCircle, Phone, Send } from "lucide-react";
import { InstagramIcon as Instagram } from "@/components/brand/icons";
import { SectionHeading } from "@/components/common/section-heading";
import { buttonVariants } from "@/components/ui/button";
import type { SiteSettings } from "@/features/content/queries";
import { formatKgPhone, normalizeKgPhone, telLink, whatsappLink } from "@/lib/phone";
import { instagramHandle, instagramLink, telegramLink } from "@/lib/social";
import { cn } from "@/lib/utils";

const ALLOWED_MAP_HOSTS = ["www.google.com", "maps.google.com", "yandex.ru", "yandex.com", "widgets.2gis.com", "2gis.kg"];

export function safeMapEmbed(url: string | null): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" && ALLOWED_MAP_HOSTS.includes(parsed.hostname) ? parsed.toString() : null;
  } catch {
    return null;
  }
}

export function ContactsSection({ settings, headingAs = "h2" }: { settings: SiteSettings; headingAs?: "h1" | "h2" }) {
  const phone = settings.phone ? normalizeKgPhone(settings.phone) : null;
  const wa = whatsappLink(settings.whatsapp, "Здравствуйте! Хочу задать вопрос.");
  const ig = instagramLink(settings.instagram);
  const tg = telegramLink(settings.telegram);
  const map = safeMapEmbed(settings.map_embed_url);
  const hasAny = phone || wa || ig || tg || settings.address;

  const rows = [
    phone && { icon: Phone, label: "Телефон", value: formatKgPhone(phone), href: telLink(phone) },
    wa && { icon: MessageCircle, label: "WhatsApp", value: "Написать в WhatsApp", href: wa, external: true },
    ig && { icon: Instagram, label: "Instagram", value: `@${instagramHandle(settings.instagram)}`, href: ig, external: true },
    tg && { icon: Send, label: "Telegram", value: "Написать в Telegram", href: tg, external: true },
    settings.address && { icon: MapPin, label: "Адрес", value: settings.address, href: settings.map_link },
    settings.working_hours_text && { icon: Clock, label: "Время работы", value: settings.working_hours_text, href: null },
  ].filter(Boolean) as { icon: typeof Phone | typeof Instagram; label: string; value: string; href: string | null; external?: boolean }[];

  return (
    <div className="grid gap-10 lg:grid-cols-2 lg:gap-16">
      <div className="space-y-10">
        <SectionHeading as={headingAs} eyebrow="Контакты" title="Ждём вас в студии" />
        {hasAny ? (
          <dl className="space-y-6">
            {rows.map((row) => (
              <div key={row.label} className="flex gap-4">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-full border border-gold/30 text-gold">
                  <row.icon className="size-4" />
                </span>
                <div className="min-w-0">
                  <dt className="text-xs tracking-[0.16em] text-muted-foreground uppercase">{row.label}</dt>
                  <dd className="mt-1 whitespace-pre-line text-foreground">
                    {row.href ? (
                      <a
                        href={row.href}
                        className="transition-colors hover:text-gold"
                        {...(row.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                      >
                        {row.value}
                      </a>
                    ) : (
                      row.value
                    )}
                  </dd>
                </div>
              </div>
            ))}
          </dl>
        ) : (
          <p className="text-muted-foreground">Контактные данные добавляются администратором.</p>
        )}
        {(wa || phone) && (
          <a
            href={wa ?? telLink(phone) ?? undefined}
            className={cn(buttonVariants({ variant: "gold", size: "xl" }), "w-full sm:w-auto")}
            {...(wa ? { target: "_blank", rel: "noopener noreferrer" } : {})}
          >
            Связаться с администратором
          </a>
        )}
      </div>
      <div className="relative min-h-80 overflow-hidden rounded-xl border border-border bg-graphite lg:min-h-full">
        {map ? (
          <iframe
            src={map}
            title="Студия на карте"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            className="absolute inset-0 size-full grayscale-[0.6] invert-[0.92] hue-rotate-180"
          />
        ) : (
          <div className="flex h-full min-h-80 items-center justify-center p-8 text-center text-sm text-muted-foreground">
            Карта появится после того, как администратор добавит ссылку для встраивания.
          </div>
        )}
      </div>
    </div>
  );
}
