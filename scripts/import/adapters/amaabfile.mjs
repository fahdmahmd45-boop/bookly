// Books from Amaabaad (عماباد, amaabaad.com) — data/amaab/books.json, built from the store's catalogue file Mohamed
// sent on 2026-12-15: only the books that were not already on the site or in the other book files, without
// children's books, health guides and the books held back for Mohamed's review.
// Each book: id (the store's product number, /p<id>), title (cleaned of publisher names and edition notes),
// store_title, author, translator, publisher, isbn13, year (the edition's year), pages, category, description,
// cover (the store's image URL), source_url, and cls — the classification done by hand in a chat, in the same
// fields the model returns, so these books never go to the paid model (promote reads it as raw.pre).
// None of the ISBNs is shared by two books or belongs to another book on the site. Price and stock are not kept
// (Booksle never sells books).
import { readFile } from 'node:fs/promises';
import { log, isbn13 } from '../lib.mjs';

export async function* amaabFileBooks({ known = new Set(), limit = 3000 } = {}) {
  let list; try { list = JSON.parse(await readFile(new URL('../../../data/amaab/books.json', import.meta.url), 'utf8')); } catch (e) { log(`amaab file: ${e.message}`); return; }
  let n = 0;
  for (const b of Array.isArray(list) ? list : []) {
    if (n >= limit) break;
    if (!b?.title || !b?.id || !b.cls) continue;
    const id = 'amaab-' + b.id;
    if (known.has(id)) continue;
    known.add(id); n++;
    const desc = 'desc' in b.cls ? b.cls.desc : b.description;
    const { desc: _d, desc_ai, ...pre } = b.cls;
    // the store's year is its edition's: it stands for the book's year only when the book was written in Arabic
    const arabicOriginal = !pre.orig_lang || pre.orig_lang === 'ar';
    yield { source_id: id, url: b.source_url || null, title: b.title, author: b.author || null, publisher: b.publisher || null,
      isbn13: isbn13(b.isbn13) || null, lang: 'ar', store_cats: b.category ? [b.category] : [],
      cover_src: b.cover || null,
      raw: { trusted: true, year: arabicOriginal ? b.year || null : null, edition_year: b.year || null, pages: b.pages || null,
        ext_publisher: b.publisher || null, translator: b.translator || null, store_title: b.store_title || null,
        pub_desc: desc || null, desc_tidy: true, desc_src: desc_ai ? 'ai' : undefined, pre } };
  }
  log(`amaab file: ${n} new books`);
}
