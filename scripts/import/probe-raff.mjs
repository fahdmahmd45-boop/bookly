// Diagnostic only: how big Raff's catalogue really is, and where Dar Sader's books are listed.
const UA = 'BooklyBot/1.0 (+https://readbookly.vercel.app; book discovery, not a store)';
const get = async (u) => { const r = await fetch(u, { headers: { 'User-Agent': UA, 'Accept-Language': 'ar' } }); return { s: r.status, t: await r.text(), url: r.url }; };
const base = 'https://raffbook.com';
const idx = await get(base + '/sitemap.xml');
const locs = (x) => [...x.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/g)].map((m) => m[1]);
console.log('sitemap', idx.s, 'entries', locs(idx.t).length, locs(idx.t).slice(0, 20));
for (const m of locs(idx.t).filter((u) => u.endsWith('.xml'))) { const x = await get(m); console.log('child', m, x.s, locs(x.t).length); }
for (const q of ['دار صادر', 'صادر']) {
  const r = await get(`${base}/search?q=${encodeURIComponent(q)}`);
  const prods = [...new Set([...r.t.matchAll(/href="(https:\/\/raffbook\.com\/[^"]*\/p\d+)"/g)].map((m) => m[1]))];
  console.log('search', q, r.s, r.url, 'products on page', prods.length, prods.slice(0, 5));
}
const brands = await get(base + '/brands');
console.log('brands page', brands.s, [...new Set([...brands.t.matchAll(/href="(https:\/\/raffbook\.com\/brands\/[^"]+)"[^>]*>([^<]{0,60})/g)].map((m) => m[1] + ' ' + m[2].trim()))].slice(0, 60));
const home = await get(base);
console.log('categories', [...new Set([...home.t.matchAll(/href="(https:\/\/raffbook\.com\/[^"]*\/c\d+)"[^>]*>([^<]{0,50})/g)].map((m) => m[1] + ' ' + m[2].trim()))].slice(0, 60));
