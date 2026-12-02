import type { MetadataRoute } from "next";
import { publicEnv } from "@/lib/env";

/**
 * Скрытый адрес панели администратора здесь намеренно не указан
 * (robots.txt публичен). Панель закрыта от индексации заголовком
 * X-Robots-Tag и мета-тегом noindex.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/api/", "/payment/"],
      },
    ],
    sitemap: `${publicEnv.siteUrl}/sitemap.xml`,
  };
}
