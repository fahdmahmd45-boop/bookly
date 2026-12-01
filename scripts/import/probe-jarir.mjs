// Diagnostic only (writes nothing): how Jarir's sitemap and book pages look today, to fix the Jarir importer.
import { get } from './lib.mjs';

const index = await get('https://www.jarir.com/sitemap_sa_ar.xml', { delay: 500 });
const maps = [...(index || '').matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/g)].map((m) => m[1]);
console.log('sitemaps in index:', maps.length, maps.slice(0, 12));
let all = 0, isbnUrls = [], groups = {};
for (const m of maps) {
  const xml = await get(m, { delay: 500 });
  const locs = [...(xml || '').matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/g)].map((x) => x[1]);
  all += locs.length;
  for (const u of locs) { const i = u.match(/-(97[89]\d{10})\.html$/); if (i) { isbnUrls.push(u); const g = i[1].slice(0, 6); groups[g] = (groups[g] || 0) + 1; } }
  console.log('sitemap', m, 'urls', locs.length);
}
console.log('total urls', all, '| ending in an ISBN', isbnUrls.length);
console.log('top ISBN prefixes', Object.entries(groups).sort((a, b) => b[1] - a[1]).slice(0, 20));
for (const u of isbnUrls.sort(() => Math.random() - 0.5).slice(0, 3)) {
  const r = await fetch(u, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; BooklyBot/1.0; +https://readbookly.vercel.app)', 'Accept-Language': 'ar' } });
  const h = await r.text();
  console.log('\n=== page', u, 'status', r.status, 'length', h.length);
  console.log('script types', [...new Set([...h.matchAll(/<script([^>]*)>/g)].map((m) => (m[1].match(/type="([^"]+)"/) || [, 'js'])[1]))]);
  console.log('ld+json blocks', [...h.matchAll(/application\/ld\+json[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1].slice(0, 300)));
  console.log('og', [...h.matchAll(/<meta[^>]+property="og:([a-z:]+)"[^>]+content="([^"]{0,120})/g)].map((m) => m[1] + '=' + m[2]));
  console.log('json state markers', ['__NEXT_DATA__', '__NUXT__', '__INITIAL_STATE__', 'window.__', 'apollo', 'magento', 'algolia', 'catalogv1', 'graphql'].filter((k) => h.includes(k)));
  const isbn = u.match(/(97[89]\d{10})/)[1];
  const at = h.indexOf(isbn);
  console.log('isbn appears at', at, at >= 0 ? JSON.stringify(h.slice(Math.max(0, at - 300), at + 200)) : '');
  console.log('api urls seen', [...new Set([...h.matchAll(/https?:\/\/[a-z0-9.-]*jarir[a-z0-9.-]*\/(?:api|graphql|rest)[^"' )]*/gi)].map((m) => m[0]))].slice(0, 10));
}
