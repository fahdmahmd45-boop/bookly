// Salla storefronts (raffbook.com, dbjstore.com, …): sitemap → product pages → OpenGraph/product meta.
import { get, metas, sitemapUrls, childSitemaps, log } from '../lib.mjs';

export async function* sallaProducts(base, { known = new Set(), limit = Infinity, delay = 3000 } = {}) {
  const index = await get(`${base}/sitemap.xml`, { delay });
  const maps = index ? childSitemaps(index) : [];
  const entries = [];
  for (const m of maps.length ? maps : [`${base}/sitemap.xml`]) {
    const xml = await get(m, { delay });
    if (xml) entries.push(...sitemapUrls(xml).filter((u) => !/\/(category|tags|brands|blog|pages?)\//.test(u.loc) && u.loc.replace(/\/$/, '') !== base));
  }
  log(`${base}: ${entries.length} candidate product URLs`);
  let n = 0;
  for (const e of entries) {
    if (n >= limit) break;
    if (known.has(e.loc)) continue;
    let html;
    try { html = await get(e.loc, { delay }); }
    catch (err) { log(`${base}: stopped crawling (${err.message}); will continue next run`); return; }
    if (!html) continue;
    const m = metas(html);
    if (m['og:type'] && m['og:type'] !== 'product') continue;
    const id = m['product:retailer_item_id'] || (m.canonical || '').match(/\/p(\d+)/)?.[1];
    if (!id) continue;
    n++;
    const site = m['og:site_name'] || '';
    let title = (m['og:title'] || m['twitter:title'] || '').replace(new RegExp(`\\s*\\|\\s*${site.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`), '').trim();
    let author = null;
    const parts = title.split(/\s+[-–—]\s+/);
    if (parts.length >= 2) { author = parts.pop().trim(); title = parts.join(' - ').trim(); }
    const cats = (m['product:category'] || '').split(',').map((s) => s.trim()).filter((s) => s && s !== 'الكل');
    const desc = m['og:description'] && m['og:description'] !== m['description'] ? m['og:description'] : null;
    yield {
      source_id: id, url: e.loc, title, author, store_cats: cats,
      cover_src: m['og:image'] || e.img, raw: { canonical: m.canonical, meta: m, desc, available: m['product:availability'] }
    };
  }
}
