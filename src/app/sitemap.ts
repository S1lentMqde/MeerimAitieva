import type { MetadataRoute } from "next";
import { getCourses, getMasters, getServices } from "@/features/content/queries";
import { publicEnv } from "@/lib/env";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = publicEnv.siteUrl;
  const [services, masters, courses] = await Promise.all([getServices(), getMasters(), getCourses()]);

  const staticPages = ["", "/services", "/masters", "/gallery", "/education", "/reviews", "/contacts", "/booking"].map(
    (path) => ({
      url: `${base}${path}`,
      changeFrequency: "weekly" as const,
      priority: path === "" ? 1 : 0.8,
    }),
  );

  return [
    ...staticPages,
    ...services.map((s) => ({ url: `${base}/services/${s.slug}`, lastModified: s.updated_at, priority: 0.7 })),
    ...masters.map((m) => ({ url: `${base}/masters/${m.slug}`, lastModified: m.updated_at, priority: 0.6 })),
    ...courses.map((c) => ({ url: `${base}/education/${c.slug}`, lastModified: c.updated_at, priority: 0.6 })),
    { url: `${base}/privacy-policy`, priority: 0.2 },
    { url: `${base}/terms`, priority: 0.2 },
  ];
}
