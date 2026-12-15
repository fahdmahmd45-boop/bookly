// Books from Dar Al Adab Al Arabi (دار الأدب العربي, daraladab.ae) — data/adab/books.json, the publisher's whole store
// as Mohamed sent it on 2026-12-15, without children's books, English-language books, textbooks and cookbooks.
// Each book: id (the store's product slug), title, author, translator, isbn13, year, pages, blurb, cover_file
// (in data/adab/covers), source_url, publisher, category, and cls — the classification done by hand in a chat, in the
// same fields the model returns, so these books never go to the paid model (promote reads it as raw.pre).
// ISBNs that the store gives to two different books, or that belong to another book already on the site, were left
// out (and the covers fetched by them), so a book is never linked to the wrong work. Price and stock are not kept
// (Booksle never sells books).
import { readFile } from 'node:fs/promises';
import { log, isbn13 } from '../lib.mjs';
import { cleanTitle } from './rawnqfile.mjs';

export async function* adabFileBooks({ known = new Set(), limit = 2000 } = {}) {
  let list;
  try { list = JSON.parse(await readFile(new URL('../../../data/adab/books.json', import.meta.url), 'utf8')); }
  catch (e) { log(`adab file: ${e.message}`); return; }
  let n = 0;
  for (const b of Array.isArray(list) ? list : []) {
    if (n >= limit) break;
    if (!b?.title || !b?.id || !b.cls) continue;
    const { title, notes } = cleanTitle(b.title);
    const id = 'adab-' + b.id;   // the store's product slug: a second run never adds a book twice
    if (!title || known.has(id)) continue;
    known.add(id); n++;
    // the hand-written description (cls.desc) replaces the store's blurb when there is one; null drops a blurb
    // that is only the store's placeholder
    const desc = 'desc' in b.cls ? b.cls.desc : b.blurb;
    const { desc: _d, desc_ai, ...pre } = b.cls;
    // the store's year is its edition's: it stands for the book's year only when the book was written in Arabic
    const arabicOriginal = !pre.orig_lang || pre.orig_lang === 'ar';
    yield {
      source_id: id, url: b.source_url || null, title, author: b.author || null, publisher: b.publisher || null,
      isbn13: isbn13(b.isbn13) || null, lang: 'ar', store_cats: b.category ? [b.category] : [],
      cover_src: b.cover_file ? `file:data/adab/covers/${b.cover_file}` : null,
      raw: { trusted: true, year: arabicOriginal ? b.year || null : null, edition_year: b.year || null, pages: b.pages || null, ext_publisher: b.publisher || null, translator: b.translator || null,
        edition: notes.join('، ') || null, store_title: b.title, pub_desc: desc || null, desc_tidy: true,
        desc_src: desc_ai ? 'ai' : undefined, pre }
    };
  }
  log(`adab file: ${n} new books`);
}
