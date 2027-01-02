import type { NextConfig } from 'next';

const config: NextConfig = {
  poweredByHeader: false,
  experimental: { optimizePackageImports: ['lucide-react'] },
  images: { formats: ['image/avif', 'image/webp'], qualities: [60, 75], deviceSizes: [390, 640, 828, 1080, 1440, 1920, 2400] },
  async headers() {
    return [{ source: '/:path*', headers: [
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'X-Robots-Tag', value: 'noindex, nofollow' }, // remove when the site goes live
    ] }];
  },
};
export default config;
