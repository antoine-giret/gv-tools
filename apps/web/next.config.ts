import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  async redirects() {
    return [
      {
        source: '/dashboard',
        destination: '/dashboard/stats',
        permanent: false,
      },
    ];
  },
  images: {
    remotePatterns: [
      new URL('https://backend.geovelo.fr/media/**'),
      // Google profile pictures
      new URL('https://lh3.googleusercontent.com/**'),
    ],
  },
};

export default nextConfig;
