// Diagnostic only (writes nothing): which shop platform each publisher/bookstore site runs on,
// and whether its public product feed answers, so we can write the right importer for it.
const UA = 'BooklyBot/1.0 (+https://readbookly.vercel.app; book discovery, not a store)';
const sites = (process.argv[2] || '').split(',').filter(Boolean);
const hit = async (u, n = 600) => {
  try {
    const r = await fetch(u, { headers: { 'User-Agent': UA, 'Accept-Language': 'ar,en' }, redirect: 'follow', signal: AbortSignal.timeout(20000) });
    const t = await r.text();
    return { s: r.status, url: r.url, t, head: t.slice(0, n).replace(/\s+/g, ' ') };
  } catch (e) { return { s: 'ERR ' + e.message, t: '', head: '' }; }
};
for (const d of sites) {
  console.log('\n######', d);
  const home = await hit(`https://${d}/`, 200);
  const t = home.t;
  console.log('home', home.s, home.url, 'len', t.length);
  console.log('platform hints', ['Shopify', 'cdn.shopify', 'woocommerce', 'wp-content', 'salla', 'zid.sa', 'Magento', 'mage/', 'opencart', 'prestashop', 'wix', 'squarespace', 'next/static', '__NEXT_DATA__'].filter((k) => t.toLowerCase().includes(k.toLowerCase())));
  const robots = await hit(`https://${d}/robots.txt`, 800);
  console.log('robots', robots.s, robots.head.slice(0, 500));
  const shop = await hit(`https://${d}/products.json?limit=2`, 700);
  console.log('shopify products.json', shop.s, shop.head.slice(0, 400));
  const woo = await hit(`https://${d}/wp-json/wc/store/v1/products?per_page=2`, 900);
  console.log('woo store api', woo.s, woo.head.slice(0, 600));
  const sm = await hit(`https://${d}/sitemap.xml`, 600);
  console.log('sitemap.xml', sm.s, sm.head.slice(0, 400));
  const smi = await hit(`https://${d}/sitemap_index.xml`, 600);
  console.log('sitemap_index.xml', smi.s, smi.head.slice(0, 400));
}
