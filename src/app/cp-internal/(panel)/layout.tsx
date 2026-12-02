import { Suspense } from "react";
import { LogOut } from "lucide-react";
import { AdminMobileNav, AdminSidebar } from "@/components/admin/admin-nav";
import { AdminSkeleton } from "@/components/admin/page-header";
import { Button } from "@/components/ui/button";
import { logoutAction } from "@/features/admin/auth-actions";
import { requireAdminPage } from "@/lib/auth";

/**
 * Каркас панели рендерится сразу; содержимое — только после серверной
 * проверки роли администратора (requireAdminPage), иначе переход ко входу.
 */
export default function PanelLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-svh">
      <aside className="sticky top-0 hidden h-svh w-60 shrink-0 flex-col border-r border-border bg-graphite/60 p-4 lg:flex">
        <div className="mb-6 flex items-center gap-3 px-3 py-2">
          <span className="flex size-8 items-center justify-center rounded-full border border-gold/50 font-display text-sm text-gold">МА</span>
          <span className="font-display text-lg">Панель</span>
        </div>
        <AdminSidebar />
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-border bg-background/90 px-4 backdrop-blur sm:px-8">
          <AdminMobileNav />
          <div className="ml-auto flex items-center gap-3">
            <Suspense fallback={null}>
              <AdminIdentity />
            </Suspense>
            <form action={logoutAction}>
              <Button type="submit" variant="ghost" size="sm">
                <LogOut className="size-4" /> Выйти
              </Button>
            </form>
          </div>
        </header>
        <main className="flex-1 px-4 py-8 sm:px-8">
          <Suspense fallback={<AdminSkeleton />}>
            <AdminGate>{children}</AdminGate>
          </Suspense>
        </main>
      </div>
    </div>
  );
}

async function AdminGate({ children }: { children: React.ReactNode }) {
  await requireAdminPage();
  return <>{children}</>;
}

async function AdminIdentity() {
  const admin = await requireAdminPage();
  return <span className="hidden text-xs text-muted-foreground sm:inline">{admin.email}</span>;
}
