import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { isSupabaseConfigured } from "@/lib/env";
import { createPublicClient } from "@/lib/supabase/public";
import { many, one } from "@/lib/supabase/result";
import { CACHE_TAGS } from "@/features/content/tags";
import type {
  CourseRow,
  FaqItem,
  GalleryRow,
  MasterRow,
  ReviewRow,
  ServiceRow,
  SiteSettingsRow,
} from "@/types/database";

/**
 * Публичные данные. Кэшируются на уровне функции ('use cache') и
 * сбрасываются тегами из панели администратора, поэтому страницы
 * остаются быстрыми (статическая оболочка), но всегда актуальными.
 */


export async function getServices(): Promise<ServiceRow[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.services);
  if (!isSupabaseConfigured()) return [];
  const supabase = createPublicClient();
  return many(
    await supabase.from("services").select("*").eq("is_active", true).order("sort_order").order("name"),
    "услуги",
  );
}

export async function getServiceBySlug(slug: string): Promise<ServiceRow | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.services);
  if (!isSupabaseConfigured()) return null;
  const supabase = createPublicClient();
  return one(
    await supabase.from("services").select("*").eq("slug", slug).eq("is_active", true).maybeSingle(),
    "услугу",
  );
}

export type MasterWithServices = MasterRow & {
  services: { id: string; slug: string; name: string }[];
};

export async function getMasters(): Promise<MasterWithServices[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.masters, CACHE_TAGS.services);
  if (!isSupabaseConfigured()) return [];
  const supabase = createPublicClient();
  const masters = many(
    await supabase.from("masters").select("*").eq("is_active", true).order("sort_order").order("full_name"),
    "мастеров",
  );
  if (masters.length === 0) return [];
  const links = many(
    await supabase
      .from("master_services")
      .select("master_id, service_id")
      .in(
        "master_id",
        masters.map((m) => m.id),
      ),
    "услуги мастеров",
  );
  const services = await getServices();
  const byId = new Map(services.map((s) => [s.id, s]));
  return masters.map((m) => ({
    ...m,
    services: links
      .filter((l) => l.master_id === m.id)
      .map((l) => byId.get(l.service_id))
      .filter((s): s is ServiceRow => Boolean(s))
      .map((s) => ({ id: s.id, slug: s.slug, name: s.name })),
  }));
}

export async function getMasterBySlug(slug: string): Promise<MasterWithServices | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.masters, CACHE_TAGS.services);
  const masters = await getMasters();
  return masters.find((m) => m.slug === slug) ?? null;
}

export async function getGallery(section: "works" | "education" = "works"): Promise<GalleryRow[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.gallery);
  if (!isSupabaseConfigured()) return [];
  const supabase = createPublicClient();
  return many(
    await supabase
      .from("gallery")
      .select("*")
      .eq("section", section)
      .eq("is_published", true)
      .order("sort_order")
      .order("created_at", { ascending: false }),
    "галерею",
  );
}

export async function getReviews(source: "salon" | "education" = "salon"): Promise<ReviewRow[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.reviews);
  if (!isSupabaseConfigured()) return [];
  const supabase = createPublicClient();
  return many(
    await supabase
      .from("reviews")
      .select("*")
      .eq("source", source)
      .eq("is_published", true)
      .order("review_date", { ascending: false }),
    "отзывы",
  );
}

export async function getCourses(): Promise<CourseRow[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.courses);
  if (!isSupabaseConfigured()) return [];
  const supabase = createPublicClient();
  return many(
    await supabase.from("courses").select("*").eq("is_active", true).order("sort_order").order("title"),
    "курсы",
  );
}

export async function getCourseBySlug(slug: string): Promise<CourseRow | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.courses);
  if (!isSupabaseConfigured()) return null;
  const supabase = createPublicClient();
  return one(
    await supabase.from("courses").select("*").eq("slug", slug).eq("is_active", true).maybeSingle(),
    "курс",
  );
}

export type SiteSettings = Omit<SiteSettingsRow, "education_faq"> & { education_faq: FaqItem[] };

const EMPTY_SETTINGS: SiteSettings = {
  id: true,
  studio_name: "Мээрим Айтиева",
  tagline: null,
  description: null,
  hero_title: null,
  hero_subtitle: null,
  hero_image_path: null,
  phone: null,
  whatsapp: null,
  instagram: null,
  telegram: null,
  address: null,
  map_embed_url: null,
  map_link: null,
  working_hours_text: null,
  owner_name: null,
  owner_photo_path: null,
  owner_bio: null,
  owner_experience: null,
  owner_achievements: [],
  owner_education: [],
  studio_history: null,
  education_hero_title: null,
  education_hero_subtitle: null,
  education_hero_image_path: null,
  education_teacher_text: null,
  education_benefits: [],
  education_faq: [],
  updated_at: new Date(0).toISOString(),
};

function parseFaq(value: unknown): FaqItem[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(
      (item): item is FaqItem =>
        typeof item === "object" && item !== null && typeof item.q === "string" && typeof item.a === "string",
    )
    .map((item) => ({ q: item.q, a: item.a }));
}

export async function getSiteSettings(): Promise<SiteSettings> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.siteSettings);
  if (!isSupabaseConfigured()) return EMPTY_SETTINGS;
  const supabase = createPublicClient();
  const row = one(await supabase.from("site_settings").select("*").maybeSingle(), "настройки сайта");
  if (!row) return EMPTY_SETTINGS;
  return { ...row, education_faq: parseFaq(row.education_faq) };
}
