import { AdminSkeleton } from "@/components/admin/page-header";

/**
 * Граница Suspense ниже layout панели: при переходе между разделами
 * сразу показывается скелетон, а данные из Supabase догружаются потоком.
 * Без неё навигация ждёт сервер (предупреждение Next.js «uncached data during a navigation»).
 */
export default function PanelLoading() {
  return <AdminSkeleton />;
}
