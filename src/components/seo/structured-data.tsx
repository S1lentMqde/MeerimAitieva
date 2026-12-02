import type { SiteSettings } from "@/features/content/queries";
import { publicEnv } from "@/lib/env";
import { normalizeKgPhone } from "@/lib/phone";
import { instagramLink } from "@/lib/social";

/** JSON-LD BeautySalon для поисковых систем. */
export function StructuredData({ settings }: { settings: SiteSettings }) {
  const data = {
    "@context": "https://schema.org",
    "@type": "BeautySalon",
    name: settings.studio_name,
    url: publicEnv.siteUrl,
    description: settings.description ?? undefined,
    telephone: settings.phone ? (normalizeKgPhone(settings.phone) ?? undefined) : undefined,
    address: settings.address
      ? { "@type": "PostalAddress", streetAddress: settings.address, addressCountry: "KG" }
      : undefined,
    sameAs: [instagramLink(settings.instagram)].filter(Boolean),
  };
  // JSON.stringify + экранирование "<" исключает выход из тега script (XSS)
  const json = JSON.stringify(data).replace(/</g, "\\u003c");
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
