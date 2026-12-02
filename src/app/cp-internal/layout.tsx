import type { Metadata } from "next";
import { AdminBaseProvider } from "@/components/admin/admin-base";
import { getAdminPathOrNull } from "@/lib/env";

export const metadata: Metadata = {
  title: { default: "Панель управления", template: "%s — Панель управления" },
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
};

export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  // Без ADMIN_PATH proxy не открывает панель вовсе, поэтому пустая база безопасна
  return <AdminBaseProvider base={getAdminPathOrNull() ?? ""}>{children}</AdminBaseProvider>;
}
