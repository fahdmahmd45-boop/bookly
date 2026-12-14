// Books from Rawnq Life (رونق الحياة, rawnqlife.com) — data/rawnq/batch-*.json, copied from the store's public pages
// on 2026-12-15 (Mohamed has the store's permission). Each book: id, title, author, translator, publisher, category,
// blurb, cover_file (in data/rawnq/covers), source_url. The store shows no ISBN, year or page count; isbn13 (with
// isbn_source) was added later from library and publisher catalogues where the title, author and publisher matched,
// and the enrich step looks up the rest. The store's price and stock are not kept (Booksle never sells books).
// The blurb is the description of new books and fills empty ones (raw.trusted), after the model has trimmed it.
import { readdir, readFile } from 'node:fs/promises';
import { log, hash, isbn13 } from '../lib.mjs';

const NUM = '(?:\\d+|[٠-٩]+|ثلاثة|ثلاث|أربعة|اربعة|خمسة|ستة|سبعة|ثمانية|تسعة|عشرة)';
/* A set's title carries things that are not the book's name: how many volumes it came in («- ثلاثة أجزاء», «4 أجزاء»,
   «جزءان 1/2», «(المجموعة الكاملة 4 أجزاء)»), «مجموعة … كاملة», and «(اصدار خاص)». They go to the edition note. */
export function cleanTitle(t) {
  let s = String(t || '').replace(/[\u200e\u200f]/g, '').replace(/\s+/g, ' ').trim();
  const notes = [];
  const take = (re, note) => { if (re.test(s)) { if (note) notes.push(note); s = s.replace(re, ' '); } };
  // a bracket holding only volume words: «(المجموعة الكاملة 4 أجزاء)», «(المجموعة كاملة)», «(3 أجزاء)»
  const VOL = new RegExp(`^\\s*(?:المجموعة|(?:ال)?كاملة|${NUM}|أجزاء|اجزاء|جزءان|جزءين|جزئين|جزآن|\\s)+$`);
  s = s.replace(/\(([^()]*)\)/g, (m, inner) => { if (!VOL.test(inner)) return m; notes.push(/جزء[ان]|جزئين|جزآن/.test(inner) && !/أجزاء|اجزاء/.test(inner) ? 'جزآن' : 'مجلدات متعددة'); return ' '; });
  take(new RegExp(`[-–]?\\s*${NUM}\\s*(?:أجزاء|اجزاء)`, 'g'), 'مجلدات متعددة');
  take(/[-–]?\s*(?:جزءان|جزءين|جزئين|جزآن)/g, 'جزآن');
  take(/\s\d\s*\/\s*\d\s*$/g, null);
  take(/\(\s*(?:اصدار|إصدار)\s*خاص\s*\)/g, 'إصدار خاص');
  take(/\(\s*مع\s*الصور\s*والرسومات\s*\)/g, 'مصوّر');
  s = s.replace(/^مجموعة\s+(?!كتب)/, '').replace(/\s+كاملة\s*$/, '');
  s = s.replace(/\(\s+/g, '(').replace(/\s+\)/g, ')').replace(/\(\s*\)/g, '').replace(/\s+/g, ' ').replace(/\s*[-–]\s*$/, '').trim();
  return { title: s, notes: [...new Set(notes)] };
}

export async function* rawnqFileBooks({ known = new Set(), limit = 2000 } = {}) {
  const dir = new URL('../../../data/rawnq/', import.meta.url);
  const files = (await readdir(dir).catch(() => [])).filter((f) => /^batch-.*\.json$/.test(f)).sort();
  let n = 0;
  for (const f of files) {
    let list; try { list = JSON.parse(await readFile(new URL(f, dir), 'utf8')); } catch (e) { log(`rawnq file ${f}: ${e.message}`); continue; }
    for (const b of Array.isArray(list) ? list : []) {
      if (n >= limit) break;
      if (!b?.title || !b?.id) continue;
      const { title, notes } = cleanTitle(b.title);
      const id = 'rawnq-' + b.id;   // the store's product number: a second run never adds a book twice
      if (!title || known.has(id)) continue;
      known.add(id); n++;
      yield {
        source_id: id, url: b.source_url || null, title, author: b.author || null, publisher: b.publisher || null,
        isbn13: isbn13(b.isbn13) || null, lang: /[؀-ۿ]/.test(title) ? 'ar' : 'en', store_cats: b.category ? [b.category] : [],
        cover_src: b.cover_file ? `file:data/rawnq/covers/${b.cover_file}` : null,
        raw: { trusted: true, year: null, pages: null, ext_publisher: b.publisher || null, translator: b.translator || null,
          edition: notes.join('، ') || null, store_title: b.title, pub_desc: b.blurb || null, desc_tidy: true, pre: b.pre || undefined, other_publishers: b.other_publishers || undefined }
      };
    }
  }
  log(`rawnq files: ${n} new books`);
}
