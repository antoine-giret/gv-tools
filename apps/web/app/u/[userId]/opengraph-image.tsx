import { statsMap } from '../../dashboard/stats/types';
import { getPublicAvatar } from '../../utils/db';
import { findPublicUser, getPublicName } from '../../utils/public-profile';
import { loadImage } from '../../utils/storage';
import { PREVIEW_SIZE, previewNotFound, renderPreview, toDataUrl } from '../preview-image';

// Never kept from the build or a former visit: the profile may be private again
export const dynamic = 'force-dynamic';
export const alt = 'Profil public : distance parcourue et nombre de traces';
export const size = PREVIEW_SIZE;
export const contentType = 'image/png';

// The image is worth sending without the avatar
async function loadAvatar(userId: string) {
  try {
    const row = await getPublicAvatar(userId);
    if (!row) return null;

    // Mostly WebP, which ImageResponse cannot draw
    // Imported here: the page also loads this module, for the size and alt
    const { default: sharp } = await import('sharp');
    const png = await sharp((await loadImage(row)).data)
      .png()
      .toBuffer();
    return toDataUrl(png, 'image/png');
  } catch (err) {
    console.error('Loading the avatar failed', err);
    return null;
  }
}

export default async function Image({ params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  const user = await findPublicUser(userId);
  if (!user) return previewNotFound();

  return renderPreview({
    avatar: user.hasAvatar ? await loadAvatar(userId) : null,
    title: getPublicName(user.username),
    stats: [
      { label: 'km', value: statsMap.distance.format(user.distance) },
      {
        label: user.tracesCount > 1 ? 'traces' : 'trace',
        value: statsMap.journeys.format(user.tracesCount),
      },
    ],
  });
}
