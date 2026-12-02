import "server-only";
import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { StorageBucket } from "@/lib/storage";
import type { Database } from "@/types/database";

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_QR_BYTES = 2 * 1024 * 1024;

type ImageType = { mime: "image/jpeg" | "image/png" | "image/webp"; ext: "jpg" | "png" | "webp" };

/**
 * Тип файла определяется по сигнатуре (magic bytes), а не по имени
 * или заявленному браузером Content-Type. SVG не принимается (XSS).
 */
export function detectImageType(bytes: Uint8Array): ImageType | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { mime: "image/jpeg", ext: "jpg" };
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 &&
    bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a
  ) {
    return { mime: "image/png", ext: "png" };
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
  ) {
    return { mime: "image/webp", ext: "webp" };
  }
  return null;
}

export type UploadResult = { ok: true; path: string } | { ok: false; error: string };

const FOLDER_RE = /^[a-z0-9-]{1,40}$/;

/**
 * Проверяет и загружает изображение. Имя файла генерируется случайно —
 * пользовательское имя не используется (path traversal, перезапись файлов).
 * Загрузка выполняется клиентом с сессией администратора: Storage RLS
 * дополнительно проверяет is_admin().
 */
export async function uploadImage(
  supabase: SupabaseClient<Database>,
  file: File,
  { bucket, folder, maxBytes = MAX_IMAGE_BYTES }: { bucket: StorageBucket; folder: string; maxBytes?: number },
): Promise<UploadResult> {
  if (!FOLDER_RE.test(folder)) return { ok: false, error: "Некорректная папка" };
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: "Файл не выбран" };
  if (file.size > maxBytes) {
    return { ok: false, error: `Файл слишком большой (максимум ${Math.round(maxBytes / 1024 / 1024)} МБ)` };
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = detectImageType(bytes);
  if (!type) return { ok: false, error: "Допустимы только изображения JPEG, PNG или WebP" };

  const path = `${folder}/${randomUUID()}.${type.ext}`;
  const { error } = await supabase.storage.from(bucket).upload(path, bytes, {
    contentType: type.mime,
    cacheControl: "31536000",
    upsert: false,
  });
  if (error) {
    console.error("[upload] failed", error);
    return { ok: false, error: "Не удалось загрузить файл" };
  }
  return { ok: true, path };
}

export async function removeStoredFile(
  supabase: SupabaseClient<Database>,
  bucket: StorageBucket,
  path: string | null | undefined,
): Promise<void> {
  if (!path) return;
  const { error } = await supabase.storage.from(bucket).remove([path]);
  if (error) console.error("[upload] remove failed", path, error);
}
