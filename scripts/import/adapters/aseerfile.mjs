// Books from Aseer Al Kotb (عصير الكتب) — data/aseer/batch-*.json, gathered from the publisher's own site with
// the publisher's permission (Mohamed, Dec 2026). Each book: title, author, translator, isbn13, year, pages, blurb,
// cover_file (in data/aseer/covers), source_url. The publisher's blurb is the description of new books and fills
// empty ones (raw.trusted).
import { readdir, readFile } from 'node:fs/promises';
import { log, hash } from '../lib.mjs';

/* The store's title carries things that are not part of the book's name: the binding («هارد كوفر») and
   «(جزئين)», which go to the edition note. A volume number («ج3») is left for the model: it is the publisher's
   own number in a collection («كلب آل باسكرفيل ج3») or a real sequel («أنتيخريستوس ج2»), and only knowing the
   book tells which, so the classify prompt decides it. */
export function cleanTitle(t) {
  let s = String(t || '').replace(/\s+/g, ' ').trim();
  const notes = [];
  if (/هارد\s*كوفر|غلاف\s*مقوى/.test(s)) { notes.push('غلاف مقوى'); s = s.replace(/[-–]?\s*(مجلد\s*)?(هارد\s*كوفر|غلاف\s*مقوى)/g, ''); }
  if (/\(\s*(جزئين|جزءين|جزآن)\s*\)/.test(s)) { notes.push('جزآن'); s = s.replace(/\(\s*(جزئين|جزءين|جزآن)\s*\)/g, ''); }
  s = s.replace(/\(\s+/g, '(').replace(/\s+\)/g, ')').replace(/\s+/g, ' ').replace(/\s*[-–]\s*$/, '').trim();
  return { title: s, notes };
}

export async function* aseerFileBooks({ known = new Set(), limit = 2000 } = {}) {
  const dir = new URL('../../../data/aseer/', import.meta.url);
  const files = (await readdir(dir).catch(() => [])).filter((f) => /^batch-.*\.json$/.test(f)).sort();
  let n = 0;
  for (const f of files) {
    let list; try { list = JSON.parse(await readFile(new URL(f, dir), 'utf8')); } catch (e) { log(`aseer file ${f}: ${e.message}`); continue; }
    for (const b of Array.isArray(list) ? list : []) {
      if (n >= limit) break;
      if (!b?.title) continue;
      const { title, notes } = cleanTitle(b.title);
      const isbn = /^97[89]\d{10}$/.test(b.isbn13 || '') ? b.isbn13 : null;
      // a book with no ISBN keys on its title and author, so a second run never adds it twice
      const id = isbn || 'aseer-' + hash(`${title}|${b.author || ''}`);
      if (!title || known.has(id)) continue;
      known.add(id); n++;
      yield {
        source_id: id, url: b.source_url || null, title, author: b.author || null, publisher: 'عصير الكتب',
        isbn13: isbn, lang: 'ar', store_cats: [],
        cover_src: b.cover_file ? `file:data/aseer/covers/${b.cover_file}` : null,
        // the year on the store is this printing's, not the book's: the model gives the original year
        raw: { trusted: true, year: null, pages: b.pages || null, ext_publisher: 'عصير الكتب', ext_pages: b.pages || null,
          translator: b.translator || null, edition: notes.join('، ') || null, store_title: b.title, pub_desc: b.blurb || null }
      };
    }
  }
  log(`aseer files: ${n} new books`);
}
