import { catalogJSON } from '@/lib/catalog';

// GET /api/catalog?v=<hash> (first part) and /api/catalog?v=<hash>&part=more (the rest, see splitCatalog). When the hash matches the current catalog the response is cached for a year
// (browser and CDN, keyed by the full URL); a stale or missing hash gets the current catalog with a short cache.
export async function GET(req: Request) {
  let cat;
  // the database can't be read right now: say so and cache nothing, so the page's loader tries again (never an old catalogue)
  try { cat = await catalogJSON(); } catch { return new Response('{"error":"unavailable"}', { status: 503, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } }); }
  const { body: first, more, v } = cat;
  const q = new URL(req.url).searchParams, asked = q.get('v');
  const body = q.get('part') === 'more' ? more : first;
  const fresh = asked === v;
  return new Response(body, {
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': fresh ? 'public, max-age=31536000, immutable' : 'public, max-age=0, must-revalidate',
      // an old or missing hash: the CDN answers from its copy and refreshes it in the background after a minute, so nobody
      // waits for the catalogue to be rebuilt (that took 2 to 14 s while an import was running)
      'cdn-cache-control': fresh ? 'public, max-age=31536000' : 'public, max-age=60, stale-while-revalidate=86400',
      'x-catalog-version': v
    }
  });
}
