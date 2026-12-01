// Jarir (jarir.com): book pages whose URL ends in an ISBN. We keep ISBNs registered in Arab countries
// (Arabic-language publishing) and read the page's schema.org Book data: title, author, ISBN, publisher, pages, year.
import { get, log, decode, metas } from '../lib.mjs';

// ISBN registration groups for Arab countries (Saudi, Egypt, Lebanon, Jordan, UAE, Kuwait, Qatar, Bahrain, Oman, Syria, Iraq, Tunisia, Morocco, Libya, Palestine…)
const ARAB = ['978603', '9789960', '978977', '9789953', '978614', '9789957', '9789948', '9789921', '9789927', '97899901', '97899958', '97899969', '9789933', '9789922', '9789938', '9789954', '9789959', '9789950', '9789947', '97899932'];
const isArab = (isbn) => ARAB.some((p) => isbn.startsWith(p));

export async function* jarirBooks({ known = new Set(), limit = 150 } = {}) {
  const index = await get('https://www.jarir.com/sitemap_sa_ar.xml', { delay: 1500 });
  const maps = [...(index || '').matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/g)].map((m) => decode(m[1]));
  const cands = [];
  for (const m of maps) {
    const xml = await get(m, { delay: 1500 });
    for (const x of (xml || '').matchAll(/<loc>\s*([^<]+?-(97[89]\d{10})\.html)\s*<\/loc>/g)) {
      if (isArab(x[2]) && !known.has(x[2])) cands.push([decode(x[1]), x[2]]);
    }
  }
  log(`jarir: ${cands.length} Arabic-region book pages not imported yet`);
  // spread picks across the catalogue instead of always starting at the same publisher
  for (let i = cands.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [cands[i], cands[j]] = [cands[j], cands[i]]; }
  let n = 0;
  for (const [url, isbn] of cands) {
    if (n >= limit) break;
    let html;
    try { html = await get(url, { delay: 2000 }); } catch (e) { log(`jarir: stopped (${e.message})`); return; }
    if (!html) continue;
    const book = ldBook(html);
    if (!book) continue;
    const m = metas(html);
    const author = [].concat(book.author || []).map((a) => (typeof a === 'string' ? a : a?.name)).filter(Boolean).join('، ');
    const lang = /انجليزي|english/i.test(book.inLanguage || '') ? 'en' : 'ar';
    n++;
    yield {
      source_id: isbn, url, title: decode(book.name || '').trim(), author: author || null,
      publisher: book.publisher?.name || null, isbn13: isbn, lang, store_cats: [book.genre || ''].filter(Boolean),
      cover_src: m['og:image'] || book.image || null,
      raw: { year: String(book.datePublished || '').slice(0, 4) || null, pages: Number(book.numberOfPages) || null, ext_publisher: book.publisher?.name || null, ext_pages: Number(book.numberOfPages) || null }
    };
  }
}

function ldBook(html) {
  for (const s of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try {
      const j = JSON.parse(s[1]);
      const all = [].concat(j['@graph'] || j);
      const b = all.find((x) => x && (x['@type'] === 'Book' || (Array.isArray(x['@type']) && x['@type'].includes('Book'))));
      if (b) return b;
      const p = all.find((x) => x && x['@type'] === 'Product' && x.isbn);
      if (p) return p;
    } catch {}
  }
  return null;
}
