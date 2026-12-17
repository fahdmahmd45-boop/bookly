// Books picked by hand, one folder per list: data/<folder>/batch-*.json, covers in data/<folder>/covers.
//  - data/thmanyah: new Saudi books from Thmanyah's list (instagram.com/p/Dg9qF0MDXjY, Dec 2026); a book's id is its
//    slide's number in the post.
//  - data/picks: single books Mohamed asks for (seen at a fair, in a store's story…).
// Only books whose title and author were confirmed on an open page (the publisher, a store, the author's page) are in
// a file. Each book carries its own classification (pre), checked by hand, so it never needs the paid model, and a
// short description written for Booksle in our own words (desc) — blurbs found on the web are not copied.
import { readdir, readFile } from 'node:fs/promises';
import { log } from '../lib.mjs';

async function* handFileBooks(folder, prefix, { known = new Set(), limit = 2000 } = {}) {
  const dir = new URL(`../../../data/${folder}/`, import.meta.url);
  const files = (await readdir(dir).catch(() => [])).filter((f) => /^batch-.*\.json$/.test(f)).sort();
  let n = 0;
  for (const f of files) {
    let list; try { list = JSON.parse(await readFile(new URL(f, dir), 'utf8')); } catch (e) { log(`${folder} file ${f}: ${e.message}`); continue; }
    for (const b of Array.isArray(list) ? list : []) {
      if (n >= limit) break;
      if (!b?.title || !b?.id || !b?.pre) continue;
      const id = prefix + b.id;   // a book's id in its file: a second run never adds it twice
      if (known.has(id)) continue;
      known.add(id); n++;
      yield {
        source_id: id, url: b.source_url || null, title: b.title, author: b.author || null, publisher: b.publisher || null,
        isbn13: b.isbn13 || null, lang: 'ar', store_cats: [],
        cover_src: b.cover_file ? `file:data/${folder}/covers/${b.cover_file}` : (b.cover_url || null),   // a file we straightened, or the publisher's own image
        raw: { trusted: true, desc_src: 'manual', year: b.year || null, pages: b.pages || null, ext_publisher: b.publisher || null, ext_pages: b.pages || null,
          store_title: b.full_title || b.title, pub_desc: b.desc || null, desc_tidy: true, pre: b.pre }
      };
    }
  }
  log(`${folder} files: ${n} new books`);
}

export const thmanyahFileBooks = (opt) => handFileBooks('thmanyah', 'thm-', opt);
export const pickFileBooks = (opt) => handFileBooks('picks', 'pick-', opt);
