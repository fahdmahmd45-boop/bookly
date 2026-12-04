// Booksle: collect public book pages from Goodreads on your own computer (Goodreads told Mohamed Booksle may use their data).
//
// How to run (Node 18 or newer):  node goodreads-local.mjs           → up to 2000 books
//                                 node goodreads-local.mjs 5000      → up to 5000 books
// It saves to goodreads-books.json next to this file (every 10 books, and when you press Ctrl+C). Run it again and it
// carries on where it stopped; a goodreads-books.json from an earlier run (or from Booksle's server) placed next to it is picked up.
// When it's done (or whenever you like), send goodreads-books.json in the Booksle chat. No passwords or keys are needed or read.
//
// Where the books come from: Goodreads book lists tagged Arabic (Listopia), biggest lists first, then each book's page.
// It identifies itself honestly and waits between pages. If Goodreads refuses (403 / a sign-in or robot check), it stops
// and saves what it has: it does not try to get around that.
import { readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';

if (typeof fetch !== 'function' || typeof AbortSignal?.timeout !== 'function') { console.log('تحتاج Node 18 أو أحدث. نزّله من nodejs.org وشغّل السكربت مرة ثانية.'); process.exit(1); }

const LIMIT = process.argv[2] != null && process.argv[2] !== '' && !Number.isNaN(Number(process.argv[2])) ? Math.max(0, Number(process.argv[2])) : 2000;
const OUT = new URL('./goodreads-books.json', import.meta.url);
const UA = 'Mozilla/5.0 (compatible; BooksleBot/1.0; +https://booksle.vercel.app)';
const DELAY = 2200;                  // a gentle pace: about 1,600 pages an hour
const TAGS = ['arabic', 'arabic-literature', 'arabic-books', 'arabic-novels', 'arab', 'arabic-fiction', 'middle-east', 'saudi', 'egypt'];
const MAX_LIST_PAGES = 12;           // 100 books a page
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const dec = (s) => String(s ?? '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&#x27;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ');
const strip = (s) => dec(String(s || '').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '')).replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();

class Refused extends Error {}
let LAST = '';
async function get(url) {
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'ar,en;q=0.8' }, redirect: 'follow', signal: AbortSignal.timeout(25000) });
      if (r.status === 404 || r.status === 410) return null;
      if (r.status === 403 || r.status === 429 || r.status === 503) throw new Refused(`Goodreads رفض الطلب (${r.status})`);
      if (r.ok) {
        const html = await r.text();
        const waf = r.headers.get('x-amzn-waf-action');
        // an empty 202 (or a WAF header) is Goodreads' robot check; an ordinary empty page just has nothing on it
        if (r.status === 202 || waf) { LAST = `${r.status}${waf ? ' ' + waf : ''}`; throw new Refused(`Goodreads طلب تحقق من الروبوتات (${LAST})`); }
        if (!html) return null;
        if (/captcha|robot check|ap\/signin/i.test(r.url) || /<title>[^<]*(Robot Check|Sign in)[^<]*<\/title>/i.test(html)) throw new Refused('Goodreads طلب تسجيل دخول أو تحقق من الروبوتات');
        return html;
      }
    } catch (e) { if (e instanceof Refused) throw e; }
    await sleep(4000 * (i + 1));
  }
  return null;
}

// ---------- reading a book page ----------
function jsonLd(html) {
  for (const m of html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)) {
    try { const j = JSON.parse(m[1]); const b = [].concat(j['@graph'] || j).find((x) => x && [].concat(x['@type'] || []).includes('Book')); if (b) return b; } catch {}
  }
  return {};
}
function nextData(html) {
  const m = html.match(/<script[^>]*id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  if (!m) return null;
  try { return JSON.parse(m[1])?.props?.pageProps?.apolloState || null; } catch { return null; }
}
const LANG = { arabic: 'ar', english: 'en', 'العربية': 'ar' };
function bookFrom(html, id, url) {
  const ld = jsonLd(html), st = nextData(html);
  let book = null, contributor = null, work = null;
  if (st) {
    book = Object.entries(st).find(([k, v]) => k.startsWith('Book:') && v?.legacyId == id)?.[1] || Object.entries(st).find(([k, v]) => k.startsWith('Book:') && v?.title)?.[1] || null;
    const cref = book?.primaryContributorEdge?.node?.__ref; contributor = cref ? st[cref] : null;
    const wref = book?.work?.__ref; work = wref ? st[wref] : null;
  }
  const d = book?.details || {};
  const title = dec(book?.title || ld.name || '').trim();
  if (!title) return null;
  const author = dec(contributor?.name || [].concat(ld.author || []).map((a) => a?.name).filter(Boolean)[0] || '').trim() || null;
  const langName = String(d.language?.name || ld.inLanguage || '').toLowerCase();
  const isbn = String(d.isbn13 || ld.isbn || '').replace(/\D/g, '');
  const year = (() => { const t = Number(d.publicationTime); if (t) return new Date(t).getUTCFullYear(); const w = Number(work?.details?.publicationTime); return w ? new Date(w).getUTCFullYear() : null; })();
  const desc = strip(book?.description || '') || null;
  const genres = (book?.bookGenres || []).map((g) => g?.genre?.name).filter(Boolean).slice(0, 6);
  return {
    gr_id: String(id), url, title, author,
    lang: LANG[langName] || (/[؀-ۿ]/.test(title) ? 'ar' : langName ? langName.slice(0, 2) : null),
    isbn13: /^97[89]\d{10}$/.test(isbn) ? isbn : null,
    pages: Number(d.numPages || ld.numberOfPages) || null,
    format: d.format || ld.bookFormat || null,
    publisher: dec(d.publisher || '').trim() || null,
    year, cover: book?.imageUrl || ld.image || null,
    description: desc, genres,
    rating: Number(work?.stats?.averageRating || ld.aggregateRating?.ratingValue) || null,
    ratings_count: Number(work?.stats?.ratingsCount || ld.aggregateRating?.ratingCount) || null
  };
}

// ---------- collecting ----------
const saved = existsSync(OUT) ? JSON.parse(await readFile(OUT, 'utf8')) : { source: 'goodreads', lists_done: [], queue: [], books: [] };
saved.lists_done ||= []; saved.queue ||= [];
const done = new Set(saved.books.map((b) => b.gr_id));
const queued = new Set(saved.queue);
const save = () => writeFile(OUT, JSON.stringify(saved, null, 1));
// Ctrl+C: save first, then stop
process.on('SIGINT', async () => { await save(); console.log(`\nوقفته أنت. حفظنا ${saved.books.length} كتاب، و${saved.queue.length} بالانتظار. شغّله مرة ثانية ويكمل.`); process.exit(0); });
console.log(`عندك ${saved.books.length} كتاب محفوظ من قبل، و${saved.queue.length} بالانتظار.`);

let stopped = null;
try {
  // 1) lists tagged Arabic → book ids (only while the queue is short)
  if (saved.queue.length < LIMIT - saved.books.length) {
    const lists = new Map();
    for (const tag of TAGS) {
      for (let p = 1; p <= 3; p++) {
        const html = await get(`https://www.goodreads.com/list/tag/${encodeURIComponent(tag)}?page=${p}`); await sleep(DELAY);
        if (!html) break;
        const found = [...html.matchAll(/href="\/list\/show\/(\d+)[^"]*"[^>]*>([^<]+)<\/a>[\s\S]{0,400}?([\d,]+) books/g)];
        if (!found.length) break;
        for (const [, lid, name, n] of found) if (!lists.has(lid)) lists.set(lid, { name: dec(name).trim(), n: Number(n.replace(/,/g, '')) });
      }
    }
    // a tag like «arabic» also carries big lists that aren't about Arabic books (e.g. world sci-fi): keep lists whose name
    // is in Arabic or names the Arab world
    const ARABISH = /[\u0600-\u06FF]|\barab|\begypt|\bsaudi|\bleban|\bsyria|\biraq|\bjordan|\bpalestin|\bgulf\b|\bkhaleej|\bkuwait|\bemirat|\bqatar|\boman\b|\bbahrain|\byemen|\bsudan|\blibya|\btunis|\balger|\bmorocc|\bmaghreb|\bmiddle\s*east|\bislam|\bquran|\bmahfouz/i;
    const order = [...lists].filter(([, info]) => ARABISH.test(info.name)).sort((a, b) => b[1].n - a[1].n).filter(([lid]) => !saved.lists_done.includes(lid));
    console.log(`لقينا ${lists.size} قائمة، منها ${order.length} عن الكتب العربية. نبدأ بالأكبر.`);
    for (const [lid, info] of order) {
      if (saved.queue.length + saved.books.length >= LIMIT * 1.3) break;
      console.log(`  قائمة «${info.name}» (${info.n} كتاب)`);
      for (let p = 1; p <= MAX_LIST_PAGES; p++) {
        const html = await get(`https://www.goodreads.com/list/show/${lid}?page=${p}`); await sleep(DELAY);
        if (!html) break;
        const ids = [...new Set([...html.matchAll(/href="\/book\/show\/(\d+)/g)].map((m) => m[1]))];
        if (!ids.length) break;
        for (const id of ids) if (!done.has(id) && !queued.has(id)) { queued.add(id); saved.queue.push(id); }
        if (ids.length < 90) break;
      }
      saved.lists_done.push(lid); await save();
    }
  }
  // 2) each book page
  console.log(`نجيب صفحات الكتب: ${saved.queue.length} بالانتظار.`);
  let tried = 0, shown = false;
  while (saved.queue.length && saved.books.length < LIMIT) {
    const id = saved.queue[0];
    const url = `https://www.goodreads.com/book/show/${id}`;
    const html = await get(url); await sleep(DELAY);
    saved.queue.shift();
    tried++;
    const b = html ? bookFrom(html, id, url) : null;
    if (b) { saved.books.push(b); done.add(id); if (!shown) { shown = true; console.log(`  أول كتاب: «${b.title}» لـ${b.author || '؟'} · ${b.pages || '؟'} صفحة · ${b.cover ? 'فيه غلاف' : 'بدون غلاف'}`) } }
    else if (tried <= 3) console.log(`  ما انقرى ${id}: ${html ? `صفحة ${html.length} حرف` : 'ما رجعت صفحة'}`);
    if (tried >= 10 && !shown) throw new Refused('ما قدرنا نقرأ صفحات الكتب (يمكن تغيّر شكلها). صوّر الشاشة وأرسلها');
    if (tried % 10 === 0) await save();
    if (b && saved.books.length % 50 === 0) console.log(`  ${saved.books.length} كتاب · ${saved.queue.length} بالانتظار`);
  }
} catch (e) {
  if (e instanceof Refused) stopped = e.message; else throw e;
} finally {
  await save();
}
const ar = saved.books.filter((b) => b.lang === 'ar').length;
if (stopped) console.log(`\nوقفنا: ${stopped}. ما نحاول نتجاوزه. حفظنا اللي عندنا.`);
console.log(`\nخلصنا: ${saved.books.length} كتاب (${ar} عربي، ${saved.books.filter((b) => b.cover).length} بغلاف، ${saved.books.filter((b) => b.isbn13).length} بـ ISBN).`);
console.log('أرسل ملف goodreads-books.json في شات Booksle.');
