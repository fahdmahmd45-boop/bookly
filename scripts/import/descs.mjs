// Fill missing book descriptions from Google Books, by ISBN (run.mjs descs; also a small batch after every scheduled
// import). A book with no description doesn't reach the week's picks and is hard for the reading partner to suggest.
// - Only a work with no description, through one of its editions that has an ISBN (Arabic editions first).
// - Google's book must be the same book: its ISBN list holds ours and its title shares words with ours.
// - Only an Arabic description (Booksle's book texts are Arabic); English ones are counted, not saved.
// - Every lookup is remembered in desc_lookups, so the daily quota (1,000 requests by default) goes to new books.
import { db, dbAll, get, log, norm } from './lib.mjs';

const KEY = process.env.GOOGLE_BOOKS_API_KEY ? `&key=${process.env.GOOGLE_BOOKS_API_KEY}` : '';
const clean = (t) => String(t || '').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
  .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
const arabicShare = (t) => { const a = (t.match(/[؀-ۿ]/g) || []).length, l = (t.match(/[A-Za-z]/g) || []).length; return a / Math.max(1, a + l); };
const words = (t) => new Set(norm(t).split(' ').filter((w) => w.length > 1));
const sameTitle = (a, b) => { const A = words(a), B = words(b); if (!A.size || !B.size) return false; let n = 0; for (const w of A) if (B.has(w)) n++; return n / Math.min(A.size, B.size) >= .5; };

export async function fillDescs(limit = 200) {
  if (!KEY) { log('descs: GOOGLE_BOOKS_API_KEY missing, skipped'); return; }
  const empty = new Set((await dbAll('works?select=id&or=(description.is.null,description.eq.)')).map((w) => w.id));
  const tried = new Set((await dbAll('desc_lookups?select=work_id')).map((r) => r.work_id));
  const eds = (await dbAll('editions?select=work_id,lang,title,isbn13&isbn13=not.is.null'))
    .filter((e) => empty.has(e.work_id) && !tried.has(e.work_id))
    .sort((a, b) => (a.lang === 'ar' ? 0 : 1) - (b.lang === 'ar' ? 0 : 1));
  const byWork = new Map();
  for (const e of eds) if (!byWork.has(e.work_id)) byWork.set(e.work_id, e);
  log(`descs: ${empty.size} books without a description, ${byWork.size} with an ISBN not looked up yet; this run: up to ${limit}`);
  let n = 0, saved = 0, english = 0, none = 0;
  for (const e of byWork.values()) {
    if (n >= limit) break;
    n++;
    let j;
    try { j = await get(`https://www.googleapis.com/books/v1/volumes?q=isbn:${e.isbn13}${KEY}`, { type: 'json', delay: 1100, tries: 1 }); }
    catch (x) { if (/429/.test(x.message)) { log('descs: Google quota reached for today, stopping'); break; } log(`descs ${e.isbn13}: ${x.message}`); continue; }
    const v = (j?.items || []).map((i) => i.volumeInfo || {}).find((vi) => (vi.industryIdentifiers || []).some((x) => x.identifier === e.isbn13) && sameTitle(vi.title + ' ' + (vi.subtitle || ''), e.title));
    const d = clean(v?.description);
    let found = false;
    if (d.length >= 80 && arabicShare(d) > .8) {
      const text = d.length > 1500 ? d.slice(0, d.lastIndexOf('.', 1500) > 600 ? d.lastIndexOf('.', 1500) + 1 : 1500).trim() : d;
      // only if it is still empty (an import may have filled it meanwhile)
      await db(`works?id=eq.${encodeURIComponent(e.work_id)}&or=(description.is.null,description.eq.)`, { method: 'PATCH', prefer: 'return=minimal', body: { description: text, desc_source: 'google' } });
      saved++; found = true;
    } else if (d.length >= 80) english++;
    else none++;
    await db('desc_lookups', { method: 'POST', prefer: 'resolution=merge-duplicates,return=minimal', body: { work_id: e.work_id, isbn: e.isbn13, found } });
  }
  log(`descs: looked up ${n}: saved ${saved} Arabic descriptions, ${english} only in another language, ${none} with none`);
}
