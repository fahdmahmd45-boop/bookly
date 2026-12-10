import { getCatalog } from '@/lib/catalog';

export const runtime = 'nodejs';

// Serves a catalogue book's full cover from Booksle's own address, so the share card can draw it on a canvas
// and still export the picture (a cover drawn straight from a store's server would lock the canvas).
// It only fetches covers the catalogue already lists, looked up by book id: it never takes a URL from the caller.
const MAX = 6 * 1024 * 1024;

export async function GET(req: Request) {
  const u = new URL(req.url);
  const id = u.searchParams.get('id') || '';
  const lang = u.searchParams.get('l') === 'en' ? 'en' : 'ar';
  if (!/^[\w-]{1,120}$/.test(id)) return new Response('bad id', { status: 400 });
  let cat;
  try { cat = await getCatalog(); } catch { return new Response('cover unavailable', { status: 503, headers: { 'cache-control': 'no-store' } }); }
  const w = cat.W.find((x) => x.id === id);
  const ed = w && (w[lang] || w.ar || w.en);
  const src = ed?.img;
  if (!src) return new Response('no cover', { status: 404 });
  if (src.startsWith('/')) return Response.redirect(new URL(src, u.origin), 302);
  if (!/^https:\/\//.test(src)) return new Response('no cover', { status: 404 });
  try {
    const r = await fetch(src, { headers: { 'user-agent': 'Mozilla/5.0 (compatible; Booksle/1.0; +https://booksle.vercel.app)' }, signal: AbortSignal.timeout(8000) });
    const type = r.headers.get('content-type') || '';
    if (!r.ok || !type.startsWith('image/')) return new Response('cover unavailable', { status: 502 });
    const buf = await r.arrayBuffer();
    if (buf.byteLength > MAX) return new Response('cover too large', { status: 502 });
    return new Response(buf, { headers: { 'content-type': type, 'cache-control': 'public, max-age=86400, s-maxage=604800', 'x-content-type-options': 'nosniff' } });
  } catch {
    return new Response('cover unavailable', { status: 504 });
  }
}
