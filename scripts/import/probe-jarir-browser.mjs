// Diagnostic (writes nothing): can a real browser read Jarir's book sitemap and book pages?
// Jarir allowed Bookly to use its public book pages (title, author, ISBN, cover) but can't allow-list our bot,
// so the importer would read the pages the way a visitor's browser does, slowly.
import { chromium } from 'playwright';

const b = await chromium.launch();
const ctx = await b.newContext({ locale: 'ar-SA' });
const p = await ctx.newPage();
const open = async (u) => { const r = await p.goto(u, { waitUntil: 'domcontentloaded', timeout: 45000 }); await p.waitForTimeout(2500); return r; };

let r = await open('https://www.jarir.com/sa-ar/');
console.log('home', r?.status(), await p.title());
r = await open('https://www.jarir.com/sitemap_sa_ar.xml');
const idx = await p.content();
console.log('sitemap index', r?.status(), idx.length, idx.slice(0, 300).replace(/\s+/g, ' '));
const maps = [...idx.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/g)].map((m) => m[1].replace(/&amp;/g, '&'));
console.log('child sitemaps', maps.length, maps.slice(0, 5));
let bookUrl = null;
for (const m of maps.slice(0, 6)) {
  r = await open(m);
  const xml = await p.content();
  const isbnUrls = [...xml.matchAll(/<loc>\s*([^<]+?-(97[89]\d{10})\.html)\s*<\/loc>/g)];
  console.log('child', m, r?.status(), 'urls', (xml.match(/<loc>/g) || []).length, 'isbn urls', isbnUrls.length);
  if (!bookUrl && isbnUrls.length) bookUrl = isbnUrls[0][1];
}
if (bookUrl) {
  r = await open(bookUrl);
  const html = await p.content();
  const ld = [...html.matchAll(/application\/ld\+json[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1].slice(0, 400));
  console.log('book page', bookUrl, r?.status(), 'len', html.length, 'title', await p.title());
  console.log('ld+json', ld);
  console.log('og:image', await p.locator('meta[property="og:image"]').getAttribute('content').catch(() => null));
}
await b.close();
