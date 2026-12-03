/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  // one address only: the old domain sends people to readbookly, so they don't end up signed out on a second site
  async redirects() {
    // booksle.vercel.app (the new name) forwards here too, until readers' saved data is moved to a new address
    return ['bookly-jet-theta.vercel.app', 'booksle.vercel.app'].map((value) => ({ source: '/:path*', has: [{ type: 'host', value }], destination: 'https://readbookly.vercel.app/:path*', permanent: value !== 'booksle.vercel.app' }));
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
