import type { NextConfig } from 'next';

const headers = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Content-Security-Policy', value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
];

const nextConfig: NextConfig = {
  // A second local copy uses its own folder, see qa-tests/start-servicehub.mjs.
  distDir: process.env.NEXT_DIST_DIR || '.next',
  headers: async () => [{ source: '/:path*', headers }],
};

export default nextConfig;
