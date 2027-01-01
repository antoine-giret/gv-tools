import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Private pages, empty without a session
  async headers() {
    return [
      {
        source: '/dashboard/:path*',
        headers: [{ key: 'X-Robots-Tag', value: 'noindex' }],
      },
      // Public, but only shared by their link
      {
        source: '/u/:path*',
        headers: [{ key: 'X-Robots-Tag', value: 'noindex' }],
      },
    ];
  },
  async redirects() {
    return [
      {
        source: '/dashboard',
        destination: '/dashboard/stats',
        permanent: false,
      },
      // The link of the emails already sent
      {
        source: '/dashboard/community/relations',
        destination: '/dashboard/community/follows',
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
