import { publicEnv } from "@/lib/env";

export const STORAGE_BUCKETS = {
  media: "media",
  paymentQr: "payment-qr",
} as const;

export type StorageBucket = (typeof STORAGE_BUCKETS)[keyof typeof STORAGE_BUCKETS];

/** Публичный URL файла в Supabase Storage. Возвращает null, если путь пуст. */
export function storageUrl(path: string | null | undefined, bucket: StorageBucket = STORAGE_BUCKETS.media) {
  if (!path || !publicEnv.supabaseUrl) return null;
  const encoded = path.split("/").map(encodeURIComponent).join("/");
  return `${publicEnv.supabaseUrl}/storage/v1/object/public/${bucket}/${encoded}`;
}
