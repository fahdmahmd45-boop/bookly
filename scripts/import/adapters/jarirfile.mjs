// Jarir books collected on Mohamed's own computer with tools/jarir-local.mjs (Jarir blocks cloud servers),
// saved in data/jarir/*.json. Each run imports the books from those files that aren't in the catalogue yet.
import { readdir, readFile } from 'node:fs/promises';
import { log } from '../lib.mjs';

export async function* jarirFileBooks({ known = new Set(), limit = 2000 } = {}) {
  const dir = new URL('../../../data/jarir/', import.meta.url);
  const files = (await readdir(dir).catch(() => [])).filter((f) => f.endsWith('.json'));
  let n = 0;
  for (const f of files) {
    let j; try { j = JSON.parse(await readFile(new URL(f, dir), 'utf8')); } catch (e) { log(`jarir file ${f}: ${e.message}`); continue; }
    for (const b of j.books || []) {
      if (n >= limit) return;
      if (!b.isbn13 || !b.title || known.has(b.isbn13)) continue;
      known.add(b.isbn13); n++;
      yield {
        source_id: b.isbn13, url: b.url, title: b.title, author: b.author || null, publisher: b.publisher || null,
        isbn13: b.isbn13, lang: b.lang === 'en' ? 'en' : 'ar', store_cats: [b.genre || ''].filter(Boolean), cover_src: b.cover || null,
        raw: { year: b.year || null, pages: b.pages || null, ext_publisher: b.publisher || null, ext_pages: b.pages || null }
      };
    }
  }
  log(`jarir files: ${n} new books`);
}
