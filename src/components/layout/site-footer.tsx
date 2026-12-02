import Link from "next/link";
import { MapPin, MessageCircle, Phone, Send } from "lucide-react";
import { InstagramIcon as Instagram } from "@/components/brand/icons";
import { Logo } from "@/components/brand/logo";
import { getSiteSettings } from "@/features/content/queries";
import { NAV_LINKS } from "@/lib/constants";
import { formatKgPhone, normalizeKgPhone, telLink, whatsappLink } from "@/lib/phone";
import { instagramLink, telegramLink } from "@/lib/social";

export async function SiteFooter() {
  const settings = await getSiteSettings();
  const phone = settings.phone ? normalizeKgPhone(settings.phone) : null;
  const wa = whatsappLink(settings.whatsapp);
  const ig = instagramLink(settings.instagram);
  const tg = telegramLink(settings.telegram);

  return (
    <footer className="mt-auto border-t border-border bg-graphite/60">
      <div className="container-page grid gap-12 py-14 md:grid-cols-[1.4fr_1fr_1fr]">
        <div className="space-y-5">
          <Logo />
          {settings.tagline && <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">{settings.tagline}</p>}
          <div className="flex gap-2">
            {ig && (
              <a href={ig} target="_blank" rel="noopener noreferrer" aria-label="Instagram" className="footer-icon">
                <Instagram className="size-4" />
              </a>
            )}
            {wa && (
              <a href={wa} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp" className="footer-icon">
                <MessageCircle className="size-4" />
              </a>
            )}
            {tg && (
              <a href={tg} target="_blank" rel="noopener noreferrer" aria-label="Telegram" className="footer-icon">
                <Send className="size-4" />
              </a>
            )}
          </div>
        </div>

        <nav aria-label="Навигация в подвале" className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm md:grid-cols-1">
          {NAV_LINKS.map((l) => (
            <Link key={l.href} href={l.href} className="text-muted-foreground transition-colors hover:text-foreground">
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="space-y-4 text-sm">
          {phone && (
            <a href={telLink(phone) ?? undefined} className="flex items-center gap-3 text-foreground hover:text-gold">
              <Phone className="size-4 text-gold" /> {formatKgPhone(phone)}
            </a>
          )}
          {settings.address && (
            <p className="flex items-start gap-3 text-muted-foreground">
              <MapPin className="mt-0.5 size-4 shrink-0 text-gold" /> {settings.address}
            </p>
          )}
          {settings.working_hours_text && (
            <p className="whitespace-pre-line text-muted-foreground">{settings.working_hours_text}</p>
          )}
        </div>
      </div>
      <div className="border-t border-border">
        <div className="container-page flex flex-col gap-3 py-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>© {settings.studio_name}</p>
          <div className="flex gap-5">
            <Link href="/privacy-policy" className="hover:text-foreground">
              Политика конфиденциальности
            </Link>
            <Link href="/terms" className="hover:text-foreground">
              Условия записи
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
