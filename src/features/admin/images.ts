import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ActionError } from "@/features/admin/guard";
import { checkbox, file } from "@/features/admin/form-data";
import { STORAGE_BUCKETS, type StorageBucket } from "@/lib/storage";
import { MAX_IMAGE_BYTES, removeStoredFile, uploadImage } from "@/lib/upload";
import type { Database } from "@/types/database";

/**
 * Обработка поля изображения формы:
 *   <input type="file" name={field}> и <input type="checkbox" name={`${field}_remove`}>
 * Возвращает новый путь (или null), а также функцию очистки старого файла,
 * которую нужно вызвать ПОСЛЕ успешного сохранения записи в базе.
 */
export async function resolveImageField(
  supabase: SupabaseClient<Database>,
  fd: FormData,
  field: string,
  current: string | null,
  { folder, bucket = STORAGE_BUCKETS.media, maxBytes = MAX_IMAGE_BYTES }: { folder: string; bucket?: StorageBucket; maxBytes?: number },
): Promise<{ path: string | null; cleanup: () => Promise<void>; rollback: () => Promise<void> }> {
  const upload = file(fd, field);
  if (upload) {
    const result = await uploadImage(supabase, upload, { bucket, folder, maxBytes });
    if (!result.ok) throw new ActionError(result.error);
    return {
      path: result.path,
      cleanup: () => removeStoredFile(supabase, bucket, current),
      rollback: () => removeStoredFile(supabase, bucket, result.path),
    };
  }
  if (checkbox(fd, `${field}_remove`)) {
    return { path: null, cleanup: () => removeStoredFile(supabase, bucket, current), rollback: async () => {} };
  }
  return { path: current, cleanup: async () => {}, rollback: async () => {} };
}
