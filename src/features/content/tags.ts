/** Теги кэша публичных данных. Админ-действия вызывают updateTag(...) после изменения. */
export const CACHE_TAGS = {
  services: "services",
  masters: "masters",
  gallery: "gallery",
  reviews: "reviews",
  courses: "courses",
  siteSettings: "site-settings",
} as const;

export type CacheTag = (typeof CACHE_TAGS)[keyof typeof CACHE_TAGS];
