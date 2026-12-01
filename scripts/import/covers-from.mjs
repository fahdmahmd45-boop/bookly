// Attach covers (and the edition facts the page states) from given store pages to editions already in the catalogue.
// Input: scripts/import/covers.json — [{ "work": "fire-and-blood", "lang": "ar", "url": "https://www.jarir.com/....html" }]
// Used for single books added by hand; the regular importer handles the rest.
import { readFileSync } from 'node:fs';
import { db, get, log, uploadCover, decode, metas } from './lib.mjs';

const list = JSON.parse(readFileSync(new URL('./covers.json', import.meta.url), 'utf8'));

function ldBook(html) {
  for (const s of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try {
      const all = [].concat(JSON.parse(s[1])['@graph'] || JSON.parse(s[1]));
      const b = all.find((x) => x && (x['@type'] === 'Book' || x['@type'] === 'Product' || (Array.isArray(x['@type']) && x['@type'].includes('Book'))));
      if (b) return b;
    } catch { /* not JSON */ }
  }
  return null;
}

let ok = 0;
for (const it of list) {
  try {
    const html = await get(it.url, { delay: 2000 });
    if (!html) { log(`${it.work}/${it.lang}: page gone`); continue; }
    const m = metas(html), b = ldBook(html) || {};
    const img = m['og:image'] || (Array.isArray(b.image) ? b.image[0] : b.image);
    if (!img) { log(`${it.work}/${it.lang}: no cover on page`); continue; }
    const pic = await get(decode(img), { type: 'bytes', delay: 1000 });
    if (!pic || pic.bytes.length < 3000) { log(`${it.work}/${it.lang}: cover too small`); continue; }
    const url = await uploadCover(`manual/${it.work}-${it.lang}.jpg`, pic.bytes, pic.type);
    const patch = { cover_url: url, source_url: it.url };
    if (it.set) Object.assign(patch, it.set);   // facts read off the page by a person (publisher, pages, isbn13…)
    await db(`editions?work_id=eq.${encodeURIComponent(it.work)}&lang=eq.${it.lang}`, { method: 'PATCH', body: patch, prefer: 'return=minimal' });
    log(`${it.work}/${it.lang}: cover attached (${Math.round(pic.bytes.length / 1024)} KB)`);
    ok++;
  } catch (e) { log(`${it.work}/${it.lang}: ${e.message}`); }
}
log(`done: ${ok}/${list.length}`);
if (!ok) process.exit(1);
