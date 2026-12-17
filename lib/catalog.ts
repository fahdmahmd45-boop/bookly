import seed from './seed-data.json';

export type Edition = { t: string; tr?: string; pub?: string; pages?: number; bind?: string; ed?: string; isbn?: string; isbnNote?: string; v?: number; img?: string | null; th?: string; rare?: number; rareNote?: string };
export type Work = { id: string; ak: string; co?: string; s: string[]; m: string[]; th: string[]; y?: number | string; yNote?: string; ol?: string; dif?: string; len?: string; d?: string; ar?: Edition; en?: Edition };
export type Catalog = { AU: Record<string, string[]>; CATS: [string, string, string[]][]; W: Work[]; FEATURED: string[]; PICKS?: { week: string; ids: string[]; community: number }; source: string };

import { SB_URL, SB_KEY, sbHeaders } from './supabase';

function fromSeed(): Catalog {
  const s = seed as any;
  const W = s.W.map((w: any) => {
    const o = { ...w };
    for (const l of ['ar', 'en']) if (o[l]) o[l] = { ...o[l], img: o[l].img ? `/covers/${w.id}.jpg` : null };
    return o;
  });
  return { AU: s.AU, CATS: s.CATS, W, FEATURED: s.FEATURED, source: 'seed' };
}

// The database's catalogue stamp goes up whenever authors, works, editions or categories change (see the
// catalog_stamp migration). It is read at most every 30 seconds; the catalogue itself is cached under the stamp
// (the stamp is a request header, and headers are part of Next's fetch cache key), so it is rebuilt only when
// something changed, not every few minutes. Without a stamp (database not migrated, network error) the old
// 5-minute cache is used.
async function catalogStamp(): Promise<string | null> {
  try {
    const r = await fetch(`${SB_URL}/rest/v1/rpc/catalog_stamp`, { headers: sbHeaders(), next: { revalidate: 30 } });
    if (!r.ok) return null;
    const v = await r.json();
    return v == null ? null : String(v);
  } catch { return null; }
}

async function restAll(table: string, query: string, stamp: string | null): Promise<any[]> {
  const out: any[] = [];
  const page = 1000;
  for (let from = 0; ; from += page) {
    // One slow page must not fail the whole catalogue (and with it a deploy): the database cancels a read that runs
    // past its time limit when it is busy, and answers 500. Such an answer, or a dropped connection, is tried again
    // twice, a little later each time. Anything else (4xx) is a real error and is thrown at once.
    let r: Response | null = null;
    for (let attempt = 0; ; attempt++) {
      try {
        r = await fetch(`${SB_URL}/rest/v1/${table}?${query}`, {
          headers: { ...sbHeaders(), Range: `${from}-${from + page - 1}`, 'Range-Unit': 'items', ...(stamp ? { 'x-catalog-stamp': stamp } : {}) },
          next: { revalidate: stamp ? 21600 : 300, tags: ['catalog'] }   // with a stamp, 6 hours is only a safety net
        });
      } catch (e) { if (attempt >= 2) throw e; r = null; }
      if (r && (r.ok || r.status < 500 || attempt >= 2)) break;
      await new Promise((ok) => setTimeout(ok, 1500 * (attempt + 1)));
    }
    if (!r || !r.ok) throw new Error(`${table}: ${r ? r.status : 'network'}`);
    const rows = await r.json();
    out.push(...rows);
    if (rows.length < page) break;
  }
  return out;
}

const clean = (o: Record<string, any>) => {
  for (const k of Object.keys(o)) if (o[k] === null || o[k] === undefined || o[k] === '') delete o[k];
  return o;
};

// This week's readers' picks: fixed for the whole week (Sunday to Saturday), see get_weekly_picks in the database.
async function weeklyPicks(): Promise<Catalog['PICKS']> {
  try {
    const r = await fetch(`${SB_URL}/rest/v1/rpc/get_weekly_picks`, { method: 'POST', headers: { ...sbHeaders(), 'content-type': 'application/json' }, body: '{}', next: { revalidate: 300, tags: ['catalog'] } });
    if (!r.ok) return undefined;
    const j = await r.json();
    return j && Array.isArray(j.ids) ? { week: String(j.week), ids: j.ids.map(String), community: Number(j.community) || 0 } : undefined;
  } catch { return undefined; }
}

// The seed file is only for running the site with no database at all. With a database, a failed read must never turn
// into the seed's ~80 old books (readers' libraries would look empty): this server keeps answering with the last
// catalogue it built, and if it has none it throws, so Next keeps the last good page and the CDN its last good file.
let lastGood: Catalog | null = null;
export async function getCatalog(): Promise<Catalog> {
  if (!SB_URL || !SB_KEY) return fromSeed();
  try {
    const stamp = await catalogStamp();
    // only the columns the catalogue uses (the rest, such as cover review notes, stays in the database)
    const [au, cats, works, eds] = await Promise.all([
      restAll('authors', 'select=key,name_ar,name_en,country,bio', stamp),
      restAll('categories', 'select=key,name_ar,subs&order=sort', stamp),
      restAll('works', 'select=id,author_key,co_authors,cats,moods,topics,year,year_note,orig_lang,difficulty,length,description,featured_rank&order=created_at,id', stamp),
      restAll('editions', 'select=work_id,lang,title,translator,publisher,pages,binding,edition,isbn13,isbn,isbn_note,verified,cover_url,thumb_url,rare,rare_note&order=id', stamp)
    ]);
    if (!works.length) throw new Error('catalogue came back empty');
    const AU: Record<string, string[]> = {};
    for (const a of au) AU[a.key] = [a.name_ar, a.name_en || a.name_ar, a.country || '', a.bio || ''];
    const byWork: Record<string, any> = {};
    for (const e of eds) {
      (byWork[e.work_id] ||= {})[e.lang] = clean({
        t: e.title, tr: e.translator, pub: e.publisher, pages: e.pages, bind: e.binding, ed: e.edition,
        isbn: e.isbn13 || e.isbn, isbnNote: e.isbn_note, v: e.verified ? 1 : undefined, img: e.cover_url, th: e.thumb_url || undefined,
        rare: e.rare ? 1 : undefined, rareNote: e.rare_note
      });
    }
    const W: Work[] = works
      .filter((w) => byWork[w.id] && AU[w.author_key])
      .map((w) => {
        const y = w.year && /^-?\d+$/.test(w.year) ? Number(w.year) : w.year;
        return clean({
          id: w.id, ak: w.author_key, co: w.co_authors, s: w.cats || [], m: w.moods || [], th: w.topics || [],
          y, yNote: w.year_note, ol: w.orig_lang, dif: w.difficulty, len: w.length, d: w.description,
          ar: byWork[w.id].ar, en: byWork[w.id].en
        }) as Work;
      });
    const FEATURED = works.filter((w) => w.featured_rank != null).sort((a, b) => a.featured_rank - b.featured_rank).map((w) => w.id);
    const PICKS = await weeklyPicks();
    return (lastGood = { AU, CATS: cats.map((c) => [c.key, c.name_ar, c.subs || []]), W, FEATURED, PICKS, source: 'db' });
  } catch (e) {
    console.error('catalog fetch failed', lastGood ? '(serving the last good catalogue)' : '(no earlier catalogue on this server)', e);
    if (lastGood) return lastGood;
    throw e;
  }
}

export function lenOf(w: Work) {
  const p = w.ar?.pages || w.en?.pages;
  return p ? (p < 250 ? 'قصير' : p <= 450 ? 'متوسط' : 'طويل') : w.len || 'متوسط';
}

export function catalogLines(c: Catalog, descLen = 150) {
  return c.W.map((w) => {
    const a = c.AU[w.ak];
    const en = (a ? a[1] : '') + (w.co ? ', ' + w.co : '');
    const t = (w.ar ? w.ar.t : '') + (w.en ? ' / ' + w.en.t : '');
    const langs = ['ar', 'en'].filter((l) => (w as any)[l]).join('+');
    const d = (w.d || '').replace(/\s+/g, ' ').slice(0, descLen);
    return [w.id, t, en, w.s.join(','), w.th.join(','), w.y ?? '', w.dif || '', lenOf(w), langs, d].join(' | ');
  }).join('\n');
}

export function isbn13(s: string) {
  s = String(s || '').replace(/[^0-9Xx]/g, '');
  if (s.length === 13) return s;
  if (s.length !== 10) return null;
  const b = '978' + s.slice(0, 9);
  let t = 0;
  for (let i = 0; i < 12; i++) t += +b[i] * (i % 2 ? 3 : 1);
  return b + ((10 - (t % 10)) % 10);
}

// The catalog is served as its own JSON file (/api/catalog?v=<hash>) instead of being inlined in the page:
// the page stays small, the browser and CDN keep the file until the catalog changes, and the hash changes with it.
// The phone parses the whole first file before it can draw anything, so the catalogue goes out in two parts:
//  - first: what lists, search, scan and recommendations need (titles, authors, topics, ISBN, pages, thumbnails),
//    plus the description of the week's picks and featured books (home shows them)
//  - more (/api/catalog?v=…&part=more, fetched after the first screen): descriptions, publisher, binding, edition,
//    notes, author bios, and the full-size cover where a thumbnail exists (the first part carries the thumbnail as img).
// app.js merges «more» in; the book, author and scan pages wait for it, so nothing jumps.
const LATER_ED = ['pub', 'bind', 'ed', 'isbnNote', 'rareNote'] as const;
function splitCatalog(data: Omit<Catalog, 'source'>) {
  const keep = new Set([...(data.FEATURED || []), ...(data.PICKS?.ids || [])]);
  const more: Record<string, any> = {};
  const W = data.W.map((w) => {
    const o: any = { ...w }, m: any = {};
    if (o.d && !keep.has(o.id)) { m.d = o.d; if (o.d.length > 30) o.dl = 1; delete o.d; }
    if (o.yNote) { m.yNote = o.yNote; delete o.yNote; }
    for (const l of ['ar', 'en'] as const) {
      if (!o[l]) continue;
      const e: any = { ...o[l] }, me: any = {};
      for (const k of LATER_ED) if (e[k] != null) { me[k] = e[k]; delete e[k]; }
      if (e.th && e.img) { me.img = e.img; me.th = e.th; e.img = e.th; delete e.th; }
      if (Object.keys(me).length) m[l] = me;
      o[l] = e;
    }
    if (Object.keys(m).length) more[o.id] = m;
    return o;
  });
  const AU: Record<string, string[]> = {}, bios: Record<string, string> = {};
  for (const [k, a] of Object.entries(data.AU)) { AU[k] = a.slice(0, 3); if (a[3]) bios[k] = a[3]; }
  return { first: { ...data, W, AU }, more: { W: more, AU: bios } };
}

export async function catalogJSON(): Promise<{ body: string; more: string; v: string; source: string }> {
  const { source, ...data } = await getCatalog();
  // Covers in our own storage go out as paths and app.js puts CB back in front: about a fifth of the raw file is that
  // repeated prefix, and the phone has to parse every byte before the first screen. Only string img/th are covers
  // (a work's `th` is its topics array).
  const CB = SB_URL ? `${SB_URL}/storage/v1/object/public/covers/` : '';
  const short = (k: string, v: unknown) => ((k === 'img' || k === 'th') && typeof v === 'string' && CB && v.startsWith(CB) ? v.slice(CB.length) : v);
  const { first, more: rest } = splitCatalog(data);
  const body = JSON.stringify(CB ? { ...first, CB } : first, short);
  const more = JSON.stringify(rest, short);
  const { createHash } = await import('node:crypto');
  return { body, more, v: createHash('sha1').update(body).update(more).digest('hex').slice(0, 12), source };
}
