/**
 * Дымовой тест запущенного сайта: маршруты, скрытая панель, заголовки безопасности.
 *   node scripts/smoke.mjs [baseUrl] [adminPath]
 *   npm run smoke -- http://localhost:3000 control-panel-meerim-7391
 *
 * Адрес панели можно передать без ведущего «/» — так его не исказит Git Bash на Windows
 * (MSYS превращает аргумент «/control-panel-…» в «C:/Program Files/Git/control-panel-…»).
 */
const base = (process.argv[2] ?? "http://localhost:3000").replace(/\/+$/, "");
const adminPath = normalizeAdminPath(process.argv[3] ?? process.env.ADMIN_PATH ?? "/control-panel-meerim-7391");

function normalizeAdminPath(raw) {
  const value = raw.trim();
  if (/^[A-Za-z]:[\\/]/.test(value)) {
    console.error(
      `Адрес панели «${value}» похож на путь Windows: оболочка (Git Bash/MSYS) преобразовала аргумент.\n` +
        "Передайте его без ведущего слэша: npm run smoke -- http://localhost:3000 control-panel-meerim-7391",
    );
    process.exit(2);
  }
  return value.startsWith("/") ? value : `/${value}`;
}

let failed = 0;
function check(name, ok, detail = "") {
  console.log(`${ok ? "✓" : "✗"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failed += 1;
}

async function get(path, init) {
  return fetch(`${base}${path}`, { redirect: "manual", ...init });
}

for (let i = 0; i < 20; i++) {
  try {
    await get("/");
    break;
  } catch {
    await new Promise((r) => setTimeout(r, 500));
  }
}

const home = await get("/");
const homeHtml = await home.text();
check("Главная 200", home.status === 200, String(home.status));
check("Главная: кнопка записи", homeHtml.includes("Записаться на процедуру"));
check("CSP", Boolean(home.headers.get("content-security-policy")?.includes("frame-ancestors 'none'")));
check("X-Frame-Options DENY", home.headers.get("x-frame-options") === "DENY");
check("HSTS", Boolean(home.headers.get("strict-transport-security")));
check("nosniff", home.headers.get("x-content-type-options") === "nosniff");
check("Нет X-Powered-By", !home.headers.get("x-powered-by"));
check("Главная не содержит адрес панели", !homeHtml.includes(adminPath));

for (const path of ["/services", "/masters", "/gallery", "/education", "/reviews", "/contacts", "/booking", "/privacy-policy", "/terms"]) {
  const r = await get(path);
  check(`${path} 200`, r.status === 200, String(r.status));
}

for (const path of ["/cp-internal", "/cp-internal/login", "/cp-internal/bookings"]) {
  const r = await get(path);
  check(`Прямой доступ ${path} → 404`, r.status === 404, String(r.status));
}

const login = await get(`${adminPath}/login`);
const loginHtml = await login.text();
check("Вход по скрытому адресу 200", login.status === 200, String(login.status));
check("Панель: X-Robots-Tag noindex", Boolean(login.headers.get("x-robots-tag")?.includes("noindex")));
check("Панель: meta robots noindex", loginHtml.includes("noindex"));
check("Панель: Cache-Control no-store", Boolean(login.headers.get("cache-control")?.includes("no-store")));

const dash = await get(adminPath);
const dashHtml = await dash.text();
check(
  "Панель без входа не показывает данные (переход ко входу)",
  !dashHtml.includes("Ключевые показатели") && (dashHtml.includes(`${adminPath}/login`) || [303, 307, 308].includes(dash.status)),
  String(dash.status),
);

const pay = await get("/payment/" + "a".repeat(64));
check("Оплата: X-Robots-Tag noindex", Boolean(pay.headers.get("x-robots-tag")?.includes("noindex")));

const robots = await (await get("/robots.txt")).text();
check("robots.txt без адреса панели", !robots.includes(adminPath));
check("robots.txt со ссылкой на sitemap", robots.includes("sitemap.xml"));

const cron = await get("/api/cron/maintenance");
check("Cron без секрета отклонён", cron.status === 401 || cron.status === 503, String(cron.status));
const cronBad = await get("/api/cron/maintenance", { headers: { Authorization: "Bearer wrong" } });
check("Cron с неверным секретом отклонён", cronBad.status === 401 || cronBad.status === 503, String(cronBad.status));

const notFound = await get("/services/does-not-exist");
const nfHtml = await notFound.text();
check("Несуществующая услуга → страница 404", nfHtml.includes("не найдена") || notFound.status === 404, String(notFound.status));

console.log(failed ? `\nПРОВАЛЕНО проверок: ${failed}` : "\nВсе проверки пройдены");
process.exit(failed ? 1 : 0);
