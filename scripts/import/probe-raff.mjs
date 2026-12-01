// Diagnostic only: how Raff lists the books of one category (Dar Sader), page by page, and whether
// those products are in the sitemap our importer reads.
const UA = 'BooklyBot/1.0 (+https://readbookly.vercel.app; book discovery, not a store)';
const get = async (u, h = {}) => { const r = await fetch(u, { headers: { 'User-Agent': UA, 'Accept-Language': 'ar', ...h } }); return { s: r.status, t: await r.text(), url: r.url }; };
const base = 'https://raffbook.com';
const cat = '1868869435';
const catUrl = `${base}/%D8%AF%D8%A7%D8%B1-%D8%B5%D8%A7%D8%AF%D8%B1/c${cat}`;
const prodRe = /href="(https:\/\/raffbook\.com\/[^"]*?\/p(\d+))"/g;
const sm = await get(base + '/sitemap-2.xml');
const inSitemap = new Set([...sm.t.matchAll(/\/p(\d+)/g)].map((m) => m[1]));
const all = new Set();
for (let page = 1; page <= 4; page++) {
  const r = await get(`${catUrl}?page=${page}`);
  const ids = [...new Set([...r.t.matchAll(prodRe)].map((m) => m[2]))];
  ids.forEach((i) => all.add(i));
  console.log('page', page, r.s, 'products', ids.length, 'not in sitemap', ids.filter((i) => !inSitemap.has(i)).length);
  if (page === 1) {
    console.log('store hints', [...new Set([...r.t.matchAll(/(store[_-]?(?:id|identifier)["':=\s]+["']?[\w-]{3,40})/gi)].map((m) => m[1]))].slice(0, 6));
    console.log('pagination', [...new Set([...r.t.matchAll(/href="([^"]*page=\d+[^"]*)"/g)].map((m) => m[1]))].slice(0, 6));
    console.log('api hints', [...new Set([...r.t.matchAll(/(https:\/\/api\.salla\.dev[^"'\s]{0,80}|products\?[^"'\s]{0,80}|load-more[^"'\s]{0,40}|data-next[^>]{0,80})/g)].map((m) => m[1]))].slice(0, 10));
    console.log('count text', (r.t.match(/(\d+)\s*(?:منتج|منتجات)/) || [])[0]);
  }
}
console.log('category products seen', all.size, 'sitemap products', inSitemap.size);
// Salla storefront API (public, used by the store's own pages)
const page = (await get(catUrl)).t;
for (const k of ['store', 'Store-Identifier', 'twilight', 'salla.init', 'api.salla.dev', 'storeId', 'merchant']) {
  const i = page.indexOf(k); if (i >= 0) console.log('ctx', k, JSON.stringify(page.slice(Math.max(0, i - 120), i + 260)));
}
for (const m of page.matchAll(/"store"\s*:\s*\{/g)) console.log('storejson', JSON.stringify(page.slice(m.index, m.index + 220)));
const ids = [...new Set([...page.matchAll(/"store"\s*:\s*\{[^{}]{0,200}?"id"\s*:\s*"?(\d{4,12})/g)].map((m) => m[1]))];
console.log('store id candidates', ids);
for (const sid of ids.slice(0, 3)) {
  for (const u of [`https://api.salla.dev/store/v1/products?source=categories&source_value[]=${cat}&per_page=50`, `https://api.salla.dev/store/v1/products?category_id=${cat}&per_page=50`]) {
    const api = await get(u, { 'Store-Identifier': sid, Accept: 'application/json' });
    console.log('salla api', sid, u.split('?')[1], api.s, api.t.slice(0, 500));
  }
}
const smx = (await get(base + '/sitemap-2.xml')).t;
console.log('sitemap-2 sample', [...smx.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/g)].slice(0, 5).map((m) => decodeURIComponent(m[1])));
{
  const r = await get(`https://api.salla.dev/store/v1/products?source=categories&source_value[]=${cat}&per_page=50`, { 'Store-Identifier': '1991402881', Accept: 'application/json' });
  const j = JSON.parse(r.t);
  console.log('KEYS top', Object.keys(j), 'cursor', JSON.stringify(j.cursor || j.pagination || j.meta || null));
  console.log('COUNT', j.data.length);
  const p = j.data[0];
  console.log('PRODUCT keys', Object.keys(p));
  console.log('PRODUCT sample', JSON.stringify({ id: p.id, name: p.name, url: p.url, subtitle: p.subtitle, sku: p.sku, mpn: p.mpn, gtin: p.gtin, brand: p.brand, image: p.image, type: p.type, status: p.status, is_available: p.is_available, description: String(p.description || '').slice(0, 200) }).slice(0, 1500));
  console.log('NAMES', j.data.slice(0, 15).map((x) => x.name));
}
