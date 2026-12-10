#!/usr/bin/env node
// Book requests, handled without a person where the facts allow it (run by .github/workflows/requests.yml).
//   node scripts/import/requests.mjs waiting                 how many requests are waiting (prints a number)
//   node scripts/import/requests.mjs run [--limit 20] [--dry] [--no-ai] [--user id,id]
//   node scripts/import/requests.mjs hashes [--limit 2500]   fingerprints for covers that don't have one yet
//
// One request goes through these steps, and every step is written to book_request_log:
//   1. our own catalogue (ISBN, then title + author in any spelling)        → link the request to that book
//   2. Open Library, then Google Books (by ISBN, else by title + author)    → title, author, publisher, pages, tags, cover
//   3. cover, no AI: must be a real picture, ≥300px wide, width/height 0.55–0.8, not a tiny file, not a
//      placeholder, and not the same picture as another book's cover. The next source's cover is tried.
//   4. category, no AI: the source's own tags through scripts/import/subject-map.mjs
//   5. AI only for what is left, one short call each: the category (req-classify) and the reader's own cover
//      photo (req-covercheck). Skipped when today's spend on these two has reached REQUEST_AI_DAILY_USD.
//   6. verified (ISBN or strong title + author) + cover + category → added to the catalogue (auto_approve_request).
//      Anything else stays pending for the admin page with the reason in auto_note and what was found in auto_data.
// A request never fails: when the AI can't be reached (no credit, 429, 5xx) it waits and is tried again later.
// --dry does every lookup and check and writes the log, but changes no request and adds no book.
import { useOpenAI, openaiJSON } from './ai.mjs';
import { db, dbAll, get, uploadCover, coverProblem, log, norm, isbn13, SB_URL } from './lib.mjs';
import { mapCategory } from './subject-map.mjs';
let sharp = null;
try { sharp = (await import('sharp')).default; } catch {}

const cmd = process.argv[2] || 'run';
const args = Object.fromEntries(process.argv.slice(3).map((a, i, all) => (a.startsWith('--') ? [a.slice(2), all[i + 1] && !all[i + 1].startsWith('--') ? all[i + 1] : true] : null)).filter(Boolean));
const DRY = !!args.dry, NO_AI = !!args['no-ai'];
const AI_CAP = Number(process.env.REQUEST_AI_DAILY_USD || 0.25);   // USD a day for req-classify + req-covercheck
const MAX_TRIES = 6;                                               // AI retries before a person takes over
const AI_FNS = ['req-classify', 'req-covercheck'];
const MIN_W = 300, RATIO = [0.55, 0.8], MIN_BYTES = 8000, DUP_BITS = 4;
// fingerprints of pictures that are not covers («image not available» and the like); filled in as they are met
const PLACEHOLDERS = new Set([]);
// pending requests the automation hasn't finished with, whose wait (if any) is over
const waiting = () => `book_requests?status=eq.pending&auto_state=in.(new,retry)&or=(auto_next.is.null,auto_next.lte.${new Date().toISOString()})`;

// ---------- text ----------
const AR = /[؀-ۿ]/;
const squash = (s) => String(s || '').replace(/\s+/g, ' ').trim();
// «القلعة (مرايا) (Arabic Edition)» → the request as typed, without edition notes, without any brackets, and before a colon
function titleVariants(t) {
  const a = squash(String(t || '').replace(/[([][^()[\]]*(edition|طبعة|نسخة)[^()[\]]*[)\]]/gi, ' '));
  const b = squash(a.replace(/[([][^()[\]]*[)\]]/g, ' '));
  const c = squash(b.split(/[:：–—]| - /)[0]);
  return [...new Set([squash(t), a, b, c].filter((x) => x.length >= 2))];
}
// the title a book is filed and searched under: no edition notes, no brackets
const plainTitle = (t) => { const v = titleVariants(t); return v.find((x) => !/[()[\]]/.test(x)) || v[0] || squash(t); };
const sameTitle = (a, b) => titleVariants(a).some((x) => titleVariants(b).some((y) => { const n = norm(x), m = norm(y); return n && m && (n === m || n.startsWith(m + ' ') || m.startsWith(n + ' ')); }));
// the same person: every word of the shorter name appears in the longer one («J. Williams» is not enough, «John Williams» is)
function sameAuthor(a, names) {
  const A = norm(a).split(' ').filter((w) => w.length > 1);
  if (A.length < 1) return false;
  return (names || []).some((n) => { const B = norm(n).split(' ').filter((w) => w.length > 1); if (!B.length) return false; const [s, l] = A.length <= B.length ? [A, B] : [B, A]; return s.length >= (l.length > 1 ? 2 : 1) && s.every((w) => l.includes(w)); });
}

// ---------- the decision log ----------
function logger(r) {
  const rows = [];
  return {
    add(step, ok, detail) { rows.push({ request_id: r.id, step, ok, detail: { ...(DRY ? { dry: true } : {}), ...detail } }); log(`  ${ok === false ? '✗' : ok ? '✓' : '·'} ${step}`, JSON.stringify(detail).slice(0, 220)); },
    async flush() { if (rows.length) await db('book_request_log', { method: 'POST', prefer: 'return=minimal', body: rows }).catch((e) => log('log write failed', e.message)); }
  };
}

// ---------- free sources ----------
const J = { type: 'json', delay: 700, tries: 2, timeout: 12000 };
const year4 = (s) => (String(s || '').match(/\b(1[0-9]{3}|20[0-9]{2})\b/) || [])[1] || null;
async function olByIsbn(is) {
  const v = (await get(`https://openlibrary.org/api/books?bibkeys=ISBN:${is}&format=json&jscmd=data`, J))?.[`ISBN:${is}`];
  if (!v) return null;
  return { src: 'openlibrary', title: v.title + (v.subtitle ? ': ' + v.subtitle : ''), authors: (v.authors || []).map((a) => a.name), publisher: v.publishers?.[0]?.name, pages: v.number_of_pages,
    year: year4(v.publish_date), subjects: (v.subjects || []).map((s) => s.name || s), isbn: is, covers: [`https://covers.openlibrary.org/b/isbn/${is}-L.jpg?default=false`] };
}
async function olSearch(title, author) {
  const u = `https://openlibrary.org/search.json?title=${encodeURIComponent(title)}${author ? `&author=${encodeURIComponent(author)}` : ''}&limit=5&fields=title,author_name,subject,cover_i,first_publish_year,number_of_pages_median,language`;
  // a search hit is the work, not one edition: its ISBN and publisher lists mix every edition and language, so neither is kept
  return ((await get(u, J))?.docs || []).map((d) => ({ src: 'openlibrary', title: d.title, authors: d.author_name || [], pages: d.number_of_pages_median,
    year: d.first_publish_year ? String(d.first_publish_year) : null, subjects: d.subject || [], langs: d.language || [], isbn: null,
    covers: d.cover_i ? [`https://covers.openlibrary.org/b/id/${d.cover_i}-L.jpg?default=false`] : [] }));
}
function gbVolume(it) {
  const v = it.volumeInfo || {};
  const id = (v.industryIdentifiers || []).find((x) => x.type === 'ISBN_13') || (v.industryIdentifiers || []).find((x) => x.type === 'ISBN_10');
  const img = (v.imageLinks?.thumbnail || v.imageLinks?.smallThumbnail || '').replace(/^http:/, 'https:').replace('&edge=curl', '');
  return { src: 'google', title: v.title + (v.subtitle ? ': ' + v.subtitle : ''), authors: v.authors || [], publisher: v.publisher, pages: v.pageCount, year: year4(v.publishedDate),
    subjects: (v.categories || []).flatMap((c) => String(c).split('/').map((x) => x.trim())), lang: v.language, isbn: id ? isbn13(id.identifier) : null, desc: v.description,
    covers: img ? [img.replace(/zoom=\d/, 'zoom=3'), img.replace(/zoom=\d/, 'zoom=2')] : [] };
}
async function gb(q) {
  const key = process.env.GOOGLE_BOOKS_API_KEY ? `&key=${process.env.GOOGLE_BOOKS_API_KEY}` : '';
  return ((await get(`https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(q)}&maxResults=5${key}`, { ...J, tries: 1 }))?.items || []).map(gbVolume);
}
// a source that answers «too many requests» is left alone for the rest of this run (the next run tries it again)
const OFF = new Set();
const tryIt = async (L, name, fn) => {
  if (OFF.has(name)) return null;
  try { return await fn(); } catch (e) { if (/HTTP 429/.test(e.message)) OFF.add(name); L.add('source', false, { source: name, error: String(e.message).slice(0, 120), ...(OFF.has(name) ? { skipped_for_this_run: true } : {}) }); return null; }
};

// ---------- cover checks (no AI) ----------
// A 64-bit fingerprint of a picture: an 8×8 grid of average brightness, each cell marked brighter or darker than the
// picture's median. The same cover saved at another size or quality differs in at most 3 bits; two different
// covers differ in 16 or more (measured on test pictures), so DUP_BITS = 4 separates them.
async function dhash(bytes) {
  const { data, info } = await sharp(bytes).rotate().greyscale().resize(16, 16, { fit: 'fill', kernel: 'linear' }).raw().toBuffer({ resolveWithObject: true });
  const c = info.channels, v = (x, y) => data[(y * 16 + x) * c], m = [];
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) m.push((v(2 * x, 2 * y) + v(2 * x + 1, 2 * y) + v(2 * x, 2 * y + 1) + v(2 * x + 1, 2 * y + 1)) / 4);
  const med = [...m].sort((p, q) => p - q)[32];
  return BigInt('0b' + m.map((x) => (x > med ? '1' : '0')).join('')).toString(16).padStart(16, '0');
}
function ham(a, b) { let x = BigInt('0x' + a) ^ BigInt('0x' + b), n = 0; while (x) { n += Number(x & 1n); x >>= 1n; } return n; }
// why this picture can't be the cover, or { ok, hash, w, h }. `own`: the reader's photo (the shape rule is looser, the model judges it next)
async function coverCheck(bytes, hashes, own = false) {
  if (!sharp) return { bad: 'no image tools on this machine' };
  const p = await coverProblem(bytes);
  if (p) return { bad: p };
  if (bytes.length < MIN_BYTES) return { bad: `tiny file (${bytes.length} bytes)` };
  let m, st;
  try { m = await sharp(bytes).metadata(); st = await sharp(bytes).stats(); } catch (e) { return { bad: 'unreadable picture' }; }
  const turned = (m.orientation || 1) >= 5, w = turned ? m.height : m.width, h = turned ? m.width : m.height;
  if (w < MIN_W) return { bad: `too small (${w}px wide)` };
  const ratio = w / h, [lo, hi] = own ? [0.5, 0.85] : RATIO;
  if (ratio < lo || ratio > hi) return { bad: `shape ${ratio.toFixed(2)} (width ÷ height) is outside ${lo}–${hi}` };
  // «image not available» pictures are a few flat greys; a quiet, mostly white cover still scores well above this
  const ent = +st.entropy.toFixed(2);
  if (ent < 2 || st.channels.every((c) => c.stdev < 6)) return { bad: `placeholder (a flat, empty picture; detail ${ent})`, ent };
  const hash = await dhash(bytes);
  if (PLACEHOLDERS.has(hash)) return { bad: 'known placeholder picture' };
  for (const [ed, hh] of hashes) if (ham(hash, hh) <= DUP_BITS) return { bad: `same picture as another book's cover (edition ${ed})`, hash };
  return { ok: true, hash, w, h, ent };
}
async function fetchBytes(url) {
  const r = await get(url, { type: 'bytes', delay: 400, tries: 2, timeout: 15000 });
  return r && r.bytes && r.bytes.length ? r : null;
}

// ---------- AI (only what is left) ----------
async function aiSpentToday() {
  const d = new Date(Date.now() + 3 * 3600e3); d.setUTCHours(0, 0, 0, 0);   // midnight in Riyadh
  const rows = await dbAll(`ai_usage?select=cost_usd&fn=in.(${AI_FNS.join(',')})&at=gte.${new Date(d.getTime() - 3 * 3600e3).toISOString()}`);
  return rows.reduce((s, x) => s + (Number(x.cost_usd) || 0), 0);
}
const tomorrow = () => { const d = new Date(Date.now() + 3 * 3600e3); d.setUTCHours(24, 10, 0, 0); return new Date(d.getTime() - 3 * 3600e3).toISOString(); };
async function aiClassify(r, meta, catList) {
  const prompt = `أنت مفهرس كتب لمنصة Booksle. اختر لهذا الكتاب تصنيفًا واحدًا من القائمة بصيغة key:sub كما هي مكتوبة. لا تخترع معلومات: إذا ما تعرف الكتاب فعلًا خلّ known=false واترك d فارغًا.

التصنيفات المسموحة (key (الاسم): subs):
${catList}

الكتاب: العنوان: ${meta.title || r.title} | الكاتب: ${[r.author, ...(meta.authors || [])].filter(Boolean).join(' / ') || 'غير مذكور'}${meta.subjects?.length ? ' | وسوم المصدر: ' + meta.subjects.slice(0, 12).join(', ') : ''}${meta.publisher ? ' | الناشر: ' + meta.publisher : ''}

أرجع هذا فقط: {"cat":"key:sub","known":true,"author_ar":"اسم الكاتب بالعربي أو فارغ","author_en":"اسمه بالإنجليزي أو فارغ","orig_lang":"ar أو en أو غيرها","year":"سنة أول نشر أو فارغ","d":"نبذة بدون حرق في جملة واحدة لا تزيد عن 160 حرفًا، أو فارغ"}`;
  return openaiJSON([{ text: prompt }], { fn: 'req-classify', maxTokens: 300, pad: 500 });
}
async function aiCover(title, img) {
  const o = await openaiJSON([
    { text: `You review one picture a reader took for a book catalogue. Book: "${title}". Verdict: ok = a clear, straight-on front cover of this book, usable as the catalogue picture; mockup = angled, in hands, on a table, or several books; wrong = the cover clearly shows a different title; bad = blurry, dark, cropped, or not a cover.` },
    { image: img },
    { text: 'Return {"v":"ok|mockup|wrong|bad","why":"a few words"}.' }
  ], { fn: 'req-covercheck', maxTokens: 120, pad: 500 });
  return { v: String(o.v || 'bad'), why: String(o.why || '').slice(0, 120) };
}

// ---------- one request ----------
async function handle(r, C) {
  const L = logger(r);
  log(`request ${r.id.slice(0, 8)} «${r.title}» / ${r.author || '—'} / ${r.isbn || 'no ISBN'}`);
  const patch = async (body) => { if (!DRY) await db(`book_requests?id=eq.${r.id}&status=eq.pending`, { method: 'PATCH', prefer: 'return=minimal', body }); };
  const queue = async (note, data) => { L.add('decision', null, { result: 'admin queue', note }); await patch({ auto_state: 'queued', auto_note: note.slice(0, 500), auto_data: data || null }); return 'queued'; };
  const later = async (note, next, countTry) => {
    const tries = r.auto_tries + (countTry ? 1 : 0);
    if (tries >= MAX_TRIES) return queue(`${note} جرّبنا ${MAX_TRIES} مرات.`, null);
    L.add('decision', null, { result: 'retry later', note, next });
    await patch({ auto_state: 'retry', auto_note: note.slice(0, 500), auto_tries: tries, auto_next: next });
    return 'retry';
  };
  const approve = async (p, how) => {
    L.add('decision', true, { result: 'auto-approve', how, work: p.existing_work || null, title: p.title || null, cat: p.cat || null });
    if (DRY) return 'approved (dry)';
    const wid = await db('rpc/auto_approve_request', { method: 'POST', body: { p_id: r.id, p } });
    L.add('approved', true, { work: wid });
    return wid;
  };
  const find = async (isbn, titles, authors) => db('rpc/request_find_work', { method: 'POST', body: { p_isbn: isbn || null, p_titles: titles, p_authors: authors } });
  try {
    const isbn = isbn13(r.isbn), titles = titleVariants(r.title), plain = plainTitle(r.title);
    // 1. our own catalogue
    let own = await find(isbn, titles, r.author ? [r.author] : []);
    L.add('catalogue', !!own && own.how !== 'title', { isbn, titles, hit: own });
    if (own && own.how !== 'title') { await approve({ existing_work: own.work, note: `موجود في الفهرس (${own.how === 'isbn' ? 'نفس ISBN' : 'نفس العنوان والكاتب'})` }, 'catalogue ' + own.how); return 'existing'; }

    // 2. free sources
    const metas = []; let strong = null;
    if (isbn) {
      for (const [name, fn] of [['openlibrary', () => olByIsbn(isbn)], ['google', async () => (await gb(`isbn:${isbn}`))[0] || null]]) {
        if (OFF.has(name)) continue;
        const m = await tryIt(L, name, fn);
        L.add('source', !!m, { source: name, by: 'isbn', title: m?.title, authors: m?.authors, tags: m?.subjects?.length || 0, cover: !!m?.covers?.length });
        if (m) metas.push(m);
      }
      // a mistyped ISBN points at some other book: the source's title or author has to agree with the request
      const agrees = metas.some((m) => sameTitle(m.title, r.title) || (r.author && sameAuthor(r.author, m.authors)));
      if (metas.length && !agrees) return queue(`الـISBN يرجع لكتاب ثاني في المصدر: «${String(metas[0].title).slice(0, 80)}»${metas[0].authors?.length ? ' لـ' + metas[0].authors[0] : ''}. تأكد من الرقم أو العنوان.`, { source_title: metas[0].title, authors: metas[0].authors, isbn, sources: metas.map((m) => m.src) });
      if (metas.length) strong = 'isbn';
    }
    if (!metas.length) {
      for (const [name, fn] of [['openlibrary', () => olSearch(plain, r.author)], ['google', () => gb(`intitle:${plain}` + (r.author ? `+inauthor:${r.author}` : ''))]]) {
        if (OFF.has(name)) continue;
        const list = (await tryIt(L, name, fn)) || [];
        const m = r.author ? list.find((x) => sameTitle(x.title, r.title) && sameAuthor(r.author, x.authors)) : null;
        L.add('source', !!m, { source: name, by: 'title+author', results: list.length, title: m?.title, authors: m?.authors, cover: !!m?.covers?.length });
        if (m) metas.push(m);
      }
      if (metas.length) strong = 'title+author';
    }
    const meta = { title: metas.find((m) => m.title)?.title, authors: [...new Set(metas.flatMap((m) => m.authors || []))], publisher: metas.find((m) => m.publisher)?.publisher,
      pages: metas.find((m) => m.pages)?.pages, year: metas.find((m) => m.year)?.year, subjects: [...new Set(metas.flatMap((m) => m.subjects || []))],
      isbn: isbn || metas.find((m) => m.isbn)?.isbn || null, desc: metas.find((m) => m.desc)?.desc, lang: metas.find((m) => m.lang)?.lang, langs: metas.flatMap((m) => m.langs || []), sources: metas.map((m) => m.src) };
    const found = { verified: strong, source_title: meta.title || null, authors: meta.authors, publisher: meta.publisher || null, pages: meta.pages || null, year: meta.year || null, isbn: meta.isbn, sources: meta.sources };

    // the catalogue again, now with the names the sources use (an Arabic request for a book filed under its English name)
    if (metas.length) {
      const again = await find(meta.isbn, [...titles, ...metas.flatMap((m) => titleVariants(m.title))], [r.author, ...meta.authors].filter(Boolean));
      if (again && again.how !== 'title') { L.add('catalogue', true, { second: true, hit: again }); await approve({ existing_work: again.work, note: `موجود في الفهرس (${again.how === 'isbn' ? 'نفس ISBN' : 'نفس العنوان والكاتب'})` }, 'catalogue ' + again.how); return 'existing'; }
      if (again) own = again;
    }
    if (!strong) return queue(`ما قدرنا نتأكد منه: ${isbn ? 'الـISBN ما لقيناه' : 'ما فيه ISBN'} وما فيه تطابق واضح للعنوان مع الكاتب في Open Library ولا Google Books.${own ? ` يمكن يكون نفس الكتاب ${own.work} الموجود (نفس العنوان).` : ''}`, found);
    if (own) return queue(`فيه كتاب بنفس العنوان في الفهرس (${own.work}) بس الكاتب مكتوب بشكل ثاني. تأكد إنه مو مكرر.`, found);

    // edition language, names
    const lang = AR.test(r.title) || meta.lang === 'ar' ? 'ar' : 'en';
    const names = [r.author, ...meta.authors].filter(Boolean);
    let authorAr = names.find((n) => AR.test(n)) || null, authorEn = names.find((n) => !AR.test(n)) || null;
    const subj = meta.subjects.join(' | ').toLowerCase();
    let origArabic = lang !== 'ar' ? false : /translations? into arabic/.test(subj) ? false : /arabic (fiction|literature|poetry)|egyptian fiction/.test(subj) ? true : null;

    // 3. cover without AI
    let cover = null; const coverWhy = [];
    for (const m of metas) for (const url of m.covers || []) {
      if (cover) break;
      const f = await tryIt(L, m.src + ' cover', () => fetchBytes(url));
      const c = f ? await coverCheck(f.bytes, C.hashes) : { bad: 'no picture at the source' };
      L.add('cover', !!c.ok, { source: m.src, url: url.slice(0, 120), bytes: f?.bytes.length || 0, w: c.w, h: c.h, detail: c.ent, hash: c.hash, why: c.bad });
      if (c.ok) cover = { ...c, bytes: f.bytes, type: f.type, src: m.src }; else coverWhy.push(`${m.src === 'google' ? 'Google' : 'Open Library'}: ${c.bad}`);
    }
    // 4. category without AI
    let cat = mapCategory({ subjects: meta.subjects, origArabic, year: meta.year }, C.validCat), catHow = cat ? `tag «${cat.tag}»` : null, desc = null, descSource = null, year = meta.year;
    L.add('category', !!cat, { how: 'mapping', tags: meta.subjects.slice(0, 10), cat: cat?.cat, tag: cat?.tag });
    cat = cat?.cat || null;

    // 5. AI for what is left
    let photo = null;
    if (!cover && r.cover_path) {
      const f = await tryIt(L, 'reader photo', () => fetchBytes(`${SB_URL}/storage/v1/object/public/requests/${r.cover_path}`));
      const c = f ? await coverCheck(f.bytes, C.hashes, true) : { bad: 'photo not found' };
      L.add('cover', c.ok ? null : false, { source: 'reader photo', bytes: f?.bytes.length || 0, w: c.w, h: c.h, why: c.bad || 'needs the model to look at it' });
      if (c.ok) photo = { ...c, bytes: f.bytes, type: f.type, src: 'reader photo' }; else coverWhy.push(`صورة القارئ: ${c.bad}`);
    }
    if (!cat || photo) {
      if (NO_AI || !useOpenAI()) L.add('ai', false, { skipped: NO_AI ? '--no-ai' : 'no OpenAI key' });
      else {
        const spent = await aiSpentToday();
        if (spent >= AI_CAP) { L.add('ai', false, { skipped: 'daily budget reached', spent: +spent.toFixed(4), cap: AI_CAP }); return later('ينتظر الذكاء الاصطناعي: ميزانية اليوم خلصت، بنكمل بكرة.', tomorrow(), false); }
        try {
          if (!cat) {
            const o = await aiClassify(r, meta, C.catList);
            const c2 = C.validCat.has(String(o.cat || '').trim()) ? String(o.cat).trim() : null;
            L.add('category', !!c2, { how: 'ai', answer: o.cat, known: !!o.known });
            if (c2) { cat = c2; catHow = 'ai'; if (o.known && squash(o.d)) { desc = squash(o.d).slice(0, 200); descSource = 'ai'; } if (!year) year = year4(o.year); if (!authorAr && AR.test(o.author_ar || '')) authorAr = squash(o.author_ar); if (!authorEn && o.author_en && !AR.test(o.author_en)) authorEn = squash(o.author_en); if (origArabic == null && o.orig_lang) origArabic = o.orig_lang === 'ar'; }
          }
          if (photo) {
            const img = { type: 'image/jpeg', data: (await sharp(photo.bytes).rotate().resize({ width: 768, withoutEnlargement: true }).jpeg({ quality: 80 }).toBuffer()).toString('base64') };
            const v = await aiCover(plain, img);
            L.add('cover', v.v === 'ok', { source: 'reader photo', how: 'ai', verdict: v.v, why: v.why });
            if (v.v === 'ok') cover = photo; else coverWhy.push(`صورة القارئ: ${v.v}${v.why ? ' (' + v.why + ')' : ''}`);
          }
        } catch (e) {
          L.add('ai', false, { error: String(e.message).slice(0, 200), tries: r.auto_tries + 1 });
          const wait = Math.min(24 * 60, 30 * 2 ** r.auto_tries);   // 30 min, 1 h, 2 h … up to a day
          return later('ينتظر الذكاء الاصطناعي (ما ردّ أو خلص الرصيد)، بنجرّب مرة ثانية تلقائيًا.', new Date(Date.now() + wait * 60e3).toISOString(), true);
        }
      }
    }

    // 6. decide
    const title = lang === 'ar' && AR.test(r.title) ? plain : squash(String(meta.title || plain).split(':')[0]);
    const data = { ...found, title, lang, cat, cat_how: catHow, author_ar: authorAr, author_en: authorEn, cover: cover ? cover.src : null, cover_problems: coverWhy };
    const missing = [];
    if (!cover) missing.push('ما لقينا غلاف نظيف' + (coverWhy.length ? ` (${coverWhy.join('؛ ')})` : ' (المصادر ما عندها صورة)'));
    if (!cat) missing.push('ما قدرنا نحدد التصنيف من وسوم المصدر');
    if (!authorAr && !authorEn) missing.push('الكاتب غير معروف');
    if (missing.length) return queue(`تأكدنا منه (${strong === 'isbn' ? 'ISBN' : 'العنوان والكاتب'}) بس ${missing.join('، و')}.`, data);
    let coverUrl = null;
    if (!DRY) coverUrl = await uploadCover(`req/${meta.isbn || r.id}.jpg`, cover.bytes, cover.type);
    const wid = await approve({ title, author_ar: authorAr || authorEn, author_en: authorEn, cat, lang, orig_lang: origArabic ? 'ar' : lang === 'en' ? 'en' : null, year, publisher: meta.publisher, isbn: meta.isbn, pages: meta.pages,
      cover_url: coverUrl, desc, desc_source: descSource, alt_titles: [title, meta.title].filter(Boolean),
      note: `أضفناه تلقائيًا: تأكدنا بـ${strong === 'isbn' ? 'ISBN' : 'العنوان والكاتب'} من ${meta.sources.join(' + ')}، الغلاف من ${cover.src}، التصنيف ${catHow === 'ai' ? 'بالذكاء الاصطناعي' : 'من وسوم المصدر'}.` }, strong);
    if (!DRY) {
      const ed = await db(`editions?select=id&work_id=eq.${wid}&lang=eq.${lang}&cover_url=eq.${encodeURIComponent(coverUrl)}&limit=1`).catch(() => []);
      if (ed?.[0]) { await db('cover_hashes', { method: 'POST', prefer: 'resolution=merge-duplicates,return=minimal', body: { edition_id: ed[0].id, hash: cover.hash } }).catch(() => {}); C.hashes.push([ed[0].id, cover.hash]); }
    }
    return 'approved';
  } catch (e) {
    // a broken step never loses the request: it stays pending, and a person sees why
    L.add('error', false, { error: String(e.message).slice(0, 300) });
    if (/not_pending/.test(e.message)) return 'gone';
    try { await patch({ auto_state: 'queued', auto_note: `خطأ في المعالجة التلقائية: ${String(e.message).slice(0, 200)}` }); } catch {}
    return 'error';
  } finally { await L.flush(); }
}

// ---------- commands ----------
async function run() {
  const limit = Number(args.limit || 20);
  const rows = await db(`${waiting()}&select=id,user_id,title,author,isbn,cover_path,auto_tries&order=created_at&limit=${limit}`
    + (args.user ? `&user_id=in.(${String(args.user).split(',').map((s) => s.trim()).filter(Boolean).join(',')})` : ''));
  if (!rows.length) { log('requests: nothing waiting'); return; }
  const cats = await db('categories?select=key,name_ar,subs&order=sort');
  const C = { validCat: new Set(cats.flatMap((c) => c.subs.map((s) => `${c.key}:${s}`))), catList: cats.map((c) => `${c.key} (${c.name_ar}): ${c.subs.join('، ')}`).join('\n'),
    hashes: (await dbAll('cover_hashes?select=edition_id,hash&order=edition_id')).map((h) => [h.edition_id, h.hash]) };
  log(`requests: ${rows.length} waiting${DRY ? ' (dry run: nothing is changed)' : ''} · ${C.hashes.length} cover fingerprints · AI cap $${AI_CAP}/day`);
  const tally = {};
  for (const r of rows) { const out = await handle(r, C); tally[out] = (tally[out] || 0) + 1; }
  log('requests done:', JSON.stringify(tally));
}

async function hashes() {
  if (!sharp) { log('hashes: sharp is not installed'); return; }
  const limit = Number(args.limit || 2500);
  const have = new Set((await dbAll('cover_hashes?select=edition_id&order=edition_id')).map((h) => h.edition_id));
  const todo = (await dbAll('editions?select=id,cover_url&cover_url=not.is.null&order=id')).filter((e) => !have.has(e.id) && String(e.cover_url).startsWith(`${SB_URL}/storage/`)).slice(0, limit);
  log(`hashes: ${todo.length} covers to fingerprint (${have.size} done)`);
  let ok = 0, bad = 0, i = 0; const out = [];
  const flush = async () => { const part = out.splice(0); if (part.length) await db('cover_hashes', { method: 'POST', prefer: 'resolution=merge-duplicates,return=minimal', body: part }); };
  await Promise.all(Array.from({ length: 6 }, async () => {
    while (i < todo.length) {
      const e = todo[i++];
      try {
        const r = await fetch(e.cover_url, { signal: AbortSignal.timeout(15000) });
        if (!r.ok) throw new Error(String(r.status));
        out.push({ edition_id: e.id, hash: await dhash(Buffer.from(await r.arrayBuffer())) }); ok++;
        if (out.length >= 200) await flush();
      } catch { bad++; }
    }
  }));
  await flush();
  log(`hashes done: ${ok} saved, ${bad} could not be read`);
}

// run as a command (the checks in scripts/qa import the helpers below without starting anything)
export { titleVariants, plainTitle, sameTitle, sameAuthor, coverCheck, dhash, ham };
if (process.argv[1] && import.meta.url === (await import('node:url')).pathToFileURL(process.argv[1]).href) {
  if (cmd === 'waiting') console.log((await db(`${waiting()}&select=id&limit=50`)).length);
  else if (cmd === 'hashes') await hashes();
  else if (cmd === 'run') await run();
  else { console.error('usage: requests.mjs waiting | run [--limit n] [--dry] [--no-ai] [--user id,id] | hashes [--limit n]'); process.exit(1); }
}
