import type { MetadataRoute } from 'next';

import { SITE_DESCRIPTION, SITE_NAME } from './utils/site';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: SITE_NAME,
    short_name: 'Activité vélo',
    description: SITE_DESCRIPTION,
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#f4f6f3',
    theme_color: '#f4f6f3',
    icons: [
      {
        src: '/pwa-round-192.png',
        sizes: '192x192',
        type: 'image/png',
      },
      {
        src: '/pwa-round-512.png',
        sizes: '512x512',
        type: 'image/png',
      },
    ],
  };
}
