#!/usr/bin/env node
// Finds ISBNs for the books of a store file that came without one. It ADDS NOTHING to the catalogue: it reads the
// file, looks each book up, and writes what it found to a results file (run by .github/workflows/isbn-fill.yml).
//   node scripts/import/isbn-fill.mjs --file data/amaabaad/amaabaad-all.json [--offset 0] [--limit 100] [--out isbn-found.json]
// For each book with no ISBN, in this order:
//   1. our own catalogue: the same title by the same author (request_find_work) → that edition's ISBN
//   2. Open Library, then Google Books, by title
// A hit counts only when the title matches AND the author or the publisher matches, so a different book's number
// is never attached. An ISBN belongs to one publisher's edition: the publisher of the record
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
// Google often writes an Arabic publisher in Latin letters: the usual spellings of the houses this file has most
const LATIN = { 'الجمل': ['kamel', 'jamal', 'gamal', 'camel'], 'التكوين': ['takween', 'takwin', 'takouin'], 'التنوير': ['tanweer', 'tanwir', 'tanouir'], 'المدى': ['mada'], 'الرافدين': ['rafidain', 'rafidayn', 'rafedain'],
  'مسكيلياني': ['meskiliani', 'masciliana', 'mesciliana', 'miskiliani'], 'الاداب': ['adab'], 'الشروق': ['shorouk', 'shuruq', 'shorouq', 'shurouk'], 'الكرمه': ['karma'], 'الساقي': ['saqi'], 'رشم': ['rashm'],
  'ممدوح عدوان': ['mamdouh adwan', 'mamdouh'], 'الاهليه': ['ahlia', 'ahliyya', 'ahliah'], 'العربي': ['arabi'], 'طرس': ['ters', 'tars'], 'المركز الثقافي': ['markaz al thaqafi', 'markaz al-thaqafi', 'centre culturel', 'cultural center'],
  'سطور': ['sutour', 'sotour', 'sutur'], 'دريم بوك': ['dream book'], 'المؤسسه العربيه للدراسات': ['arab institute for research', 'al-muassasah al-arabiyah'], 'افاق': ['afaq', 'afak'], 'معنى': ['mana'], 'الرواق': ['rewaq', 'riwaq'],
  'المصريه اللبنانيه': ['masriah al lubnaniah', 'misriyah al-lubnaniyah', 'masria al lubnania'], 'نوفل': ['naufal', 'nawfal', 'hachette antoine'], 'كلمات': ['kalimat'], 'اثر': ['athar'], 'جداول': ['jadawel', 'jadawil'], 'الفارابي': ['farabi'], 'صفصافه': ['safsafa'], 'خان': ['khan'] };
const latinPub = (ar, la) => { const x = pub(ar), y = String(la || '').toLowerCase().replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' '); const xs = x.split(' ');
  // a one-word name («العربي») must be the house's whole name, or it would also match «المركز الثقافي العربي»
  return Object.entries(LATIN).some(([k, v]) => (pub(k).includes(' ') ? x.includes(pub(k)) : xs.includes(pub(k)) && xs.length <= 2) && v.some((w) => (' ' + y + ' ').includes(' ' + w + ' ') || y.replace(/ /g, '').includes(w.replace(/ /g, '')) && w.length > 5)); };
const samePub = (a, b) => { const x = pub(a), y = pub(b); return !!x && !!y && (x === y || x.includes(y) || y.includes(x)) || latinPub(a, b) || latinPub(b, a); };

const off = { openlibrary: false, google: false }, fails = { openlibrary: 0, google: 0 };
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
// Open Library: free, no key. A search hit is a work with its best-matching edition; when that edition is another
// publisher's, the work's other editions are read to find the store's own publisher.
const OL = { type: 'json', delay: 900, tries: 2, timeout: 15000 };
async function openLibrary(b) {
  const j = await get(`https://openlibrary.org/search.json?title=${encodeURIComponent(plain(b.title))}&lang=ar&limit=6&fields=key,title,author_name,editions,editions.title,editions.isbn,editions.publisher`, OL);
  let other = null;
  for (const d of j?.docs || []) {
    const eds = d.editions?.docs || [];
    const titleOk = sameTitle(d.title, b.title) || eds.some((e) => sameTitle(e.title, b.title));
    if (!titleOk) continue;
    const authorOk = sameAuthor(b.author, d.author_name || []);
    const mine = eds.find((e) => (e.publisher || []).some((p) => samePub(p, b.publisher)) && (e.isbn || []).map(isbn13).find(Boolean));
    if (mine) return { isbn13: mine.isbn.map(isbn13).find(Boolean), via: 'openlibrary', found_title: mine.title || d.title, found_publisher: (mine.publisher || [])[0] || null };
    if (!authorOk) continue;
    // right book, another publisher's edition on top: look through the work's editions for ours
    try {
      const w = await get(`https://openlibrary.org${d.key}/editions.json?limit=60`, OL);
      const e = (w?.entries || []).find((x) => (x.publishers || []).some((p) => samePub(p, b.publisher)) && isbn13((x.isbn_13 || [])[0] || (x.isbn_10 || [])[0]));
      if (e) return { isbn13: isbn13((e.isbn_13 || [])[0] || (e.isbn_10 || [])[0]), via: 'openlibrary', found_title: e.title || d.title, found_publisher: (e.publishers || [])[0] || null };
    } catch {}
    const any = eds.find((e) => (e.isbn || []).map(isbn13).find(Boolean));
    if (any && !other) other = { isbn13: any.isbn.map(isbn13).find(Boolean), via: 'openlibrary', found_title: any.title || d.title, found_publisher: (any.publisher || [])[0] || null };
  }
  return other;
}
// Google Books: one search by title; a result counts when the title matches and the author OR the publisher does
// (an Arabic book's author is often written in Latin letters there). The store's own publisher wins.
async function google(b) {
  const key = process.env.GOOGLE_BOOKS_API_KEY ? `&key=${process.env.GOOGLE_BOOKS_API_KEY}` : '';
  const j = await get(`https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(`intitle:${plain(b.title)}`)}&langRestrict=ar&maxResults=20${key}`, { type: 'json', delay: 1000, tries: 1, timeout: 9000 });
  let other = null;
  for (const it of j?.items || []) {
    const v = it.volumeInfo || {};
    if (!sameTitle(v.title, b.title)) continue;
    const id = (v.industryIdentifiers || []).find((x) => x.type === 'ISBN_13') || (v.industryIdentifiers || []).find((x) => x.type === 'ISBN_10');
    const is = id && isbn13(id.identifier);
    if (!is) continue;
    const r = { isbn13: is, via: 'google', found_title: v.title, found_publisher: v.publisher || null };
    if (samePub(v.publisher, b.publisher)) return r;
    if (!other && sameAuthor(b.author, v.authors || [])) other = r;
  }
  return other;
}
// the store's own publisher is what we want: stop at the first source that has it, else keep the best other edition
async function outside(b) {
  let other = null;
  // (Open Library found none of 60 Arabic titles in a trial run, so it is not asked; the function is kept for English files)
  for (const [name, fn] of [['google', google]]) {
    if (off[name]) continue;
    try { const r = await fn(b); if (r && samePub(r.found_publisher, b.publisher)) return r; if (r && !other) other = r; fails[name] = 0; }
    catch (e) { if (!/HTTP 404/.test(e.message) && ++fails[name] >= (name === 'google' ? 4 : 12)) { off[name] = true; log(`${name}: stopped for this run:`, String(e.message).slice(0, 100)); } }
  }
  return other;
}

const all = JSON.parse(await readFile(FILE, 'utf8')).books.filter((b) => b && b.title && b.author && !isbn13(b.isbn13));
const part = all.slice(OFFSET, OFFSET + LIMIT);
log(`isbn-fill: ${all.length} books without an ISBN in ${FILE}; looking up ${part.length} from ${OFFSET}`);
const out = [], tally = { catalogue: 0, openlibrary: 0, google: 0, none: 0, same_publisher: 0, already_ours: 0 };
let done = 0;
for (const b of part) {
  if (off.google) break;   // the rest waits for the next run (see next_offset in the result)
  done++;
  let r = await lookup(b); const ours = r?.in_catalogue || r?.work || null;
  if (!r?.isbn13) r = await outside(b);
  if (ours) tally.already_ours++;
  if (r?.isbn13) { r.same_publisher = samePub(r.found_publisher, b.publisher); tally[r.via]++; if (r.same_publisher) tally.same_publisher++; } else tally.none++;
  out.push({ url: b.url, title: b.title, author: b.author, publisher: b.publisher || null, in_catalogue: ours, isbn13: r?.isbn13 || null, via: r?.via || null, found_title: r?.found_title || null, found_publisher: r?.found_publisher || null, same_publisher: r?.isbn13 ? r.same_publisher : null });
  if (out.length % 100 === 0) log(`  ${out.length}/${part.length}`, JSON.stringify(tally));
}
if (off.google && out.length && !out[out.length - 1].isbn13) { out.pop(); done--; tally.none--; }   // the book Google stopped on is looked up again next time
await writeFile(OUT, JSON.stringify({ file: FILE, offset: OFFSET, looked_up: done, next_offset: OFFSET + done < all.length ? OFFSET + done : null, tally, sources_stopped: off, books: out }, null, 1));
log('isbn-fill done:', JSON.stringify(tally), 'stopped:', JSON.stringify(off));
