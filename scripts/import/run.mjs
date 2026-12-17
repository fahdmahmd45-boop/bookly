#!/usr/bin/env node
// Bookly importer.  Usage:
//   node scripts/import/run.mjs crawl   --source raff|dbj [--limit 200]
//   node scripts/import/run.mjs enrich  [--limit 200]      (ISBN match + cover upload)
//   node scripts/import/run.mjs promote [--limit 200]      (Claude classification → works/editions)
//   node scripts/import/run.mjs all     --source raff [--limit 200]
import { useOpenAI, openaiJSON } from './ai.mjs';
import { db, dbAll, get, uploadCover, coverProblem, pdfToImage, log, sleep, norm, isbn13, slug, hash, need } from './lib.mjs';
import { sallaProducts } from './adapters/salla.mjs';
import { olBooks } from './adapters/openlibrary.mjs';
import { jarirBooks } from './adapters/jarir.mjs';
import { gbBooks } from './adapters/gbooks.mjs';
import { jarirFileBooks } from './adapters/jarirfile.mjs';
import { goodreadsFileBooks } from './adapters/goodreadsfile.mjs';
import { diwanFileBooks } from './adapters/diwanfile.mjs';
import { aseerFileBooks } from './adapters/aseerfile.mjs';
import { rawnqFileBooks } from './adapters/rawnqfile.mjs';
import { adabFileBooks } from './adapters/adabfile.mjs';
import { amaabFileBooks } from './adapters/amaabfile.mjs';
import { thmanyahFileBooks, pickFileBooks } from './adapters/thmanyahfile.mjs';
import { readFile } from 'node:fs/promises';
import { sallaApiProducts } from './adapters/salla-api.mjs';
/* Arabic text from the model must be Arabic: no Cyrillic/Hebrew/CJK letters, no Latin glued to Arabic letters
   (it once wrote «рей برادبري»). Text that fails is dropped, not guessed. */
const arOK = (t) => { t = String(t || '').trim(); if (!t) return ''; if (/[\u0400-\u04FF\u0590-\u05FF\u3040-\u30FF\u4E00-\u9FFF\uAC00-\uD7AF]/.test(t)) return ''; if (/[A-Za-z][\u0600-\u06FF]|[\u0600-\u06FF][A-Za-z]/.test(t)) return ''; return t; };
/* a name written in Arabic letters is all Arabic (no «براين tracy») */
const arName = (t) => { t = arOK(t); return t && /[\u0600-\u06FF]/.test(t) && /[A-Za-z]/.test(t) ? '' : t; };
/* a description shown on the site is Arabic text: an English blurb that passes arOK is still not one */
const arDesc = (t) => { t = arOK(t); return t && /[\u0600-\u06FF]/.test(t) ? t : ''; };

const SOURCES = {
  raff: { kind: 'sallaapi', base: 'https://raffbook.com', name: 'متجر رف', first: ['1868869435'] },   // Dar Sader's section first
  dbj: { kind: 'salla', base: 'https://dbjstore.com', name: 'دبج' },
  ol: { kind: 'openlibrary', name: 'Open Library' },
  jarir: { kind: 'jarirfile', name: 'جرير (من ملفات data/jarir)' },
  gr: { kind: 'goodreadsfile', name: 'Goodreads (من ملفات data/goodreads)' },
  diwan: { kind: 'diwanfile', name: 'ديوان للنشر (من ملف data/diwan)' },
  aseer: { kind: 'aseerfile', name: 'عصير الكتب (من ملفات data/aseer)' },
  rawnq: { kind: 'rawnqfile', name: 'رونق الحياة (من ملفات data/rawnq)' },
  adab: { kind: 'adabfile', name: 'دار الأدب العربي (من ملف data/adab)' },
  amaab: { kind: 'amaabfile', name: 'عماباد (من ملف data/amaab)' },
  thm: { kind: 'thmanyahfile', name: 'إصدارات سعودية من قائمة ثمانية (من ملف data/thmanyah)' },
  pick: { kind: 'pickfile', name: 'كتب مختارة بطلب (من ملفات data/picks)' },
  gb: { kind: 'gbooks', name: 'Google Books' }
};
const args = Object.fromEntries(process.argv.slice(3).map((a, i, all) => a.startsWith('--') ? [a.slice(2), all[i + 1] && !all[i + 1].startsWith('--') ? all[i + 1] : true] : null).filter(Boolean));
const LIMIT = Number(args.limit || 200);

// ---------------- crawl ----------------
// a book file can learn ISBNs after its books were crawled (looked up later in library and publisher catalogues):
// books from it that are still waiting to be imported take the file's ISBN, so promote matches them by ISBN too
async function refreshIsbns(key) {
  const files = { goodreadsfile: goodreadsFileBooks, diwanfile: diwanFileBooks, aseerfile: aseerFileBooks, rawnqfile: rawnqFileBooks, adabfile: adabFileBooks, amaabfile: amaabFileBooks, thmanyahfile: thmanyahFileBooks, pickfile: pickFileBooks, jarirfile: jarirFileBooks };
  const feed = files[SOURCES[key]?.kind];
  if (!feed) return;
  const waiting = await dbAll(`import_items?select=id,source_id,raw&source=eq.${key}&status=in.(enriched,promoting)&isbn13=is.null&order=id`);
  if (!waiting.length) return;
  const isbnOf = new Map();
  for await (const p of feed({ known: new Set(), limit: Infinity })) if (p.isbn13) isbnOf.set(p.source_id, p.isbn13);
  let n = 0;
  for (const it of waiting) {
    const is = isbnOf.get(it.source_id);
    if (!is) continue;
    await db(`import_items?id=eq.${it.id}&isbn13=is.null`, { method: 'PATCH', prefer: 'return=minimal', body: { isbn13: is, raw: { ...it.raw, isbn_via: 'file' } } });
    n++;
  }
  log(`isbn refresh ${key}: ${n} waiting books took the ISBN from their file`);
}

async function crawl(key) {
  const src = SOURCES[key];
  if (!src) throw new Error(`unknown source ${key}`);
  const have = await dbAll(`import_items?select=url,source_id&source=eq.${key}&order=id`);
  const known = new Set(have.map((r) => (src.kind === 'salla' ? r.url : r.source_id)));
  let n = 0;
  const opt = { known, limit: LIMIT };
  const feeds = {
    sallaapi: () => sallaApiProducts(src.base, { ...opt, first: src.first || [] }), salla: () => sallaProducts(src.base, opt),
    jarirfile: () => jarirFileBooks(opt), goodreadsfile: () => goodreadsFileBooks(opt), diwanfile: () => diwanFileBooks(opt),
    aseerfile: () => aseerFileBooks(opt), rawnqfile: () => rawnqFileBooks(opt), adabfile: () => adabFileBooks(opt), amaabfile: () => amaabFileBooks(opt), thmanyahfile: () => thmanyahFileBooks(opt), pickfile: () => pickFileBooks(opt), jarir: () => jarirBooks(opt), gbooks: () => gbBooks(opt)
  };
  const feed = (feeds[src.kind] || (() => olBooks(opt)))();
  for await (const p of feed) {
    await db('import_items?on_conflict=source,source_id', {
      method: 'POST', prefer: 'resolution=ignore-duplicates,return=minimal',   // an item we already have keeps its status
      body: [{ source: key, ...p, status: 'new', updated_at: new Date().toISOString() }]
    });
    n++;
    if (n % 20 === 0) log(`crawled ${n}`);
  }
  log(`crawl ${key}: ${n} new products`);
}

// ---------------- enrich: ISBN + cover ----------------
let googleFails = 0;
async function findIsbn(title, author) {
  const want = norm(title);
  const ok = (t) => { const n = norm(t); return n && (n === want || n.startsWith(want + ' ') || want.startsWith(n + ' ')); };
  const authOk = (a) => !author || !a || norm(a).split(' ').some((w) => w.length > 2 && norm(author).includes(w));
  if (process.env.ISBNDB_API_KEY) {
    try {
      const j = await get(`https://api2.isbndb.com/books/${encodeURIComponent(title + (author ? ' ' + author : ''))}?page=1&pageSize=10`, { type: 'json', delay: 1100, headers: { Authorization: process.env.ISBNDB_API_KEY } });
      for (const b of j?.books || []) if (ok(b.title) && authOk((b.authors || []).join(' '))) { const is = isbn13(b.isbn13 || b.isbn); if (is) return { isbn: is, via: 'isbndb', publisher: b.publisher, pages: b.pages }; }
    } catch (e) { log('isbndb', e.message); }
  }
  if (googleFails >= 5) return null; // Google is throttling this runner: skip, retry next run
  try {
    const q = `intitle:${title}` + (author ? `+inauthor:${author}` : '');
    const key = process.env.GOOGLE_BOOKS_API_KEY ? `&key=${process.env.GOOGLE_BOOKS_API_KEY}` : '';
    const j = await get(`https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(q)}&maxResults=10${key}`, { type: 'json', delay: 1100, tries: 1, timeout: 8000 });
    for (const it of j?.items || []) {
      const v = it.volumeInfo || {};
      if (!ok(v.title) || !authOk((v.authors || []).join(' '))) continue;
      const id = (v.industryIdentifiers || []).find((x) => x.type === 'ISBN_13') || (v.industryIdentifiers || []).find((x) => x.type === 'ISBN_10');
      const is = id && isbn13(id.identifier);
      if (is) return { isbn: is, via: 'google', publisher: v.publisher, pages: v.pageCount };
    }
  } catch (e) { googleFails++; log('google', e.message); }
  return null;
}

async function enrich(only) {
  // PostgREST caps one response at 1000 rows, so page through and then apply our own limit. `only`: just these
  // sources' books (a files run), so a short new file is not stuck behind a long queue from another source
  const from = only && only.length ? `&source=in.(${only.map(encodeURIComponent).join(',')})` : '';
  const items = (await dbAll(`import_items?select=*&status=eq.new${from}&order=id`)).slice(0, LIMIT);
  log(`enrich: ${items.length} items`);
  for (const it of items) {
    const patch = { status: 'enriched', updated_at: new Date().toISOString() };
    try {
      if (!it.isbn13 && it.title) {
        const f = await findIsbn(it.title, it.author);
        if (f) { patch.isbn13 = f.isbn; patch.raw = { ...it.raw, isbn_via: f.via, ext_publisher: f.publisher, ext_pages: f.pages }; }
      }
      if (it.cover_src && !it.cover_url) {
        // a sharper cover first when the source offers one (raw.cover_first), then the source's own; the first that passes wins
        for (const src of [it.raw?.cover_first, it.cover_src].filter(Boolean)) {
          // file:<path in the repo> — covers a publisher sent with its file (data/aseer/covers)
          const img = src.startsWith('file:')
            ? await readFile(new URL('../../' + src.slice(5), import.meta.url)).then((bytes) => ({ bytes, type: /\.png$/i.test(src) ? 'image/png' : /\.webp$/i.test(src) ? 'image/webp' : 'image/jpeg' })).catch(() => null)
            : await get(src, { type: 'bytes', delay: 400, timeout: 120000, tries: src === it.cover_src ? undefined : 1 }).catch(() => null);
          const page = img && await pdfToImage(img.bytes);
          if (page) { img.bytes = page; img.type = 'image/jpeg'; }
          const why = img && img.bytes.length > 2000 ? await coverProblem(img.bytes).then((w) => w && `${w} (${img.type.split(';')[0]}, ${Math.round(img.bytes.length / 1024)} KB)`) : 'too small';
          if (why) { log(`cover skipped for ${it.title}: ${why}`); continue; }   // the book still comes in, with the generated cover
          const ext = /png/.test(img.type) ? 'png' : /webp/.test(img.type) ? 'webp' : 'jpg';
          patch.cover_url = await uploadCover(`${it.source}/${it.source_id}.${ext}`, img.bytes, img.type.split(';')[0]);
          break;
        }
      }
    } catch (e) { patch.status = 'error'; patch.note = String(e.message).slice(0, 300); }
    await db(`import_items?id=eq.${it.id}`, { method: 'PATCH', body: patch, prefer: 'return=minimal' });
  }
}

// ---------------- promote: Claude classification → catalogue ----------------
async function claude(prompt) {
  if (useOpenAI()) { const o = await openaiJSON([{ text: prompt + '\n\nأرجع {"books":[...]} بنفس الحقول، عنصر لكل منتج.' }], { fn: 'classify' }); return Array.isArray(o.books) ? o.books : []; }
  // The answer comes back through a tool call, so it is always valid JSON. Asking for a JSON array in plain text
  // broke on Arabic text with stray quotes, and every batch of a run could fail on that.
  const key = need('ANTHROPIC_API_KEY', process.env.ANTHROPIC_API_KEY);
  const tool = {
    name: 'save_books',
    description: 'Save the classification of every product in the list, one entry per product, in the given order.',
    input_schema: { type: 'object', properties: { books: { type: 'array', items: { type: 'object', additionalProperties: true, properties: { i: { type: 'integer' } }, required: ['i'] } } }, required: ['books'] }
  };
  for (let i = 0; i < 4; i++) {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: process.env.ANTHROPIC_MODEL || 'claude-haiku-5-5', max_tokens: 8000, tools: [tool], tool_choice: { type: 'tool', name: 'save_books' }, messages: [{ role: 'user', content: prompt }] })
    });
    if (r.status === 429 || r.status >= 500) { await sleep(8000 * (i + 1)); continue; }
    if (!r.ok) throw new Error(`anthropic ${r.status}: ${(await r.text()).slice(0, 300)}`);
    const j = await r.json();
    const use = (j.content || []).find((c) => c.type === 'tool_use');
    if (use && Array.isArray(use.input?.books)) return use.input.books;
    if (j.stop_reason === 'max_tokens') throw new Error('anthropic: answer cut off (max_tokens)');
  }
  throw new Error('anthropic: retries exhausted');
}

// ---------------- dedupe: one work per book, whatever language or spelling it came in ----------------
async function askGroups(prompt) {
  const key = need('ANTHROPIC_API_KEY', process.env.ANTHROPIC_API_KEY);
  const tool = { name: 'save_groups', description: 'Groups of work ids that are the same book.', input_schema: { type: 'object', properties: { groups: { type: 'array', items: { type: 'array', items: { type: 'string' } } } }, required: ['groups'] } };
  for (let i = 0; i < 4; i++) {
    const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: process.env.ANTHROPIC_MODEL || 'claude-haiku-5-5', max_tokens: 4000, tools: [tool], tool_choice: { type: 'tool', name: 'save_groups' }, messages: [{ role: 'user', content: prompt }] }) });
    if (r.status === 429 || r.status >= 500) { await sleep(8000 * (i + 1)); continue; }
    if (!r.ok) throw new Error(`anthropic ${r.status}`);
    const j = await r.json();
    const use = (j.content || []).find((c) => c.type === 'tool_use');
    return Array.isArray(use?.input?.groups) ? use.input.groups : [];
  }
  return [];
}
async function dedupe() {
  const works = await dbAll('works?select=id,author_key,description&order=id');
  const eds = await db('editions?select=work_id,lang,title,cover_url&limit=200000');
  const authors = await dbAll('authors?select=key,name_ar,name_en&order=key');
  const name = new Map(authors.map((a) => [a.key, a.name_ar || a.name_en]));
  const edsOf = new Map(); for (const e of eds) (edsOf.get(e.work_id) || edsOf.set(e.work_id, []).get(e.work_id)).push(e);
  const byAuthor = new Map(); for (const w of works) (byAuthor.get(w.author_key) || byAuthor.set(w.author_key, []).get(w.author_key)).push(w);
  const groups = [...byAuthor.entries()].filter(([, ws]) => ws.length > 1 && ws.length <= 40);
  log(`dedupe: ${groups.length} authors with more than one book`);
  const score = (w) => (w.description ? 2 : 0) + (edsOf.get(w.id) || []).length + ((edsOf.get(w.id) || []).some((e) => e.cover_url) ? 1 : 0);
  let merged = 0;
  for (let i = 0; i < groups.length; i += 12) {
    const batch = groups.slice(i, i + 12);
    const text = batch.map(([ak, ws]) => `الكاتب: ${name.get(ak) || ak}\n` + ws.map((w) => `- ${w.id}: ${(edsOf.get(w.id) || []).map((e) => `[${e.lang}] ${e.title}`).join(' / ')}`).join('\n')).join('\n\n');
    const prompt = `هذي كتب من فهرس Bookly مقسومة حسب الكاتب. بعضها ممكن يكون نفس الكتاب مكرر: ترجمة عربية لكتاب إنجليزي، أو نفس العنوان بكتابة مختلفة، أو نفس الكتاب بجزء من العنوان.\nأرجع مجموعات المعرّفات (id) اللي هي فعلًا نفس الكتاب بالضبط. لا تجمع أجزاء سلسلة مختلفة (الجزء الأول والثاني كتابين مختلفين)، ولا كتابين مختلفين لنفس الكاتب. إذا مو متأكد لا تجمعها.\n\n${text}\n\nسجّل النتيجة عبر الأداة save_groups.`;
    let out = [];
    try { out = await askGroups(prompt); } catch (e) { log('dedupe batch failed', e.message); continue; }
    for (const g of out) {
      const ws = [...new Set(g)].map((id) => works.find((w) => w.id === id)).filter(Boolean);
      if (ws.length < 2 || new Set(ws.map((w) => w.author_key)).size > 1) continue;
      ws.sort((a, b) => score(b) - score(a) || a.id.length - b.id.length);
      for (const d of ws.slice(1)) {
        await db('rpc/merge_works', { method: 'POST', body: { p_keep: ws[0].id, p_drop: d.id } });
        log(`merged ${d.id} -> ${ws[0].id}`); merged++;
      }
    }
  }
  log(`dedupe: merged ${merged} duplicates`);
}

const MOODS = ['حزين', 'غامض', 'ملهم', 'عميق', 'خفيف', 'فلسفي'];

// read-only: run the pre-model match on products already linked to a book, and on the waiting queue
async function matchTest() {
  const idx = await catalogIndex();
  const { known, hasEdition } = matcher(idx);
  const linked = await dbAll('import_items?select=id,title,author,isbn13,lang,work_id,note&status=eq.imported&work_id=not.is.null&order=id');
  let hit = 0, same = 0, wrong = [], dupNotes = 0, dupHit = 0;
  for (const it of linked) {
    const m = known(it);
    if (it.note === 'edition already existed' || /duplicate of/.test(it.note || '')) { dupNotes++; if (m) dupHit++; }
    if (!m) continue; hit++;
    if (m.wid === it.work_id) same++; else if (wrong.length < 15) wrong.push(`${it.title} | ${it.author} → matched ${m.wid} (${m.how}) but linked to ${it.work_id}`);
  }
  log(`linked products: ${linked.length} · matched before the model: ${hit} · same book as the link: ${same} · different: ${hit - same}`);
  log(`products the old run sent to the model although the book existed: ${dupNotes} · caught now: ${dupHit}`);
  for (const w of wrong) log('  differs:', w);
  const waiting = await dbAll('import_items?select=id,title,author,isbn13,lang&status=in.(enriched,promoting)&order=id');
  const skip = waiting.filter((it) => { const m = known(it); const lang0 = /[\u0600-\u06FF]/.test(it.title || '') ? 'ar' : it.lang === 'en' ? 'en' : 'ar'; return m && hasEdition(m.wid, lang0); }).length;
  log(`waiting now: ${waiting.length} · would skip the model: ${skip}`);
}

// ---------- what the catalogue already has: indexes for matching a product to an existing book ----------
async function catalogIndex() {
  const authors = await dbAll('authors?select=key,name_ar,name_en&order=key');
  const works = await dbAll('works?select=id,author_key,alt_titles&order=id');
  const eds = await dbAll('editions?select=work_id,lang,title,isbn13&order=id');
  const byIsbn = new Map(eds.filter((e) => e.isbn13).map((e) => [e.isbn13, e.work_id]));
  const authorOf = new Map(works.map((w) => [w.id, w.author_key]));
  const byTitleAuthor = new Map(eds.map((e) => [`${norm(e.title)}|${authorOf.get(e.work_id)}`, e.work_id]));
  // also the English/original titles we know for each work, so a book imported in the other language joins the same work
  for (const w of works) for (const t of w.alt_titles || []) { const k = `${norm(t)}|${w.author_key}`; if (norm(t) && !byTitleAuthor.has(k)) byTitleAuthor.set(k, w.id); }
  // same title under a differently spelled author name (هوفستاتر / هوفستادر): match when the two names share a word
  const byTitle = new Map();
  for (const [k, wid] of byTitleAuthor) { const t = k.split('|')[0]; if (t.length > 3) (byTitle.get(t) || byTitle.set(t, []).get(t)).push(wid); }
  const authorWords = (key) => { const a = authors.find((x) => x.key === key); return new Set(norm(`${a?.name_ar || ''} ${a?.name_en || ''}`).split(' ').filter((w) => w.length > 2)); };
  const sameAuthorish = (wid, names) => { const ws = authorWords(authorOf.get(wid)); return names.some((n) => norm(n).split(' ').some((w) => w.length > 2 && ws.has(w))); };
  // never index or look up an empty name: an author with no English name once swallowed every book whose author_en was blank
  // name keys ignore spaces: «عبد الله النشمي» and «عبدالله النشمي» are the same author
  const nk = (n) => norm(n).replace(/\s+/g, '');
  const authorByName = new Map(authors.flatMap((a) => [[nk(a.name_ar), a.key], [nk(a.name_en), a.key]]).filter(([k]) => k && k.length > 2));
  const byName = (n) => { const k = nk(n); return k && k.length > 2 ? authorByName.get(k) : undefined; };
  const workIds = new Set(works.map((w) => w.id));
  const authorKeys = new Set(authors.map((a) => a.key));
  return { authors, works, eds, byIsbn, authorOf, byTitleAuthor, byTitle, authorWords, sameAuthorish, nk, authorByName, byName, workIds, authorKeys };
}
function matcher({ byIsbn, byName, byTitleAuthor, byTitle, sameAuthorish, eds }) {
  // before the model: a product that is already in the catalogue (same ISBN, or same title with the same author)
  // is linked straight away, without a model call
  const titleKeys = (t) => { const n = norm(t); const short = n.replace(/^(رواية|روايه|كتاب)\s+/, ''); return [...new Set([n, short])].filter((x) => x.length > 1); };
  const known = (it) => {
    if (it.isbn13 && byIsbn.has(it.isbn13)) return { wid: byIsbn.get(it.isbn13), how: 'ISBN' };
    if (!it.author) return null;
    const ak0 = byName(it.author);
    for (const t of titleKeys(it.title)) {
      if (ak0 && byTitleAuthor.has(`${t}|${ak0}`)) return { wid: byTitleAuthor.get(`${t}|${ak0}`), how: 'title+author' };
      const hit = (byTitle.get(t) || []).find((w) => sameAuthorish(w, [it.author]));
      if (hit) return { wid: hit, how: 'title+author' };
    }
    return null;
  };
  const hasEdition = (wid, lang) => eds.some((e) => e.work_id === wid && e.lang === lang);
  return { titleKeys, known, hasEdition };
}

// A publisher's own file (raw.trusted) also fills what an existing book is missing: an empty description gets the
// publisher's blurb, and its edition in that language gets the publisher's cover when it has none (sent back for the cover check).
async function fillGaps(wid, lang, it) {
  if (!it.raw?.trusted) return;
  try {
    const d = arDesc(it.raw.pub_desc);
    if (d) await db(`works?id=eq.${encodeURIComponent(wid)}&or=(description.is.null,description.eq.)`, { method: 'PATCH', prefer: 'return=minimal', body: { description: d, desc_source: it.raw.desc_src || 'publisher' } });
    if (it.cover_url) await db(`editions?work_id=eq.${encodeURIComponent(wid)}&lang=eq.${lang}&cover_url=is.null`, { method: 'PATCH', prefer: 'return=minimal', body: { cover_url: it.cover_url, thumb_url: null, cover_check: null } });
  } catch (e) { log(`fill gaps ${wid}: ${e.message}`); }
}

/* A blurb from a publisher's or store's file often carries more than the book: the author's biography, the
   publisher speaking of itself («الصادرة عنا»), praise from newspapers, award lists, notes on the edition. Some are
   only an excerpt from inside the book, or are in English. Before a blurb becomes a description, the model keeps the
   book's own words and drops the rest; when nothing usable is left, or the text is not Arabic, it writes a short
   Arabic description from what the text says (desc_src 'ai'). Done once per item: the result is saved in raw. */
async function tidyDescs(items) {
  const todo = items.filter((it) => it.raw?.trusted && it.raw.pub_desc && !it.raw.desc_tidy);
  if (!todo.length) return;
  const lines = todo.map((it, k) => `${k}. العنوان: ${it.title}\nالوصف: ${String(it.raw.pub_desc).replace(/\s+/g, ' ').trim().slice(0, 2500)}`).join('\n\n');
  const prompt = `هذي أوصاف كتب من ملفات ناشرين ومتاجر. لكل وصف أرجع عنصرًا:
- {"i":رقمه,"keep":true} إذا كان النص كله عن الكتاب نفسه، بالعربي الفصيح، ولا يحتاج أي حذف.
- وإلا {"i":رقمه,"d":"الوصف بعد التنظيف"}: احذف نبذة الكاتب وسيرته وجوائزه، وكلام الدار عن نفسها (مثل «الصادرة عنا» و«تقدمها لكم» و«حرصنا»)، ومقتطفات المديح وآراء الصحف والنقاد، وقوائم الجوائز والترشيحات، وملاحظات الطبعة والمقدمة والحواشي، وأسماء المواقع والمصادر، و«بقلم فلان:» في أوله. وخلّ كلام الوصف نفسه بنفس كلماته: لا تعيد صياغته ولا تضيف شيئًا.
- إذا بقي بعد الحذف أقل من جملتين، أو كان النص كله مقتطفًا من داخل الكتاب أو مديحًا أو بالعامية، أو لم يكن بالعربي: اكتب وصفًا عربيًا فصيحًا من جملتين إلى أربع، من معلومات النص فقط وبدون حرق للأحداث، وأضف "w":true.
- إذا لم يكن في النص أي معلومة عن الكتاب: {"i":رقمه,"d":""}.
- لا تبدأ الوصف بعنوان الكتاب.

الأوصاف:
${lines}

سجّل النتيجة عبر الأداة save_books.`;
  let out;
  try { out = await claude(prompt); } catch (e) { log(`tidy descriptions failed: ${e.message}`); return; }   // the blurbs stay as they were
  for (const r of out) {
    const it = todo[r.i];
    if (!it || it.raw.desc_tidy) continue;
    const raw = { ...it.raw, desc_tidy: true };
    if (r.keep && !arDesc(it.raw.pub_desc)) { r.keep = false; r.d = ''; }   // «keep» is only for Arabic text
    if (!r.keep) {
      // the model sometimes starts with the book's title («العنوان»: …), which is not part of the description
      const d = arDesc(String(r.d || '').replace(/^\s*«[^»]{1,120}»\s*[:：]\s*/, ''));
      raw.pub_desc_orig = it.raw.pub_desc;
      raw.pub_desc = d || null;
      if (d && r.w) raw.desc_src = 'ai';
    }
    it.raw = raw;
    await db(`import_items?id=eq.${it.id}`, { method: 'PATCH', prefer: 'return=minimal', body: { raw } }).catch((e) => log(`save tidy ${it.id}: ${e.message}`));
  }
}

async function promote() {
  // items are claimed 12 at a time (claim_for_promote marks them 'promoting', skipping rows another job holds),
  // so two jobs running at once never send the same product to the model
  const max = Math.max(LIMIT, 200);
  const waiting = await db('import_items?select=id&status=in.(enriched,promoting)&limit=1');
  if (!waiting.length) { log('promote: nothing waiting'); return; }
  const cats = await db('categories?select=key,name_ar,subs&order=sort');
  const validCat = new Set(cats.flatMap((c) => c.subs.map((s) => `${c.key}:${s}`)));
  const subToCat = new Map(cats.flatMap((c) => c.subs.map((s) => [norm(s), `${c.key}:${s}`])));
  const fixCat = (c) => { c = String(c || '').trim(); if (validCat.has(c)) return c; const sub = c.split(/[:：\-–—\/|>]/).pop().trim(); return subToCat.get(norm(sub)) || subToCat.get(norm(c)) || null; };
  const { authors, works, eds, byIsbn, authorOf, byTitleAuthor, byTitle, authorWords, sameAuthorish, nk, authorByName, byName, workIds, authorKeys } = await catalogIndex();
  const catList = cats.map((c) => `${c.key} (${c.name_ar}): ${c.subs.join('، ')}`).join('\n');

  const { titleKeys, known, hasEdition } = matcher({ byIsbn, byName, byTitleAuthor, byTitle, sameAuthorish, eds });
  const setStatus = (ids, body) => ids.length ? db(`import_items?id=in.(${ids.join(',')})`, { method: 'PATCH', prefer: 'return=minimal', body: { ...body, updated_at: new Date().toISOString() } }) : null;
  const stats = { claimed: 0, noModel: 0, toModel: 0, held: 0 };
  let failsInRow = 0;

  while (stats.claimed < max) {
    const claimed = await db('rpc/claim_for_promote', { method: 'POST', body: { p_limit: 12 } });
    if (!claimed || !claimed.length) break;
    stats.claimed += claimed.length;
    if (failsInRow < 3) await tidyDescs(claimed);   // no model this run: blurbs stay as they are
    const batch = [], seen = new Set(), held = [];
    for (const it of claimed) {
      const lang0 = /[\u0600-\u06FF]/.test(it.title || '') ? 'ar' : it.lang === 'en' ? 'en' : 'ar';
      let m = known(it);
      if (!m && it.author) { const ak0 = byName(it.author); if (ak0) { try { const d = await db('rpc/find_duplicate_work', { method: 'POST', body: { p_author: ak0, p_titles: [it.title] } }); if (d) m = { wid: d, how: 'database' }; } catch {} } }
      if (m && hasEdition(m.wid, lang0)) {
        await fillGaps(m.wid, lang0, it);
        await setStatus([it.id], { status: 'imported', note: `already in catalogue (${m.how}), no model call`, work_id: m.wid });
        stats.noModel++; continue;
      }
      // the same book twice in one batch: the first goes to the model, the second waits and links to it next round
      const key = it.isbn13 || `${titleKeys(it.title).at(-1)}|${nk(it.author || '')}`;
      if (seen.has(key)) { held.push(it.id); continue; }
      seen.add(key); batch.push(it);
    }
    if (held.length) { await setStatus(held, { status: 'enriched' }); stats.held += held.length; }
    if (!batch.length) continue;
    // books whose file already carries a hand-checked classification never go to the paid model: raw.pre (store
    // files such as Rawnq) or raw.cls (Goodreads files classified in a chat) — the same fields the model returns
    const preRows = [], modelBatch = [];
    batch.forEach((it, idx) => {
      const p = it.raw?.pre || it.raw?.cls;
      if (!p) { modelBatch.push({ it, idx }); return; }
      preRows.push({ i: idx, is_book: p.is_book !== false, lang: it.lang || null, title: it.title, publisher: '', title_en: p.title_en || '', author_ar: p.author_ar || '', author_en: p.author_en || '',
        author_country: p.author_country || '', orig_lang: p.orig_lang || '', year: p.year || '', cats: p.cats || [], moods: p.moods || [], topics: p.topics || [], dif: p.dif || null, len: p.len || null, d: '', known: false });
    });
    stats.fromFile = (stats.fromFile || 0) + preRows.length;
    stats.toModel += modelBatch.length;
    const lines = modelBatch.map(({ it }, k) => `${k}. العنوان: ${it.title} | الكاتب: ${it.author || 'غير مذكور'} | تصنيفات المتجر: ${it.store_cats.join('، ')}${it.isbn13 ? ' | ISBN ' + it.isbn13 : ''}`).join('\n');
    const prompt = `أنت مفهرس كتب لمنصة Bookly. هذي منتجات من متجر كتب. لكل منتج أرجع كائن JSON. لا تخترع معلومات: إذا ما تعرف الكتاب فعلًا، اترك الوصف فارغًا وخلّ known=false.

التصنيفات المسموحة (key: subs):
${catList}

لكل منتج:
{"i":رقمه,"is_book":true/false (دفاتر وقرطاسية وهدايا وفواصل وأكياس وبطاقات ورسائل إهداء وخدمات الكتابة بخط اليد = false),"lang":"ar" أو "en" (لغة هذه النسخة),"title":"العنوان نظيفًا بدون كلمة رواية/كتاب وبدون اسم الكاتب وبدون اسم السلسلة أو رقم ترقيم الناشر لمجموعة (مثل «ج3» في مجموعة شيرلوك هولمز)، أما إذا الكتاب جزء فعلي من سلسلة له عنوان الجزء الأول نفسه فاكتب رقمه: «أنتيخريستوس 2»","publisher":"اسم دار النشر إذا كان واحد من تصنيفات المتجر اسم دار نشر، وإلا \\"\\"","title_en":"العنوان الإنجليزي المعروف للكتاب إن وُجد وإلا \\"\\"","author_ar":"اسم الكاتب بالعربي","author_en":"اسم الكاتب بالإنجليزي","author_country":"بلد الكاتب بالعربي أو \\"\\"","orig_lang":"رمز لغة الأصل مثل ar, en, fr, ru","year":"سنة النشر الأصلية أو \\"\\"","cats":["key:sub" واحد أو اثنين من القائمة حرفيًا — إلزامي لكل كتاب: حتى لو ما تعرف الكتاب، اختر الأقرب من العنوان وتصنيف المتجر ودار النشر (رواية عربية غير معروفة = lit:رواية عربية)],"moods":[من ${MOODS.join('، ')}],"topics":["موضوعين أو ثلاثة بالعربي"],"dif":"سهل|متوسط|صعب","len":"قصير|متوسط|طويل","d":"وصف عربي جملة أو جملتين بلا حرق للأحداث، فقط إذا تعرف الكتاب","known":true/false}

المنتجات:
${lines}

سجّل النتيجة عبر الأداة save_books: عنصر لكل منتج بنفس الحقول.`;
    let out = [];
    // after 3 failed batches in a row (e.g. no credit) the model is not asked again this run, but the books classified
    // in their file still go on. Books that need the model stay claimed ('promoting'): the claim hands them back after
    // two hours, so they wait for the next run instead of being claimed again and again ahead of the file books
    const parked = new Set();
    if (modelBatch.length && failsInRow >= 3) { modelBatch.forEach((x) => parked.add(x.it.id)); stats.waiting = (stats.waiting || 0) + modelBatch.length; }
    else if (modelBatch.length) {
      try { out = (await claude(prompt)).map((r) => ({ ...r, i: modelBatch[r.i]?.idx })); failsInRow = 0; }
      catch (e) {
        log('claude batch failed', e.message);
        if (++failsInRow >= 3) { log('promote: 3 failed batches in a row — only books classified in their file go on this run'); modelBatch.forEach((x) => parked.add(x.it.id)); }
        else await setStatus(modelBatch.map((x) => x.it.id), { status: 'enriched' });   // back in the queue, not lost
        if (!preRows.length) continue;
      }
    }
    out = [...preRows, ...out];
    const answered = new Set();
    for (const r of out) {
      const it = batch[r.i];
      if (!it || answered.has(it.id)) continue;
      answered.add(it.id);
      const done = async (status, note, work_id) => db(`import_items?id=eq.${it.id}`, { method: 'PATCH', prefer: 'return=minimal', body: { status, note, work_id: work_id || null, lang: r.lang || null, updated_at: new Date().toISOString() } });
      try {
        if (!r.is_book) { await done('skipped', 'not a book'); continue; }
        const title = String(r.title || it.title).trim();
        // an Arabic title is an Arabic edition, whatever the store's category said
        const lang = /[\u0600-\u06FF]/.test(title) && !/[A-Za-z]{4}/.test(title) ? 'ar' : r.lang === 'en' ? 'en' : 'ar';
        // author
        // a store's filler in the author slot is not an author: treat it as unknown
        const realName = (n) => n && !/^(خط\s*يد|غير\s*مذكور|غير\s*معروف|مجهول|متنوع|مجموعة(\s*من)?\s*(ال)?مؤلفين?|[\d\s\/\-.]+)$/.test(String(n).trim()) ? n : null;
        r.author_ar = realName(r.author_ar); r.author_en = realName(r.author_en); it.author = realName(it.author);
        if (/(خط\s*يد|بخط\s*اليد)/.test(it.title + ' ' + (it.url || ''))) { await done('skipped', 'not a book (handwriting service)'); continue; }
        let ak = byName(r.author_ar) || byName(r.author_en) || byName(it.author);
        if (!ak) {
          if (!r.author_ar && !r.author_en && !it.author) { await done('review', 'no author'); continue; }
          ak = slug(r.author_en, 24) || 'a' + hash(r.author_ar || it.author);
          while (authorKeys.has(ak)) ak = ak + '-' + hash(ak + Math.random()).slice(0, 3);
          await db('authors', { method: 'POST', prefer: 'return=minimal', body: { key: ak, name_ar: arName(r.author_ar) || arName(it.author) || r.author_en, name_en: r.author_en || null, country: r.author_country || null } });
          authorKeys.add(ak); for (const n of [r.author_ar, r.author_en, it.author]) { const k = nk(n); if (k && k.length > 2 && !authorByName.has(k)) authorByName.set(k, ak); }
        }
        // existing work?
        let wid = (it.isbn13 && byIsbn.get(it.isbn13)) || byTitleAuthor.get(`${norm(title)}|${ak}`) || (r.title_en && byTitleAuthor.get(`${norm(r.title_en)}|${ak}`));
        if (!wid) {
          const names = [r.author_ar, r.author_en, it.author].filter(Boolean);
          for (const t of [title, r.title_en].filter(Boolean)) { const hit = (byTitle.get(norm(t)) || []).find((w) => sameAuthorish(w, names)); if (hit) { wid = hit; break; } }
        }
        // models write the category in slightly different shapes (sub name only, a different separator, the
        // section's Arabic name): map each to the exact "key:sub" the catalogue uses
        const cats = [...new Set((r.cats || []).map(fixCat).filter(Boolean))].slice(0, 2);
        // ask the database before making a new book: same author + same title in any spelling = the same book
        if (!wid) { try { const d = await db('rpc/find_duplicate_work', { method: 'POST', body: { p_author: ak, p_titles: [title, r.title_en, it.title].filter(Boolean) } }); if (d) wid = d; } catch {} }
        let created = false;
        if (!wid) {
          if (!cats.length) { log('no valid category:', it.title, JSON.stringify(r.cats || null)); await done('review', 'no valid category'); continue; }
          wid = slug(r.title_en || '', 32) || 'w' + hash(title + ak);
          while (workIds.has(wid)) wid = wid + '-' + hash(wid + Math.random()).slice(0, 3);
          await db('works', { method: 'POST', prefer: 'return=minimal', body: {
            id: wid, author_key: ak, cats, moods: (r.moods || []).filter((m) => MOODS.includes(m)).slice(0, 3), topics: (r.topics || []).slice(0, 3).map(String),
            year: r.year ? String(r.year) : it.raw?.year ? String(it.raw.year) : null, orig_lang: r.orig_lang || null, difficulty: r.dif || null, length: r.len || null,
            // the publisher's own blurb comes before anything the model writes
            description: (it.raw?.trusted && arDesc(it.raw.pub_desc)) || (r.known && arDesc(r.d) ? String(r.d).slice(0, 400) : null),
            desc_source: it.raw?.trusted && arDesc(it.raw.pub_desc) ? (it.raw.desc_src || 'publisher') : r.known && arDesc(r.d) ? 'ai' : null, source: it.source,
            alt_titles: [...new Set([title, r.title_en].filter(Boolean).map(String))]
          } });
          workIds.add(wid); authorOf.set(wid, ak); created = true;
          for (const t of [title, r.title_en].filter(Boolean)) { byTitleAuthor.set(`${norm(t)}|${ak}`, wid); if (norm(t).length > 3) (byTitle.get(norm(t)) || byTitle.set(norm(t), []).get(norm(t))).push(wid); }
        }
        const hasLang = eds.some((e) => e.work_id === wid && e.lang === lang);
        if (!hasLang) {
          const ed = { work_id: wid, lang, title, translator: it.raw?.translator || null, publisher: it.raw?.ext_publisher || r.publisher || null, pages: it.raw?.ext_pages || it.raw?.pages || null,
            isbn13: it.isbn13 || null, isbn: it.isbn13 || null, cover_url: it.cover_url || null, source: it.source,
            binding: it.raw?.binding || null, edition: it.raw?.edition || null,
            source_url: it.raw?.canonical || it.url, needs_review: !it.isbn13 };
          try { await db('editions', { method: 'POST', prefer: 'return=minimal', body: ed }); }
          catch (e) {
            const m = String(e.message);
            const dup = m.match(/duplicate_book:([\w-]+)/);
            if (dup) {   // the database's duplicate rule caught it: this book already exists, so drop the new empty work and use the old one
              if (created) await db(`works?id=eq.${wid}`, { method: 'DELETE', prefer: 'return=minimal' }).catch(() => {});
              await done('imported', 'duplicate of ' + dup[1], dup[1]); continue;
            }
            if (/editions_isbn13_unique/.test(m)) { ed.isbn13 = null; ed.isbn = null; ed.needs_review = true; await db('editions', { method: 'POST', prefer: 'return=minimal', body: ed }); }
            else throw e;
          }
          eds.push({ work_id: wid, lang, title, isbn13: it.isbn13 });
          if (it.isbn13) byIsbn.set(it.isbn13, wid);
          byTitleAuthor.set(`${norm(title)}|${ak}`, wid);
        }
        if (!created) await fillGaps(wid, lang, it);
        await done('imported', hasLang ? 'edition already existed' : null, wid);
      } catch (e) { await done('error', String(e.message).slice(0, 300)); }
    }
    // anything the model skipped goes back in the queue (books parked for the next run stay claimed)
    await setStatus(batch.filter((x) => !answered.has(x.id) && !parked.has(x.id)).map((x) => x.id), { status: 'enriched' });
    log(`promote: ${stats.claimed} claimed · ${stats.noModel} already in the catalogue (no model call) · ${stats.fromFile || 0} classified in the file (no model call) · ${stats.toModel} sent to the model · ${stats.held} held for a same-batch twin`);
  }
  log('promote done:', JSON.stringify(stats));
}

{ const a = (process.env.ANTHROPIC_API_KEY || '').match(/sk-ant-[A-Za-z0-9_-]+/); if (a) process.env.ANTHROPIC_API_KEY = a[0]; }
// Accept the secret key even if pasted with whitespace or next to another key.
{
  const k = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  const m = k.match(/sb_secret_[A-Za-z0-9_-]+/) || k.match(/eyJ[\w-]+\.[\w-]+\.[\w-]+/);
  if (m && m[0] !== k) process.env.SUPABASE_SERVICE_ROLE_KEY = m[0];
}
// Diagnostics (never prints secret values): which kind of Supabase key and which optional keys are present.
{
  const k = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  let kind = !k ? 'MISSING' : k.startsWith('sb_secret_') ? 'secret key (ok)' : k.startsWith('sb_publishable_') ? 'PUBLISHABLE key (wrong: need the secret key)' : 'unknown';
  if (k.startsWith('eyJ')) { try { kind = 'legacy JWT role=' + JSON.parse(Buffer.from(k.split('.')[1], 'base64url').toString()).role + (k.includes('service_role') ? '' : ''); } catch { kind = 'malformed JWT'; } }
  kind += ` (len ${k.length}, has sb_secret_: ${k.includes('sb_secret_')}, spaces: ${/\s/.test(k)})`;
  const ak = process.env.ANTHROPIC_API_KEY || '';
  const akInfo = !ak ? 'MISSING' : `${ak.startsWith('sk-ant-api') ? 'sk-ant-api…' : ak.startsWith('sk-ant-') ? 'sk-ant-(not api)…' : 'WRONG PREFIX ' + JSON.stringify(ak.slice(0, 3))} len ${ak.length}${/\s/.test(ak) ? ' HAS SPACES' : ''}`;
  log(`supabase key: ${kind} | anthropic: ${akInfo} | isbndb: ${process.env.ISBNDB_API_KEY ? 'set' : 'no'} | google books: ${process.env.GOOGLE_BOOKS_API_KEY ? 'set' : 'no'}`);
}
const cmd = process.argv[2];
const sources = String(args.source || 'raff').split(',');
try {
  if (cmd === 'crawl') for (const s of sources) await crawl(s);
  else if (cmd === 'enrich') await enrich();
  else if (cmd === 'promote') await promote();
  else if (cmd === 'match-test') await matchTest();
  else if (cmd === 'covers') await (await import('./covercheck.mjs')).checkCovers();
  else if (cmd === 'cover-fix') await (await import('./coverfix.mjs')).fixCovers();   // data/picks/cover-fixes.json
  else if (cmd === 'files') { for (const s of sources) { await crawl(s); await refreshIsbns(s); } await enrich(sources); await promote(); }   // books that come with their own file: crawl + free ISBN lookup + import, no cover review by a model
  else if (cmd === 'descs') await (await import('./descs.mjs')).fillDescs(Number(args.limit) || 200);
  else if (cmd === 'dedupe') { log('dedupe by model is switched off: it merged different books by the same author'); }
  else if (cmd === 'all') { for (const s of sources) { try { await crawl(s); } catch (e) { log(`crawl ${s} failed: ${e.message}`); } } await enrich(); if (process.env.ANTHROPIC_API_KEY || process.env.OPENAI_API_KEY) { await promote(); await (await import('./covercheck.mjs')).checkCovers(); } else log('ANTHROPIC_API_KEY missing: skipped promote');
    // a small batch of missing descriptions every run (8 runs a day × 80 stays inside Google's 1,000 a day with the crawl)
    try { await (await import('./descs.mjs')).fillDescs(80); } catch (e) { log(`descs failed: ${e.message}`); } }
  else { console.log('commands: crawl | enrich | promote | covers | descs | files | all'); process.exit(1); }
} catch (e) { console.error(e); process.exit(1); }
