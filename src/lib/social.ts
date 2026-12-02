/** Ссылки на соцсети из значения в настройках: принимает @username, username или полный URL. */

function handleFrom(value: string, host: RegExp): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const fromUrl = trimmed.match(host);
  const handle = (fromUrl ? fromUrl[1] : trimmed).replace(/^@/, "").replace(/\/+$/, "");
  return /^[A-Za-z0-9._]{1,64}$/.test(handle) ? handle : null;
}

export function instagramLink(value: string | null | undefined): string | null {
  if (!value) return null;
  const handle = handleFrom(value, /instagram\.com\/([^/?#]+)/i);
  return handle ? `https://instagram.com/${handle}` : null;
}

export function telegramLink(value: string | null | undefined): string | null {
  if (!value) return null;
  const handle = handleFrom(value, /t\.me\/([^/?#]+)/i);
  return handle ? `https://t.me/${handle}` : null;
}

export function instagramHandle(value: string | null | undefined): string | null {
  if (!value) return null;
  return handleFrom(value, /instagram\.com\/([^/?#]+)/i);
}
