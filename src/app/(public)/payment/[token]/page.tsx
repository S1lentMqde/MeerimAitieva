import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { Loader2 } from "lucide-react";
import { PaymentView } from "@/components/payment/payment-view";
import { getBookingByToken } from "@/features/booking/queries";
import { getSiteSettings } from "@/features/content/queries";
import { STORAGE_BUCKETS, storageUrl } from "@/lib/storage";

export const metadata: Metadata = {
  title: "Оплата записи",
  robots: { index: false, follow: false },
};

export default function PaymentPage({ params }: PageProps<"/payment/[token]">) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[60vh] items-center justify-center" aria-busy="true">
          <Loader2 className="size-8 animate-spin text-gold" />
          <span className="sr-only">Загрузка</span>
        </div>
      }
    >
      <PaymentContent params={params} />
    </Suspense>
  );
}

async function PaymentContent({ params }: Pick<PageProps<"/payment/[token]">, "params">) {
  const { token } = await params;
  const [booking, settings] = await Promise.all([getBookingByToken(token), getSiteSettings()]);
  if (!booking) notFound();

  // Оплата нужна только для активной брони; остальные статусы — на странице записи
  if (booking.status !== "held") redirect(`/booking/${token}`);

  return (
    <PaymentView
      token={token}
      booking={booking}
      qrUrl={storageUrl(booking.qr_path, STORAGE_BUCKETS.paymentQr)}
      contacts={{ phone: settings.phone, whatsapp: settings.whatsapp }}
    />
  );
}
