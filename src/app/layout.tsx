import type { Metadata, Viewport } from "next";
import { Montserrat } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import { publicEnv } from "@/lib/env";
import "./globals.css";

// Единый шрифт сайта — Montserrat (вариативный: все насыщенности одним файлом).
// Базовая насыщенность Bold (700) задаётся в globals.css.
const montserrat = Montserrat({
  variable: "--font-montserrat",
  subsets: ["latin", "cyrillic"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(publicEnv.siteUrl),
  title: {
    default: "Мээрим Айтиева — студия перманентного макияжа",
    template: "%s — Мээрим Айтиева",
  },
  description:
    "Премиальная студия перманентного макияжа и эстетических процедур. Онлайн-запись к мастеру, обучение.",
  applicationName: "Мээрим Айтиева",
  openGraph: {
    type: "website",
    locale: "ru_KG",
    siteName: "Мээрим Айтиева",
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#090909",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ru" className={`dark ${montserrat.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        {children}
        <Toaster position="top-center" richColors />
      </body>
    </html>
  );
}
