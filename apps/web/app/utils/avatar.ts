import { getLegacyProfilePictures, replaceLegacyProfilePicture, type TAvatar } from './db';

export const AVATAR_TYPES = ['image/webp', 'image/png', 'image/jpeg'];
export const AVATAR_MAX_BYTES = 200 * 1024;

function sourceUrl(url: string) {
  // Geovelo pictures are paths on its backend
  if (url.startsWith('/')) return `${process.env.NEXT_PUBLIC_GV_BACKEND_URL}${url}`;
  // Google pictures end with their size, e.g. =s96-c
  if (url.startsWith('https://lh3.googleusercontent.com/'))
    return `${url.replace(/=s\d+(-c)?$/, '')}=s256-c`;

  return url;
}

// The provider picture, copied once: null when it cannot be stored as is
export async function downloadAvatar(url: string | null): Promise<TAvatar | null> {
  if (!url) return null;

  try {
    const response = await fetch(sourceUrl(url), { signal: AbortSignal.timeout(10_000) });
    const type = response.headers.get('content-type')?.split(';')[0]?.trim() ?? '';
    if (!response.ok || !AVATAR_TYPES.includes(type)) return null;

    const data = Buffer.from(await response.arrayBuffer());

    return data.length > 0 && data.length <= AVATAR_MAX_BYTES ? { data, type } : null;
  } catch {
    return null;
  }
}

// Accounts created before avatars were stored: their provider picture is copied once
export async function storeLegacyAvatars() {
  for (const { id, profilePicture } of await getLegacyProfilePictures())
    await replaceLegacyProfilePicture(id, profilePicture, await downloadAvatar(profilePicture));
}
