// Bookly: collect Jarir's public book pages from your own computer (Jarir lets Bookly use them, but blocks cloud servers).
//
// How to run (Node 18 or newer):  node jarir-local.mjs            → up to 1500 books
//                                 node jarir-local.mjs 4000       → up to 4000 books
// It saves to jarir-books.json next to this file. Stop any time (Ctrl+C) and run again: it carries on where it stopped.
// When it's done, send jarir-books.json in the Bookly chat. No passwords or keys are needed or read.
import { readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';

const LIMIT = Number(process.argv[2]) || 1500;
const OUT = new URL('./jarir-books.json', import.meta.url);
const UA = 'Mozilla/5.0 (compatible; BooklyBot/1.0; +https://readbookly.vercel.app)';
const DELAY = 1500;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const dec = (s) => String(s ?? '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');

async function get(url) {
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'ar,en;q=0.8' } });
      if (r.status === 404 || r.status === 410) return null;
      if (r.status === 403) throw new Error('403');
      if (r.ok) return await r.text();
    } catch (e) { if (e.message === '403') throw e; }
    await sleep(4000 * (i + 1));
  }
  return null;
}

function bookFrom(html) {
  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try {
      const j = JSON.parse(m[1]);
      const all = [].concat(j['@graph'] || j);
      const b = all.find((x) => x && (x['@type'] === 'Book' || (Array.isArray(x['@type']) && x['@type'].includes('Book')))) || all.find((x) => x && x['@type'] === 'Product');
      if (b) return b;
    } catch {}
  }
  return null;
}

const saved = existsSync(OUT) ? JSON.parse(await readFile(OUT, 'utf8')) : { source: 'jarir', books: [] };
const done = new Set(saved.books.map((b) => b.isbn13));
console.log(`عندك ${saved.books.length} كتاب محفوظ من قبل. نكمل لين ${LIMIT}.`);

let index;
try { index = await get('https://www.jarir.com/sitemap_sa_ar.xml'); }
catch { console.log('جرير رفض الطلب (403). جرّب من شبكة ثانية (مثلاً بيانات الجوال) أو قل لي في المحادثة.'); process.exit(1); }
if (!index) { console.log('ما قدرنا نفتح خريطة موقع جرير. تأكد من النت وجرّب مرة ثانية.'); process.exit(1); }
const maps = [...index.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/g)].map((m) => dec(m[1]));
const pages = [];
for (const m of maps) {
  const xml = await get(m).catch(() => null);
  for (const x of (xml || '').matchAll(/<loc>\s*([^<]+?-(97[89]\d{10})\.html)\s*<\/loc>/g)) if (!done.has(x[2])) pages.push([dec(x[1]), x[2]]);
  await sleep(500);
}
console.log(`لقينا ${pages.length} صفحة كتاب جديدة. نبدأ…`);

let n = saved.books.length, fails = 0;
for (const [url, isbn] of pages) {
  if (n >= LIMIT) break;
  let html;
  try { html = await get(url); } catch { console.log('جرير بدأ يرفض الطلبات. وقفنا هنا، شغّله بعد شوي ويكمل.'); break; }
  await sleep(DELAY);
  if (!html) { if (++fails > 30) { console.log('صفحات كثير ما فتحت. وقفنا.'); break; } continue; }
  const b = bookFrom(html);
  if (!b) continue;
  const og = (html.match(/<meta[^>]+property="og:image"[^>]+content="([^"]+)"/) || [])[1];
  const author = [].concat(b.author || []).map((a) => (typeof a === 'string' ? a : a?.name)).filter(Boolean).join('، ');
  saved.books.push({
    isbn13: isbn, url, title: dec(b.name || '').trim(), author: author || null,
    publisher: b.publisher?.name || b.brand?.name || null, pages: Number(b.numberOfPages) || null,
    year: String(b.datePublished || '').slice(0, 4) || null, lang: /انجليزي|english/i.test(b.inLanguage || '') ? 'en' : 'ar',
    genre: b.genre || null, cover: og || (typeof b.image === 'string' ? b.image : b.image?.[0]) || null
  });
  done.add(isbn); n++;
  if (n % 25 === 0) { await writeFile(OUT, JSON.stringify(saved)); console.log(`${n} كتاب…`); }
}
await writeFile(OUT, JSON.stringify(saved));
console.log(`خلصنا: ${saved.books.length} كتاب في jarir-books.json. أرسله في محادثة Bookly.`);
