"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { reportPayment } from "@/features/booking/actions";

/** Клиент оплатил после окончания брони — сообщаем администратору */
export function LatePaymentButton({ token }: { token: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <Button
      variant="gold-outline"
      size="xl"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const res = await reportPayment(token);
          if (!res.ok) toast.error(res.error);
          else {
            toast.success("Сообщение об оплате отправлено администратору");
            router.refresh();
          }
        })
      }
    >
      {pending && <Loader2 className="size-4 animate-spin" />}Я уже оплатил
    </Button>
  );
}
