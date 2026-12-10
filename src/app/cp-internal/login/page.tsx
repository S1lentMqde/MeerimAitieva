import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { LoginForm } from "@/app/cp-internal/login/login-form";
import { getAdmin } from "@/lib/auth";
import { adminHref } from "@/lib/admin-path";
import { isSupabaseConfigured } from "@/lib/env";

export const metadata: Metadata = { title: "Вход" };

async function RedirectIfSignedIn() {
  if (isSupabaseConfigured() && (await getAdmin())) redirect(adminHref("/"));
  return null;
}

export default function LoginPage() {
  return (
    <main className="flex min-h-svh items-center justify-center px-5">
      <div className="w-full max-w-sm space-y-8">
        <div className="space-y-2 text-center">
          <span className="mx-auto flex size-12 items-center justify-center rounded-full border border-gold/50 font-display text-lg text-gold">МА</span>
          <h1 className="font-display text-2xl sm:text-3xl">Панель управления</h1>
          <p className="text-sm text-muted-foreground">Вход только для администраторов студии</p>
        </div>
        <Suspense>
          <RedirectIfSignedIn />
        </Suspense>
        {isSupabaseConfigured() ? (
          <LoginForm />
        ) : (
          <p role="alert" className="rounded-lg border border-warning/30 bg-warning/10 p-4 text-sm text-warning">
            Supabase не настроен: заполните переменные окружения (см. README).
          </p>
        )}
      </div>
    </main>
  );
}
