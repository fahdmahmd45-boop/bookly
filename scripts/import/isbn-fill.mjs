#!/usr/bin/env node
// Finds ISBNs for the books of a store file that came without one. It ADDS NOTHING to the catalogue: it reads the
// file, looks each book up, and writes what it found to a results file (run by .github/workflows/isbn-fill.yml).
//   node scripts/import/isbn-fill.mjs --file data/amaabaad/amaabaad-all.json [--offset 0] [--limit 100] [--out isbn-found.json]
// For each book with no ISBN, in this order:
//   1. our own catalogue: the same title by the same author (request_find_work) → that edition's ISBN
//   2. ISBNdb, then Google Books, by title + author
// A hit counts only when the title matches AND the author matches (a result with no author is not a match), so a
// different book's number is never attached. An ISBN belongs to one publisher's edition: the publisher of the record
// that was found is kept beside it, with same_publisher saying whether it is the store's publisher.
import { readFile, writeFile } from 'node:fs/promises';
import { db, get, log, norm, isbn13 } from './lib.mjs';

const args = Object.fromEntries(process.argv.slice(2).map((a, i, all) => (a.startsWith('--') ? [a.slice(2), all[i + 1] && !all[i + 1].startsWith('--') ? all[i + 1] : true] : null)).filter(Boolean));
const FILE = args.file || 'data/amaabaad/amaabaad-all.json', OFFSET = Number(args.offset || 0), LIMIT = Number(args.limit || 100), OUT = args.out || 'isbn-found.json';

const plain = (t) => String(t || '').replace(/[([][^()[\]]*[)\]]/g, ' ').replace(/\s+/g, ' ').trim();
const sameTitle = (a, b) => { const n = norm(plain(a)), m = norm(plain(b)); return !!n && !!m && (n === m || n.startsWith(m + ' ') || m.startsWith(n + ' ')); };
// every word of the shorter name is in the longer one, and a one-word name only matches a one-word name
function sameAuthor(a, names) {
  const A = norm(a).split(' ').filter((w) => w.length > 1);
  if (!A.length) return false;
  return (names || []).some((n) => { const B = norm(n).split(' ').filter((w) => w.length > 1); if (!B.length) return false; const [s, l] = A.length <= B.length ? [A, B] : [B, A]; return s.length >= (l.length > 1 ? 2 : 1) && s.every((w) => l.includes(w)); });
}
// «منشورات الجمل للنشر والتوزيع» and «الجمل» are the same house
const pub = (p) => norm(p).split(' ').filter((w) => !['دار', 'منشورات', 'للنشر', 'والنشر', 'النشر', 'والتوزيع', 'التوزيع', 'للطباعة', 'والطباعة', 'مكتبه', 'مكتبة', 'مؤسسه', 'مؤسسة', 'شركه', 'شركة', 'و', 'publishing', 'publishers', 'press', 'house', 'dar', 'al'].includes(w)).join(' ');
const samePub = (a, b) => { const x = pub(a), y = pub(b); return !!x && !!y && (x === y || x.includes(y) || y.includes(x)); };

const off = { isbndb: !process.env.ISBNDB_API_KEY, google: false }; let googleFails = 0, isbndbFails = 0;
async function lookup(b) {
  // 1. our catalogue
  try {
    const hit = await db('rpc/request_find_work', { method: 'POST', body: { p_isbn: null, p_titles: [b.title, plain(b.title)], p_authors: [b.author] } });
    if (hit && hit.how === 'title+author') {
      const eds = await db(`editions?select=isbn13,publisher,title&work_id=eq.${encodeURIComponent(hit.work)}&lang=eq.ar&isbn13=not.is.null`);
      const e = eds.find((x) => samePub(x.publisher, b.publisher)) || eds[0];
      if (e) return { isbn13: e.isbn13, via: 'catalogue', found_title: e.title, found_publisher: e.publisher || null, work: hit.work };
      return { in_catalogue: hit.work };   // the book is ours already, with no ISBN there either: keep looking, remember the work
    }
  } catch (e) { log('catalogue', String(e.message).slice(0, 120)); }
  return null;
}
async function outside(b) {
  const q = plain(b.title);
  if (!off.isbndb) {
    try {
      const j = await get(`https://api2.isbndb.com/books/${encodeURIComponent(q + ' ' + b.author)}?page=1&pageSize=10`, { type: 'json', delay: 1100, tries: 1, timeout: 12000, headers: { Authorization: process.env.ISBNDB_API_KEY } });
      for (const x of j?.books || []) if (sameTitle(x.title, b.title) && sameAuthor(b.author, x.authors || [])) { const is = isbn13(x.isbn13 || x.isbn); if (is) return { isbn13: is, via: 'isbndb', found_title: x.title, found_publisher: x.publisher || null }; }
    } catch (e) { if (!/HTTP 404/.test(e.message) && ++isbndbFails >= 8) { off.isbndb = true; log('isbndb: too many errors, stopping it for this run', e.message); } }
  }
  if (!off.google) {
    try {
      const key = process.env.GOOGLE_BOOKS_API_KEY ? `&key=${process.env.GOOGLE_BOOKS_API_KEY}` : '';
      const j = await get(`https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(`intitle:${q}+inauthor:${b.author}`)}&maxResults=10${key}`, { type: 'json', delay: 1100, tries: 1, timeout: 8000 });
      for (const it of j?.items || []) {
        const v = it.volumeInfo || {};
        if (!sameTitle(v.title, b.title) || !sameAuthor(b.author, v.authors || [])) continue;
        const id = (v.industryIdentifiers || []).find((x) => x.type === 'ISBN_13') || (v.industryIdentifiers || []).find((x) => x.type === 'ISBN_10');
        const is = id && isbn13(id.identifier);
        if (is) return { isbn13: is, via: 'google', found_title: v.title, found_publisher: v.publisher || null };
      }
    } catch (e) { if (++googleFails >= 5) { off.google = true; log('google: throttled, stopping it for this run', e.message); } }
  }
  return null;
}

const all = JSON.parse(await readFile(FILE, 'utf8')).books.filter((b) => b && b.title && b.author && !isbn13(b.isbn13));
const part = all.slice(OFFSET, OFFSET + LIMIT);
log(`isbn-fill: ${all.length} books without an ISBN in ${FILE}; looking up ${part.length} from ${OFFSET}`);
const out = [], tally = { catalogue: 0, isbndb: 0, google: 0, none: 0, same_publisher: 0, already_ours: 0 };
for (const b of part) {
  let r = await lookup(b); const ours = r?.in_catalogue || r?.work || null;
  if (!r?.isbn13) r = await outside(b);
  if (ours) tally.already_ours++;
  if (r?.isbn13) { r.same_publisher = samePub(r.found_publisher, b.publisher); tally[r.via]++; if (r.same_publisher) tally.same_publisher++; } else tally.none++;
  out.push({ url: b.url, title: b.title, author: b.author, publisher: b.publisher || null, in_catalogue: ours, isbn13: r?.isbn13 || null, via: r?.via || null, found_title: r?.found_title || null, found_publisher: r?.found_publisher || null, same_publisher: r?.isbn13 ? r.same_publisher : null });
  if (out.length % 25 === 0) log(`  ${out.length}/${part.length}`, JSON.stringify(tally));
}
await writeFile(OUT, JSON.stringify({ file: FILE, offset: OFFSET, looked_up: part.length, tally, sources_stopped: off, books: out }, null, 1));
log('isbn-fill done:', JSON.stringify(tally), 'stopped:', JSON.stringify(off));
