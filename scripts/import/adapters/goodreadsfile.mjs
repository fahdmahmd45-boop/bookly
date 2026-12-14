// Goodreads books collected on Mohamed's own computer with tools/goodreads-local.mjs (Goodreads told him Booksle may
// use their data), saved in data/goodreads/*.json. Each run imports the books from those files that aren't in the
// catalogue yet. Arabic and English books only. The Goodreads description is the description of a new book and fills
// an empty one (raw.trusted, tidied by the model first); genres and rating are kept in raw. A book that comes with its
// classification (cls) is imported without the model.
import { readdir, readFile } from 'node:fs/promises';
import { log } from '../lib.mjs';

export async function* goodreadsFileBooks({ known = new Set(), limit = 2000 } = {}) {
  const dir = new URL('../../../data/goodreads/', import.meta.url);
  const files = (await readdir(dir).catch(() => [])).filter((f) => f.endsWith('.json'));
  const all = [];
  for (const f of files) {
    let j; try { j = JSON.parse(await readFile(new URL(f, dir), 'utf8')); } catch (e) { log(`goodreads file ${f}: ${e.message}`); continue; }
    for (const b of Array.isArray(j) ? j : j.books || []) if (b && b.title && b.gr_id) all.push(b);
  }
  let n = 0, skippedLang = 0;
  for (const b of all) {
    if (n >= limit) break;
    if (b.lang !== 'ar' && b.lang !== 'en') { skippedLang++; continue; }
    const id = b.isbn13 || 'gr:' + b.gr_id;
    if (known.has(id) || known.has('gr:' + b.gr_id) || (b.isbn13 && known.has(b.isbn13))) continue;
    known.add(id); n++;
    // Goodreads cover links that are its «no cover» placeholder are dropped
    const cover = b.cover && !/nophoto|no-cover|\/assets\/nophoto/i.test(b.cover) ? b.cover : null;
    // a book classified ahead (in a chat) carries cls: the fields the model would return, and in cls.desc its tidied
    // description ('' = the Goodreads text is not a description; missing = keep it as it is)
    const cls = b.cls && typeof b.cls === 'object' ? b.cls : null;
    const desc = cls && 'desc' in cls ? (cls.desc ? String(cls.desc).slice(0, 2000) : null) : b.description ? String(b.description).slice(0, 2000) : null;
    yield {
      source_id: id, url: b.url, title: b.title, author: b.author || null, publisher: b.publisher || null,
      isbn13: b.isbn13 || null, lang: b.lang, store_cats: (b.genres || []).slice(0, 4), cover_src: cover,
      raw: { year: b.year || null, pages: b.pages || null, ext_publisher: b.publisher || null, ext_pages: b.pages || null, format: b.format || null,
        translator: b.translator || null, gr_id: b.gr_id, gr_desc: desc, gr_rating: b.rating || null, gr_ratings: b.ratings_count || null,
        ...(cls ? { cls, desc_tidy: true } : {}),
        ...(desc ? { trusted: true, pub_desc: desc, desc_src: cls?.desc_ai ? 'ai' : 'goodreads' } : {}) }
    };
  }
  log(`goodreads files: ${n} new books${skippedLang ? `, ${skippedLang} skipped (not Arabic or English)` : ''}`);
}
