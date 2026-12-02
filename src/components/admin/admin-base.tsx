"use client";

import { createContext, useContext } from "react";

const AdminBaseContext = createContext<string>("");

/** Базовый (скрытый) адрес панели для ссылок в клиентских компонентах */
export function AdminBaseProvider({ base, children }: { base: string; children: React.ReactNode }) {
  return <AdminBaseContext value={base}>{children}</AdminBaseContext>;
}

export function useAdminHref() {
  const base = useContext(AdminBaseContext);
  return (sub = "") => (sub && sub !== "/" ? `${base}${sub.startsWith("/") ? sub : `/${sub}`}` : base);
}
