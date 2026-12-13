// Google Books (official Books API): Arabic books by publisher and by subject.
// Publishers whose own sites can't be read automatically (Dar Altanweer, Dar Sader, Diwan…) are still
// listed here through their books on Google Books, with ISBN, page count, year and a cover when Google has one.
import { get, log } from '../lib.mjs';

export const GB_QUERIES = [
  'inpublisher:"دار التنوير"', 'inpublisher:"دار صادر"', 'inpublisher:"ديوان"', 'inpublisher:"دار الشروق"',
  'inpublisher:"دار الساقي"', 'inpublisher:"دار الآداب"', 'inpublisher:"المركز الثقافي العربي"', 'inpublisher:"منشورات تكوين"',
  'inpublisher:"دار أثر"', 'inpublisher:"عصير الكتب"', 'inpublisher:"منشورات المتوسط"', 'inpublisher:"مسكيلياني"',
  'inpublisher:"الدار العربية للعلوم"', 'inpublisher:"كيان"', 'inpublisher:"دار الرافدين"', 'inpublisher:"دار كلمات"',
  'subject:رواية', 'subject:شعر', 'subject:فلسفة', 'subject:تاريخ', 'subject:"علم النفس"', 'subject:"تطوير الذات"'
];

const isbnOf = (ids = []) => (ids.find((x) => x.type === 'ISBN_13') || {}).identifier || null;
/* Google's description, kept only when it is Arabic text (Booksle's book texts are Arabic) */
const arDesc = (t) => {
  const d = String(t || '').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/[ \t]+/g, ' ').trim();
  const a = (d.match(/[\u0600-\u06FF]/g) || []).length, l = (d.match(/[A-Za-z]/g) || []).length;
  return d.length >= 80 && a / Math.max(1, a + l) > .8 ? d.slice(0, 1500) : null;
};
const cover = (links = {}) => {
  const u = links.thumbnail || links.smallThumbnail;
  return u ? u.replace(/^http:/, 'https:').replace(/&edge=curl/, '') : null;
};

export async function* gbBooks({ known = new Set(), limit = 200, queries = GB_QUERIES } = {}) {
  const key = process.env.GOOGLE_BOOKS_API_KEY ? `&key=${process.env.GOOGLE_BOOKS_API_KEY}` : '';
  const per = Math.max(10, Math.ceil(limit / queries.length));
  let n = 0;
  for (const q of queries) {
    if (n >= limit) break;
    let got = 0;
    for (let start = 0; start < 400 && got < per && n < limit; start += 40) {
      const url = `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(q)}&langRestrict=ar&printType=books&maxResults=40&startIndex=${start}${key}`;
      let j;
      try { j = await get(url, { type: 'json', delay: 1100 }); } catch (e) { log(`gbooks ${q}: ${e.message}`); if (/429/.test(e.message)) { log('gbooks: Google quota used up, stopping until next run'); return; } break; }
      const items = j?.items || [];
      if (!items.length) break;
      for (const it of items) {
        if (got >= per || n >= limit) break;
        const v = it.volumeInfo || {};
        const img = cover(v.imageLinks);
        if (!it.id || known.has(it.id) || !v.title || !v.authors?.length || !img) continue;
        known.add(it.id); got++; n++;
        yield {
          source_id: it.id, url: v.canonicalVolumeLink || v.infoLink || `https://books.google.com/books?id=${it.id}`,
          title: [v.title, v.subtitle].filter(Boolean).join(': '), author: v.authors.slice(0, 2).join('، '),
          publisher: v.publisher || null, isbn13: isbnOf(v.industryIdentifiers), lang: v.language === 'en' ? 'en' : 'ar',
          store_cats: (v.categories || []).slice(0, 3), cover_src: img,
          // Google's cover is a small thumbnail: Open Library's large cover for the same ISBN is tried first (enrich)
          raw: { year: String(v.publishedDate || '').slice(0, 4) || null, pages: v.pageCount || null, ext_publisher: v.publisher || null, ext_pages: v.pageCount || null,
            pub_desc: arDesc(v.description), desc_src: 'google', trusted: !!arDesc(v.description),
            cover_first: isbnOf(v.industryIdentifiers) ? `https://covers.openlibrary.org/b/isbn/${isbnOf(v.industryIdentifiers)}-L.jpg?default=false` : null }
        };
      }
    }
    log(`gbooks ${q}: +${got}`);
  }
}
