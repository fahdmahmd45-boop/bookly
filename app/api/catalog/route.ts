import { catalogJSON } from '@/lib/catalog';

// GET /api/catalog?v=<hash> (first part) and /api/catalog?v=<hash>&part=more (the rest, see splitCatalog). When the hash matches the current catalog the response is cached for a year
// (browser and CDN, keyed by the full URL); a stale or missing hash gets the current catalog with a short cache.
export async function GET(req: Request) {
  const { body: first, more, v } = await catalogJSON();
  const q = new URL(req.url).searchParams, asked = q.get('v');
  const body = q.get('part') === 'more' ? more : first;
  const fresh = asked === v;
  return new Response(body, {
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': fresh ? 'public, max-age=31536000, immutable' : 'public, max-age=0, must-revalidate',
      'cdn-cache-control': fresh ? 'public, max-age=31536000' : 'public, max-age=60',
      'x-catalog-version': v
    }
  });
}
