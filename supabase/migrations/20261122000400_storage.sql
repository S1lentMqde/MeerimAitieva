-- =============================================================================
-- Supabase Storage: бакеты и политики
--   media       — фото услуг, мастеров, галереи, курсов, главной страницы
--   payment-qr  — QR-код MBANK (публичное чтение: QR показывается клиенту)
-- Лимиты размера и типов файлов дублируются на сервере (src/lib/upload.ts).
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('media', 'media', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('payment-qr', 'payment-qr', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Чтение публичных бакетов выполняется через публичный URL и не требует
-- политики select; листинг файлов анонимам не разрешаем.

create policy media_admin_select on storage.objects
  for select to authenticated
  using (bucket_id in ('media', 'payment-qr') and public.is_admin());

create policy media_admin_insert on storage.objects
  for insert to authenticated
  with check (bucket_id in ('media', 'payment-qr') and public.is_admin());

create policy media_admin_update on storage.objects
  for update to authenticated
  using (bucket_id in ('media', 'payment-qr') and public.is_admin())
  with check (bucket_id in ('media', 'payment-qr') and public.is_admin());

create policy media_admin_delete on storage.objects
  for delete to authenticated
  using (bucket_id in ('media', 'payment-qr') and public.is_admin());
