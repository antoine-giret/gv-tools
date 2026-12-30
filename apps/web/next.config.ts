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
    ];
  },
};

export default nextConfig;
