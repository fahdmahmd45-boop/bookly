// Read-only: where does Raff keep a product's author? Tries the storefront API detail endpoints and the product page.
const IDS = process.argv[2] ? process.argv[2].split(',') : ['754421876', '1284977797', '1668801072', '670665085', '1666761243'];
const UA = 'Mozilla/5.0 (compatible; BooklyBot/1.0; +https://readbookly.vercel.app)';
const H = { 'Store-Identifier': '1991402881', Accept: 'application/json', 'User-Agent': UA };
const grab = (s) => { const out = []; for (const re of [/(المؤلف|الكاتب|تأليف|المؤلفة|الكاتبة)[^<>"]{0,80}/g, /isbn[^<>]{0,40}/gi, /"author"[^}]{0,120}/g]) for (const m of s.matchAll(re)) out.push(m[0].replace(/\s+/g, ' ')); return [...new Set(out)].slice(0, 8); };
for (const id of IDS) {
  console.log('\n===', id);
  for (const u of [`https://api.salla.dev/store/v1/products/${id}/details`, `https://api.salla.dev/store/v1/products/${id}`, `https://api.salla.dev/store/v1/products/details/${id}`]) {
    try { const r = await fetch(u, { headers: H }); const t = await r.text(); let keys = ''; try { const j = JSON.parse(t); keys = Object.keys(j.data || j).join(','); } catch {}
      console.log(r.status, u.replace('https://api.salla.dev/store/v1', ''), 'keys:', keys.slice(0, 300)); if (r.ok) { console.log('  hits:', JSON.stringify(grab(t))); const j = JSON.parse(t).data || {}; console.log('  desc:', String(j.description || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 300)); if (id === IDS[0] || id === IDS[2]) { const j2 = JSON.parse(t).data || {}; delete j2.images; console.log('  FULL:', JSON.stringify(j2).slice(0, 3500)); } console.log('  sku/mpn/gtin:', j.sku, j.mpn, j.gtin, '| brand:', j.brand?.name, '| tags:', JSON.stringify(j.tags || j.metadata || '').slice(0, 150)); } }
    catch (e) { console.log('ERR', u, e.message); }
    await new Promise((r) => setTimeout(r, 1200));
  }
  try { const r = await fetch(`https://raffbook.com/p${id}`, { headers: { 'User-Agent': UA } }); const t = await r.text(); console.log('page', r.status, t.length, 'hits:', JSON.stringify(grab(t)));
    const ld = [...t.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1].replace(/\s+/g, ' ').slice(0, 400)); console.log('  ld:', ld.join(' || ').slice(0, 700)); } catch (e) { console.log('page ERR', e.message); }
  await new Promise((r) => setTimeout(r, 1500));
}
