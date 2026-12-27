import { getLegacyProfilePictures, replaceLegacyProfilePicture, type TImage } from './db';
import { replaceImage, storeImage } from './storage';

export const IMAGE_TYPES = ['image/webp', 'image/png', 'image/jpeg'];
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
async function downloadAvatar(url: string | null): Promise<TImage | null> {
  if (!url) return null;

  try {
    const response = await fetch(sourceUrl(url), { signal: AbortSignal.timeout(10_000) });
    const type = response.headers.get('content-type')?.split(';')[0]?.trim() ?? '';
    if (!response.ok || !IMAGE_TYPES.includes(type)) return null;

    const data = Buffer.from(await response.arrayBuffer());

    return data.length > 0 && data.length <= AVATAR_MAX_BYTES ? { data, type } : null;
  } catch {
    return null;
  }
}

// For a new account, which is created without an avatar rather than not at all
export async function copyAvatar(url: string | null) {
  const image = await downloadAvatar(url);

  return (
    image &&
    storeImage('avatars', image).catch((err) => {
      console.error('Storing the avatar failed', err);
      return null;
    })
  );
}

// Accounts created before avatars were stored: their provider picture is copied once
export async function storeLegacyAvatars() {
  for (const { id, profilePicture } of await getLegacyProfilePictures())
    await replaceImage('avatars', await downloadAvatar(profilePicture), (stored) =>
      replaceLegacyProfilePicture(id, profilePicture, stored),
    );
}
