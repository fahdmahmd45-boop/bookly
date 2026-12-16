// New Saudi books from Thmanyah's list (instagram.com/p/Dg9qF0MDXjY, Dec 2026) — data/thmanyah/batch-*.json.
// Only the books whose title and author were confirmed on an open page (the publisher, a store, the author's page)
// are in the file; the ones known from the post alone wait until they can be checked. Each book carries its own
// classification (pre), checked by hand, so it never needs the paid model, and a short description written for
// Booksle in our own words (desc) — the blurbs found on the web are other people's text and are not copied.
import { readdir, readFile } from 'node:fs/promises';
import { log } from '../lib.mjs';

export async function* thmanyahFileBooks({ known = new Set(), limit = 2000 } = {}) {
  const dir = new URL('../../../data/thmanyah/', import.meta.url);
  const files = (await readdir(dir).catch(() => [])).filter((f) => /^batch-.*\.json$/.test(f)).sort();
  let n = 0;
  for (const f of files) {
    let list; try { list = JSON.parse(await readFile(new URL(f, dir), 'utf8')); } catch (e) { log(`thmanyah file ${f}: ${e.message}`); continue; }
    for (const b of Array.isArray(list) ? list : []) {
      if (n >= limit) break;
      if (!b?.title || !b?.id || !b?.pre) continue;
      const id = 'thm-' + b.id;   // the slide's number in the post: a second run never adds a book twice
      if (known.has(id)) continue;
      known.add(id); n++;
      yield {
        source_id: id, url: b.source_url || null, title: b.title, author: b.author || null, publisher: b.publisher || null,
        isbn13: null, lang: 'ar', store_cats: [],
        cover_src: b.cover_file ? `file:data/thmanyah/covers/${b.cover_file}` : null,
        raw: { trusted: true, desc_src: 'manual', year: b.year || null, pages: b.pages || null, ext_publisher: b.publisher || null, ext_pages: b.pages || null,
          store_title: b.full_title || b.title, pub_desc: b.desc || null, desc_tidy: true, pre: b.pre }
      };
    }
  }
  log(`thmanyah files: ${n} new books`);
}
