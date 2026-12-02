// Jarir books collected on Mohamed's own computer with tools/jarir-local.mjs (Jarir blocks cloud servers),
// saved in data/jarir/*.json. Each run imports the books from those files that aren't in the catalogue yet.
// Accepts both the tool's own shape ({books:[{isbn13,title,cover,genre,...}]}) and a cleaned array of
// importer-shaped items ([{source_id,title,cover_src,store_cats,raw,...}]).
import { readdir, readFile } from 'node:fs/promises';
import { log } from '../lib.mjs';

const ntitle = (t) => String(t || '').replace(/[ً-ٰٟـ]/g, '').replace(/\s+/g, ' ').trim();

export async function* jarirFileBooks({ known = new Set(), limit = 2000 } = {}) {
  const dir = new URL('../../../data/jarir/', import.meta.url);
  const files = (await readdir(dir).catch(() => [])).filter((f) => f.endsWith('.json'));
  const all = [];
  for (const f of files) {
    let j; try { j = JSON.parse(await readFile(new URL(f, dir), 'utf8')); } catch (e) { log(`jarir file ${f}: ${e.message}`); continue; }
    for (const b of Array.isArray(j) ? j : j.books || []) if (b && b.title) all.push(b);
  }
  // Jarir sometimes gives two different books the same ISBN: then the ISBN can't be trusted for either
  const titlesBy = new Map();
  for (const b of all) if (b.isbn13) (titlesBy.get(b.isbn13) || titlesBy.set(b.isbn13, new Set()).get(b.isbn13)).add(ntitle(b.title));
  const badIsbn = new Set([...titlesBy].filter(([, s]) => s.size > 1).map(([i]) => i));
  if (badIsbn.size) log(`jarir: ${badIsbn.size} ISBNs shared by different titles, importing those without ISBN`);
  let n = 0;
  for (const b of all) {
    if (n >= limit) break;
    const sku = String(b.source_id || b.raw?.sku || '');
    const isbn = b.isbn13 && !badIsbn.has(b.isbn13) ? b.isbn13 : null;
    const id = isbn || (sku ? 'sku:' + sku : null);
    if (!id || known.has(id) || (isbn && known.has(isbn))) continue;
    known.add(id); n++;
    const pages = b.raw?.pages || b.pages || null, pub = b.publisher || b.raw?.ext_publisher || null;
    yield {
      source_id: id, url: b.url, title: b.title, author: b.author || null, publisher: pub,
      isbn13: isbn, lang: b.lang === 'en' ? 'en' : 'ar', store_cats: b.store_cats || [b.genre || ''].filter(Boolean), cover_src: b.cover_src || b.cover || null,
      raw: { year: b.raw?.year || b.year || null, pages, ext_publisher: pub, ext_pages: pages, sku: sku || null }
    };
  }
  log(`jarir files: ${n} new books`);
}
