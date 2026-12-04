// Books from Diwan publishing's own list (data/diwan/*.json), sent to Mohamed by the publisher. Arabic and English
// only (French and colouring books were left out when the file was made). The publisher's blurb was shortened and
// stripped of heavy spoilers by hand; it is the description of new books and fills empty ones (raw.trusted).
// Covers come from the publisher's Google Drive links.
import { readdir, readFile } from 'node:fs/promises';
import { log } from '../lib.mjs';

export async function* diwanFileBooks({ known = new Set(), limit = 2000 } = {}) {
  const dir = new URL('../../../data/diwan/', import.meta.url);
  const files = (await readdir(dir).catch(() => [])).filter((f) => f.endsWith('.json'));
  let n = 0;
  for (const f of files) {
    let j; try { j = JSON.parse(await readFile(new URL(f, dir), 'utf8')); } catch (e) { log(`diwan file ${f}: ${e.message}`); continue; }
    for (const b of j.books || []) {
      if (n >= limit) break;
      if (!b?.isbn13 || !b.title || (b.lang !== 'ar' && b.lang !== 'en') || known.has(b.isbn13)) continue;
      known.add(b.isbn13); n++;
      yield {
        source_id: b.isbn13, url: b.url || null, title: b.title, author: b.author || null, publisher: b.publisher || 'ديوان للنشر',
        isbn13: b.isbn13, lang: b.lang, store_cats: b.cat ? [b.cat] : [],
        // Drive's direct download link; confirm=t answers Drive's «too large to scan for viruses» notice for big print files
        cover_src: b.cover_drive_id ? `https://drive.usercontent.google.com/download?id=${b.cover_drive_id}&export=download&confirm=t` : null,
        // a reprint's year is the reprint's, not the book's: only a first edition's year is kept
        raw: { trusted: true, year: !b.edition || /الأولى/.test(b.edition) ? b.year || null : null, pages: b.pages || null, ext_publisher: b.publisher || 'ديوان للنشر', ext_pages: b.pages || null,
          binding: b.binding || null, edition: b.edition || null, pub_desc: b.desc || null }
      };
    }
  }
  log(`diwan files: ${n} new books`);
}
