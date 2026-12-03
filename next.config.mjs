/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  // the oldest address goes straight to Booksle; readbookly is NOT redirected here: its page carries readers' data over (lib/move.ts)
  async redirects() {
    return [{ source: '/:path*', has: [{ type: 'host', value: 'bookly-jet-theta.vercel.app' }], destination: 'https://booksle.vercel.app/:path*', permanent: true }];
  },
  async headers() {
    return [
      { source: '/covers/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      { source: '/(app|reveal).js', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      { source: '/vendor/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      { source: '/(.*)', headers: [
        { key: 'Permissions-Policy', value: 'camera=(self)' },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        // nobody may load the site inside their own page (stops click-tricking through an invisible frame)
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'Content-Security-Policy', value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' }
      ] }
    ];
  }
};
export default nextConfig;
