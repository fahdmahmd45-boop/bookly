// Finds a cover for every edition that has none (or whose cover the review took off), from sources that
// identify the book exactly, in this order:
//   1. a cover another store gave us for the same book (import_items linked to the same work, same language)
//   2. Open Library by ISBN
//   3. Google Books by ISBN
//   4. Open Library search by exact title + matching author (only when both match)
// A found cover is stored in our bucket and left unreviewed (cover_check null) so the vision review checks it next.
import { db, get, uploadCover, log, norm, sleep } from './lib.mjs';

let sharp = null;
try { sharp = (await import('sharp')).default; } catch {}

async function usable(url) {
  try {
    const r = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(20000), headers: { 'User-Agent': 'BooklyBot/1.0 (+https://readbookly.vercel.app)' } });
    if (!r.ok) return null;
    const bytes = Buffer.from(await r.arrayBuffer());
    if (bytes.length < 4000) return null;                      // placeholders and 1px gifs
    if (sharp) { const m = await sharp(bytes).metadata().catch(() => null); if (!m || m.width < 150 || m.height < 200 || m.height < m.width) return null; }
    return { bytes, type: (r.headers.get('content-type') || 'image/jpeg').split(';')[0] };
  } catch { return null; }
}

const words = (s) => new Set(norm(s).split(' ').filter((w) => w.length > 2));

export async function findCovers({ limit = 1000 } = {}) {
  const eds = await db(`editions?select=id,work_id,lang,title,isbn13,cover_rejected&cover_url=is.null&order=id&limit=${limit}`);
  const works = await db(`works?select=id,author_key&id=in.(${[...new Set(eds.map((e) => e.work_id))].map((x) => `"${x}"`).join(',') || '""'})`);
  const authorKey = new Map(works.map((w) => [w.id, w.author_key]));
  const authors = new Map((await db('authors?select=key,name_ar,name_en')).map((a) => [a.key, a]));
  log(`editions without a cover: ${eds.length}`);
  const got = { store: 0, ol_isbn: 0, gb_isbn: 0, ol_title: 0, none: 0 };
  for (const e of eds) {
    let found = null, how = null;
    const tried = new Set([e.cover_rejected].filter(Boolean));
    // 1. another store's cover for this same book
    const items = await db(`import_items?select=cover_url,lang&work_id=eq.${encodeURIComponent(e.work_id)}&cover_url=not.is.null`);
    for (const it of items.filter((x) => !x.lang || x.lang === e.lang)) { if (tried.has(it.cover_url)) continue; tried.add(it.cover_url); found = await usable(it.cover_url); if (found) { how = 'store'; found.url = it.cover_url; break; } }
    // 2. Open Library by ISBN
    if (!found && e.isbn13) { const u = `https://covers.openlibrary.org/b/isbn/${e.isbn13}-L.jpg?default=false`; found = await usable(u); if (found) how = 'ol_isbn'; await sleep(400); }
    // 3. Google Books by ISBN
    if (!found && e.isbn13) {
      const key = process.env.GOOGLE_BOOKS_API_KEY ? `&key=${process.env.GOOGLE_BOOKS_API_KEY}` : '';
      try {
        const j = await get(`https://www.googleapis.com/books/v1/volumes?q=isbn:${e.isbn13}${key}`, { type: 'json', delay: 1200, tries: 1 });
        const links = j?.items?.[0]?.volumeInfo?.imageLinks;
        const src = links && (links.extraLarge || links.large || links.medium || links.thumbnail);
        if (src) { found = await usable(src.replace('http://', 'https://').replace('&edge=curl', '').replace(/zoom=\d/, 'zoom=1')); if (found) how = 'gb_isbn'; }
      } catch {}
    }
    // 4. Open Library search: exact title and an author word in common
    if (!found) {
      const a = authors.get(authorKey.get(e.work_id)) || {};
      const aw = new Set([...words(a.name_ar), ...words(a.name_en)]);
      try {
        const j = await get(`https://openlibrary.org/search.json?title=${encodeURIComponent(e.title)}&limit=5&fields=title,author_name,cover_i,language`, { type: 'json', delay: 1200, tries: 1 });
        const hit = (j?.docs || []).find((d) => d.cover_i && norm(d.title) === norm(e.title) && (d.author_name || []).some((n) => [...words(n)].some((w) => aw.has(w))));
        if (hit) { found = await usable(`https://covers.openlibrary.org/b/id/${hit.cover_i}-L.jpg?default=false`); if (found) how = 'ol_title'; }
      } catch {}
    }
    if (!found) { got.none++; continue; }
    got[how]++;
    const url = found.url && found.url.includes('/storage/v1/object/public/') ? found.url : await uploadCover(`found/${e.id}.jpg`, found.bytes, found.type);
    await db(`editions?id=eq.${e.id}`, { method: 'PATCH', prefer: 'return=minimal', body: { cover_url: url, thumb_url: null, cover_check: null, cover_note: `found: ${how}` } });
    log(`${how}: ${e.title}`);
  }
  log('covers found:', JSON.stringify(got));
}

if (import.meta.url === `file://${process.argv[1]}`) await findCovers({ limit: +(process.argv[2] || 1000) });
