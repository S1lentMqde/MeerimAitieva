import "server-only";
import { bookingTokenSchema } from "@/features/booking/schemas";
import { createServiceClient } from "@/lib/supabase/service";
import type { PublicBooking } from "@/types/database";

/**
 * Данные записи по секретному токену. Не кэшируется: статус и таймер брони
 * должны быть актуальными. Функция в базе также лениво помечает просроченную бронь.
 */
export async function getBookingByToken(token: string): Promise<PublicBooking | null> {
  if (!bookingTokenSchema.safeParse(token).success) return null;
  const { data, error } = await createServiceClient().rpc("get_booking_public", { p_token: token });
  if (error) throw new Error(`Не удалось загрузить запись: ${error.message}`);
  return (data as PublicBooking | null) ?? null;
}
