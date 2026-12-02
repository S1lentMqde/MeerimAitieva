import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { getServices } from "@/features/content/queries";
import { CACHE_TAGS } from "@/features/content/tags";
import { isSupabaseConfigured } from "@/lib/env";
import { createPublicClient } from "@/lib/supabase/public";
import type { ServiceMasterOption, ServiceRow } from "@/types/database";

export type BookingCatalog = {
  services: ServiceRow[];
  /** serviceId → мастера, выполняющие услугу (цена/длительность с учётом индивидуальных настроек) */
  mastersByService: Record<string, ServiceMasterOption[]>;
};

/**
 * Каталог для мастера записи. Итоговые цена и длительность считаются в базе
 * (get_service_masters), поэтому правила не дублируются в приложении.
 */
export async function getBookingCatalog(): Promise<BookingCatalog> {
  "use cache";
  cacheLife("minutes");
  cacheTag(CACHE_TAGS.services, CACHE_TAGS.masters);
  if (!isSupabaseConfigured()) return { services: [], mastersByService: {} };

  const services = await getServices();
  const supabase = createPublicClient();
  const entries = await Promise.all(
    services.map(async (s) => {
      const { data, error } = await supabase.rpc("get_service_masters", { p_service_id: s.id });
      if (error) throw new Error(`Не удалось загрузить мастеров: ${error.message}`);
      return [s.id, data ?? []] as const;
    }),
  );
  return { services, mastersByService: Object.fromEntries(entries) };
}
