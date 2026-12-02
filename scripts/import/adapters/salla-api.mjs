// Salla stores through the storefront API their own pages use (api.salla.dev, public, needs the store's id).
// Unlike the sitemap (Raff's lists only ~300 products) this reaches every product, including whole publisher
// sections such as Dar Sader's. Products listed under `first` categories come first.
import { get, log, decode } from '../lib.mjs';

const PUB = { 'صادر': 'دار صادر' };
// Raff also sells services and gifts under book-like names (a poem line + "- خط يد" is a handwritten card, not a book)
const NOT_BOOK = /(خط\s*يد|بخط\s*اليد|كاليجراف|بطاقة|كرت|إهداء|اهداء|تغليف|ستيكر|ملصق|فاصل|بوكمارك|دفتر|مفكرة|كشكول|بلانر|planner|journal|gift|صندوق|بوكس|باقة|قسيمة|بطاقة هدية)/i;

async function storeId(base) {
  const html = await get(base, { delay: 1500 });
  return (html || '').match(/"store"\s*:\s*\{\s*"id"\s*:\s*"?(\d{4,12})/)?.[1] || null;
}

export async function* sallaApiProducts(base, { known = new Set(), limit = 300, first = [] } = {}) {
  const sid = await storeId(base);
  if (!sid) { log(`${base}: store id not found`); return; }
  const headers = { 'Store-Identifier': sid, Accept: 'application/json' };
  const starts = [...first.map((c) => `https://api.salla.dev/store/v1/products?source=categories&source_value[]=${c}&per_page=50`), 'https://api.salla.dev/store/v1/products?per_page=50'];
  let n = 0;
  for (let url of starts) {
    let pages = 0;
    while (url && n < limit && pages < 400) {
      let j;
      try { j = await get(url, { type: 'json', delay: 1200, headers }); } catch (e) { log(`${base} api: ${e.message}`); break; }
      pages++;
      for (const p of j?.data || []) {
        if (n >= limit) break;
        const id = String(p.id || '');
        if (!id || known.has(id) || p.type && p.type !== 'product') continue;
        known.add(id);
        if (NOT_BOOK.test(p.name || '')) continue;
        let title = decode(p.name || '').replace(/["“”]/g, '"').trim(), author = null;
        const parts = title.split(/\s+[-–—]\s+/);
        if (parts.length >= 2) { author = parts.pop().trim(); title = parts.join(' - ').trim(); }
        const brand = p.brand?.name ? (PUB[p.brand.name] || p.brand.name) : null;
        n++;
        yield {
          source_id: id, url: p.url, title, author, store_cats: [brand].filter(Boolean),
          cover_src: p.image?.url || null, raw: { ext_publisher: brand, desc: null, available: p.is_available }
        };
      }
      url = j?.cursor?.next || null;
    }
    log(`${base} api ${url === null ? 'done' : 'stopped'}: ${n} new so far`);
  }
}
