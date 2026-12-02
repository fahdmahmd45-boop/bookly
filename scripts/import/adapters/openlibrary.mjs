// Open Library (openlibrary.org): popular English books by subject, ranked by readers' reading logs.
// Free API; covers come from the cover-ID CDN (not rate-limited).
import { get, log } from '../lib.mjs';

export const OL_SUBJECTS = [
  ['fiction', 'Fiction'], ['classics', 'Classics'], ['fantasy', 'Fantasy'], ['science_fiction', 'Science fiction'],
  ['mystery_and_detective_stories', 'Mystery'], ['thriller', 'Thriller'], ['horror', 'Horror'], ['romance', 'Romance'],
  ['historical_fiction', 'Historical fiction'], ['psychology', 'Psychology'], ['self-help', 'Self-help'], ['philosophy', 'Philosophy'],
  ['history', 'History'], ['biography', 'Biography'], ['business', 'Business'], ['economics', 'Economics'],
  ['politics', 'Politics'], ['science', 'Science'], ['artificial_intelligence', 'Artificial intelligence'], ['computer_programming', 'Programming'],
  ['mathematics', 'Mathematics'], ['poetry', 'Poetry'], ['religion', 'Religion'], ['short_stories', 'Short stories']
];

// eslint-disable-next-line no-unused-vars
const pickIsbn = (list = []) => {
  const t = list.filter((x) => /^97[89]\d{10}$/.test(x));
  return t.find((x) => /^978[01]/.test(x)) || t[0] || null;   // prefer English-language registrations
};

export async function* olBooks({ known = new Set(), limit = 200, subjects = OL_SUBJECTS } = {}) {
  const per = Math.max(10, Math.ceil(limit / subjects.length));
  let n = 0;
  for (const [subj, label] of subjects) {
    if (n >= limit) break;
    const fields = 'key,title,author_name,first_publish_year,cover_i,isbn,number_of_pages_median,readinglog_count,language';
    let page = 1, got = 0;
    while (got < per && n < limit && page <= 5) {
      const url = `https://openlibrary.org/search.json?q=subject_key:${encodeURIComponent(subj)}+language:eng&sort=readinglog&fields=${fields}&limit=100&page=${page}`;
      let j;
      try { j = await get(url, { type: 'json', delay: 1200 }); } catch (e) { log(`openlibrary ${subj}: ${e.message}`); break; }
      const docs = j?.docs || [];
      if (!docs.length) break;
      for (const d of docs) {
        if (got >= per || n >= limit) break;
        const id = String(d.key || '').replace('/works/', '');
        if (!id || known.has(id) || !d.cover_i || !d.author_name?.length) continue;
        known.add(id); got++; n++;
        yield {
          source_id: id, url: `https://openlibrary.org${d.key}`, title: d.title, author: d.author_name.slice(0, 2).join(', '),
          // search results carry every edition's ISBNs (audiobooks too), so none is picked here: an ISBN must belong to one printed edition
          isbn13: null, lang: 'en', store_cats: [label],
          cover_src: `https://covers.openlibrary.org/b/id/${d.cover_i}-L.jpg`,
          raw: { year: d.first_publish_year, pages: d.number_of_pages_median, readers: d.readinglog_count }
        };
      }
      page++;
    }
    log(`openlibrary ${subj}: +${got}`);
  }
}
