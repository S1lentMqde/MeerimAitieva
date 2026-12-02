import { EmptyState } from "@/components/common/empty-state";
import { ServiceCard } from "@/components/sections/service-card";
import type { ServiceRow } from "@/types/database";

export function ServicesGrid({ services }: { services: ServiceRow[] }) {
  if (services.length === 0) {
    return <EmptyState title="Услуги скоро появятся" description="Каталог услуг заполняется администратором." />;
  }
  return (
    <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
      {services.map((s, i) => (
        <ServiceCard key={s.id} service={s} priority={i < 2} />
      ))}
    </div>
  );
}
