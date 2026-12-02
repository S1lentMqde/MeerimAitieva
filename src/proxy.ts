import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

/**
 * 1. Панель администратора доступна только по скрытому адресу ADMIN_PATH,
 *    который переписывается на внутренний сегмент /cp-internal.
 * 2. Прямые запросы к /cp-internal получают 404.
 * 3. Для панели обновляется сессия Supabase (cookies) и выставляется noindex.
 * Авторизация НЕ решается здесь: каждая страница и действие проверяют роль на сервере.
 */

const INTERNAL_PREFIX = "/cp-internal";
const ADMIN_PATH_RE = /^\/[a-z0-9][a-z0-9-]{5,63}$/;

function adminPath(): string | null {
  const value = process.env.ADMIN_PATH?.trim();
  return value && ADMIN_PATH_RE.test(value) ? value : null;
}

function notFound(): NextResponse {
  return new NextResponse("Not Found", {
    status: 404,
    headers: { "X-Robots-Tag": "noindex, nofollow", "Content-Type": "text/plain; charset=utf-8" },
  });
}

function matchesPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (matchesPrefix(pathname, INTERNAL_PREFIX)) return notFound();

  const base = adminPath();
  if (!base || !matchesPrefix(pathname, base)) return NextResponse.next();

  const target = request.nextUrl.clone();
  target.pathname = `${INTERNAL_PREFIX}${pathname.slice(base.length)}`;

  let response = NextResponse.rewrite(target, { request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (url && anonKey) {
    const supabase = createServerClient(url, anonKey, {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
          response = NextResponse.rewrite(target, { request });
          for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
        },
      },
    });
    // Обновляет токен при необходимости (результат проверяется на сервере страницы)
    await supabase.auth.getUser();
  }

  response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|.*\\.(?:png|jpg|jpeg|webp|svg|ico|txt)$).*)"],
};
