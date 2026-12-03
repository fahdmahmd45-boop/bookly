// Reading partner candidates: instead of sending the whole catalogue with every message (≈151k tokens at
// 2,461 books, and growing with every import), pick the books this reader and this conversation can use.
// Pure function: no network, no randomness except a per-day tie-break, so it can be tested on the real catalogue.
import type { Catalog, Work } from './catalog';

export type CandidateInput = {
  transcript: string;
  read?: string[];      // ids, may carry a rating suffix: "shaqqa(5★)"
  want?: string[];
  nope?: string[];
  likes?: string[];     // moods and category keys the reader ticked
  shown?: string[];     // ids already recommended in this chat
  shelf?: string[];     // ids on the reader's shelf right now
  focus?: string;       // id of the book the last message is about
  lang?: string;        // 'ar' | 'en' | anything else = both
};

// signal: the reader's words name something to recommend on (a title, author, section, mood or length)
export type Pick = { works: Work[]; must: number; reasons: Record<string, string>; signal: boolean; clear: boolean };

export const CANDIDATE_LIMIT = 120;

// ---------- text normalisation (Arabic + Latin) ----------
export function normAr(s: string) {
  return String(s || '')
    .toLowerCase()
    .replace(/[ً-ٰٟـ]/g, '')          // diacritics, tatweel
    .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
// "الرواية" and "رواية" are the same word for matching
const stem = (w: string) => (w.length > 4 && w.startsWith('ال') ? w.slice(2) : w.length > 4 && /^(وال|بال|فال|لل)/.test(w) ? w.slice(3) : w);
const words = (s: string) => normAr(s).split(' ').filter(Boolean).map(stem);

// words that say nothing about which book: Gulf and MSA fillers, and the generic "book/novel" words
const STOP = new Set(['ابي', 'ابغي', 'ابغا', 'ودي', 'بغيت', 'عطني', 'رشح', 'رشحلي', 'لي', 'شي', 'شيء', 'كتاب', 'كتب', 'اقرا', 'اقرأ', 'قراءه', 'عن', 'في', 'من', 'على', 'الى', 'الي', 'مع', 'او', 'و', 'يا', 'هل', 'وش', 'ايش', 'شنو', 'كيف', 'ليش', 'هذا', 'هذي', 'هذه', 'ذا', 'ذي', 'اللي', 'التي', 'الذي', 'زي', 'مثل', 'يشبه', 'نفس', 'جديد', 'حلو', 'زين', 'مره', 'جدا', 'كثير', 'شوي', 'ابد', 'بس', 'لا', 'ما', 'مو', 'ايه', 'اي', 'نعم', 'طيب', 'تمام', 'عندك', 'عندكم', 'فيه', 'يكون', 'تكون', 'اكون', 'احب', 'يعجبني', 'عجبني', 'رقم', 'احكي', 'حكي', 'قول', 'قلي', 'عنه', 'عنها', 'عنهم', 'ثلاثه', 'الثلاثه', 'اول', 'ثاني', 'ثالث', 'الكتاب', 'الكتب', 'هالكتاب', 'the', 'a', 'an', 'of', 'and', 'or', 'to', 'in', 'on', 'by', 'book', 'books', 'novel', 'want', 'like', 'something', 'me', 'i', 'some', 'good', 'read']
  .map((w) => stem(normAr(w))));

// everyday words → category key or "key:sub" (normalised, stemmed); the catalogue's own names are added at run time
const SYN: [string, string[]][] = ([
  ['lit', ['روايه', 'روايات', 'ادب', 'قصه', 'قصص', 'fiction', 'novel']],
  ['lit:رواية عربية', ['عربيه', 'عربي', 'خليجيه', 'سعوديه']],
  ['lit:رواية مترجمة', ['مترجمه', 'مترجم', 'عالميه', 'اجنبيه']],
  ['lit:أدب كلاسيكي', ['كلاسيكي', 'كلاسيكيه', 'classic', 'classics']],
  ['poet', ['شعر', 'ديوان', 'دواوين', 'قصيده', 'قصايد', 'poetry', 'poems']],
  ['poet:شعر سعودي ونبطي', ['نبطي', 'شعبي']],
  ['pol', ['سياسه', 'سياسي', 'سياسيه', 'politics']],
  ['pol:سياسة الخليج', ['خليج', 'الخليج']],
  ['phil', ['فلسفه', 'فلسفي', 'philosophy']],
  ['psy', ['نفس', 'نفسي', 'نفسيه', 'سلوك', 'عادات', 'psychology']],
  ['hist', ['تاريخ', 'تاريخي', 'تاريخيه', 'history']],
  ['econ', ['اقتصاد', 'اقتصادي', 'مال', 'economics']],
  ['biz', ['اعمال', 'رياده', 'اداره', 'قياده', 'مشروع', 'business', 'startup']],
  ['fic', ['خيال', 'خياليه']],
  ['fic:رعب', ['رعب', 'مرعب', 'مرعبه', 'horror']],
  ['fic:فانتازيا', ['فانتازيا', 'فنتازيا', 'سحر', 'fantasy']],
  ['fic:جريمة وغموض', ['جريمه', 'غموض', 'بوليسي', 'بوليسيه', 'تحقيق', 'crime', 'mystery', 'thriller']],
  ['fic:خيال علمي', ['علمي', 'sci', 'scifi']],
  ['fic:ديستوبيا', ['ديستوبيا', 'dystopia']],
  ['bio', ['سيره', 'سير', 'مذكرات', 'biography', 'memoir']],
  ['rel', ['دين', 'ديني', 'اسلامي', 'اسلام', 'تصوف', 'روحانيه', 'religion']],
  ['ai', ['ذكاء', 'اصطناعي']],
  ['cs', ['برمجه', 'برمجيات', 'programming', 'software']],
  ['math', ['رياضيات', 'math']],
  ['sci', ['علوم', 'علم', 'science']]
] as [string, string[]][]).map(([k, ws]) => [k, ws.map((w) => stem(normAr(w)))] as [string, string[]]);
const MOOD_WORDS: [string, string[]][] = ([
  ['حزين', ['حزين', 'حزينه', 'يبكي', 'مؤثر', 'مؤثره']],
  ['غامض', ['غامض', 'غامضه', 'غموض']],
  ['ملهم', ['ملهم', 'ملهمه', 'تحفيز', 'تحفيزي']],
  ['عميق', ['عميق', 'عميقه']],
  ['خفيف', ['خفيف', 'خفيفه', 'ممتع', 'ممتعه', 'مضحك', 'ساخر', 'ساخره']],
  ['فلسفي', ['فلسفي', 'فلسفيه']]
] as [string, string[]][]).map(([k, ws]) => [k, ws.map((w) => stem(normAr(w)))] as [string, string[]]);
const SHORT = new Set(['قصير', 'قصيره', 'صغير', 'خفيف', 'short'].map((w) => stem(normAr(w))));
const LONG = new Set(['طويل', 'طويله', 'long'].map((w) => stem(normAr(w))));

const cleanId = (s: string) => String(s || '').replace(/\(.*$/, '').trim();
const ratingOf = (s: string) => { const m = String(s).match(/\((\d)/); return m ? +m[1] : 0; };
// stable per-day tie-break so the same reader sees some variety day to day, but a test run is repeatable
function hash(s: string) { let h = 2166136261; for (const c of s) { h ^= c.codePointAt(0)!; h = Math.imul(h, 16777619) >>> 0; } return h; }

export function selectCandidates(cat: Catalog, inp: CandidateInput, limit = CANDIDATE_LIMIT, day = new Date().toISOString().slice(0, 10)): Pick {
  const byId = new Map(cat.W.map((w) => [w.id, w]));
  const read = (inp.read || []).map(cleanId), readSet = new Set(read);
  const loved = new Set((inp.read || []).filter((r) => ratingOf(r) >= 4).map(cleanId));
  const want = (inp.want || []).map(cleanId).filter((id) => byId.has(id));
  const nope = new Set((inp.nope || []).map(cleanId));
  const shown = (inp.shown || []).map(cleanId).filter((id) => byId.has(id));
  const likes = new Set(inp.likes || []);
  const lang = inp.lang === 'ar' || inp.lang === 'en' ? inp.lang : '';

  // the reader's own words; the latest message counts double
  const readerLines = inp.transcript.split('\n').filter((l) => l.startsWith('القارئ:')).map((l) => l.slice(7));
  const last = readerLines.at(-1) || '';
  const allText = normAr(readerLines.join(' '));
  const termW = new Map<string, number>();
  for (const [text, wgt] of [[readerLines.slice(0, -1).join(' '), 1], [last, 2]] as [string, number][])
    for (const t of words(text)) if (t.length >= 3 && !STOP.has(t)) termW.set(t, Math.max(termW.get(t) || 0, wgt));

  // categories and moods the words point at
  // a word from the catalogue's own section names points at a subcategory only when it belongs to exactly one
  // ("نبطي" → poet:شعر سعودي ونبطي); a word shared by several ("رواية") points at their section, or at nothing
  const owners = new Map<string, Set<string>>();
  const own = (w: string, target: string) => { if (w.length >= 4 && !STOP.has(w)) (owners.get(w) || owners.set(w, new Set()).get(w)!).add(target); };
  for (const [key, name, subs] of cat.CATS) {
    for (const w of words(name)) own(w, key);
    for (const sub of subs) for (const w of words(sub)) own(w, `${key}:${sub}`);
  }
  const subName = new Map<string, string>();
  for (const [w, set] of owners) {
    const keys = new Set([...set].map((x) => x.split(':')[0]));
    if (set.size === 1) subName.set(w, [...set][0]);
    else if (keys.size === 1) subName.set(w, [...keys][0]);
  }
  const wantCats = new Map<string, number>(), wantMoods = new Map<string, number>();
  let wantShort = 0, wantLong = 0;
  for (const [t, wgt] of termW) {
    for (const [k, ws] of SYN) if (ws.includes(t)) wantCats.set(k, Math.max(wantCats.get(k) || 0, wgt));
    const sn = subName.get(t); if (sn) wantCats.set(sn, Math.max(wantCats.get(sn) || 0, wgt));
    for (const [m, ws] of MOOD_WORDS) if (ws.includes(t)) wantMoods.set(m, Math.max(wantMoods.get(m) || 0, wgt));
    if (SHORT.has(t)) wantShort = wgt; if (LONG.has(t)) wantLong = wgt;
  }
  // words already read as a section, mood or length ("رواية", "حزينة", "قصيرة") don't also hunt for titles that
  // happen to contain them: "رواية حزينة قصيرة" wants sad short novels, not books with «الرواية» in the name
  const signal = new Set<string>();
  for (const [t] of termW) {
    if (SYN.some(([, ws]) => ws.includes(t)) || MOOD_WORDS.some(([, ws]) => ws.includes(t)) || SHORT.has(t) || LONG.has(t) || subName.has(t)) signal.add(t);
  }

  // taste from the reader's shelf: authors, subcategories and topics of what they loved or want
  const tasteAuthors = new Map<string, number>(), tasteSubs = new Map<string, number>(), tasteTopics = new Map<string, number>();
  const addTaste = (id: string, v: number) => { const w = byId.get(id); if (!w) return; tasteAuthors.set(w.ak, (tasteAuthors.get(w.ak) || 0) + v); for (const s of w.s) tasteSubs.set(s, (tasteSubs.get(s) || 0) + v); for (const t of w.th) tasteTopics.set(normAr(t), (tasteTopics.get(normAr(t)) || 0) + v); };
  for (const id of read) addTaste(id, loved.has(id) ? 1.5 : 0.6);
  for (const id of want) addTaste(id, 1);
  for (const id of nope) addTaste(id, -1);

  const featured = new Set(cat.FEATURED || []), picks = new Set(cat.PICKS?.ids || []);
  const langOk = (w: Work) => !lang || !!(w as any)[lang];
  const authorNames = (w: Work) => { const a = cat.AU[w.ak] || []; return [a[0], a[1], w.co].filter(Boolean).join(' '); };

  // must-include: what the reader is looking at or naming
  const must: string[] = [], reasons: Record<string, string> = {};
  const addMust = (id: string, why: string) => { if (byId.has(id) && !must.includes(id)) { must.push(id); reasons[id] = why; } };
  for (const id of inp.shelf || []) addMust(cleanId(id), 'shelf');
  if (inp.focus) addMust(cleanId(inp.focus), 'focus');

  // a title the reader wrote (whole title, at least 2 letters of signal) or an author they named
  const namedAuthors = new Set<string>();
  const lastNorm = normAr(last);
  for (const w of cat.W) {
    for (const t of [w.ar?.t, w.en?.t]) {
      if (!t) continue; const nt = normAr(t);
      if (nt.length >= 4 && (` ${allText} `).includes(` ${nt} `)) addMust(w.id, 'title');
    }
  }
  const authorToks = new Map<string, string[]>();
  for (const [key, a] of Object.entries(cat.AU)) {
    const toks = [...new Set([...words(a[0] || ''), ...words(a[1] || '')])].filter((t) => t.length >= 4 && !STOP.has(t));
    authorToks.set(key, toks);
    const full = [a[0], a[1]].filter(Boolean).map((n) => normAr(n!)).filter((n) => n.length >= 5);
    // full name anywhere, or a distinctive name word in the latest message
    if (full.some((n) => ` ${allText} `.includes(` ${n} `))) namedAuthors.add(key);
  }
  for (const [t] of termW) {
    if (t.length < 4) continue;
    const owners = [...authorToks].filter(([, toks]) => toks.includes(t)).map(([k]) => k);
    // a word shared by many authors ("محمد", "عبد") names nobody
    if (owners.length && owners.length <= 3) owners.forEach((k) => namedAuthors.add(k));
  }
  // books the reader named or is asking about steer the rest ("شي مثل ساق البامبو", "احكي لي عن رقم ٢")
  const anchors = must.filter((id) => reasons[id] === 'title' || reasons[id] === 'focus').map((id) => byId.get(id)!);
  const anchorSubs = new Set(anchors.flatMap((w) => w.s)), anchorAuthors = new Set(anchors.map((w) => w.ak));
  const anchorTopics = new Set(anchors.flatMap((w) => w.th.map(normAr))), anchorMoods = new Set(anchors.flatMap((w) => w.m));
  // "شي مثل الأمير الصغير": the named book steers by its sections and topics; its title words ("الصغير")
  // say nothing about what else to read, so they stop matching other titles
  for (const w of anchors) for (const t of [...words(`${w.ar?.t || ''} ${w.en?.t || ''}`), ...(authorToks.get(w.ak) || [])]) signal.add(t);
  let fromAuthors = 0;
  for (const w of cat.W) if (namedAuthors.has(w.ak) && fromAuthors < 40 && !nope.has(w.id)) { addMust(w.id, 'author'); fromAuthors++; }
  for (const id of want.slice(0, 10)) addMust(id, 'want');
  for (const id of shown.slice(-9)) addMust(id, 'shown');

  // score everything else
  const scored: { w: Work; s: number }[] = [];
  for (const w of cat.W) {
    if (must.includes(w.id) || readSet.has(w.id) || nope.has(w.id) || !langOk(w)) continue;
    let s = 0;
    const title = words(`${w.ar?.t || ''} ${w.en?.t || ''}`), auth = authorToks.get(w.ak) || [];
    const topics = w.th.map(normAr).join(' '), desc = normAr(w.d || '');
    for (const [t, wgt] of termW) {
      if (signal.has(t)) continue;
      if (title.includes(t)) s += 5 * wgt;
      if (auth.includes(t)) s += 4 * wgt;
      if (topics.includes(t)) s += 3 * wgt;
      if (t.length >= 4 && desc.includes(t)) s += 1 * wgt;
    }
    for (const [k, wgt] of wantCats) if (w.s.some((x) => x === k || x.startsWith(k + ':'))) s += (k.includes(':') ? 6 : 4) * wgt;
    for (const [m, wgt] of wantMoods) if (w.m.includes(m)) s += 2 * wgt;
    const pages = w.ar?.pages || w.en?.pages;
    if (wantShort && (pages ? pages < 250 : w.len === 'قصير')) s += 2 * wantShort;
    if (wantLong && (pages ? pages > 450 : w.len === 'طويل')) s += 2 * wantLong;
    // the reader's taste: same authors, subcategories and topics as what they loved or want
    // (weighed more when the reader asked for nothing specific: then taste is all there is to go on)
    const tw = wantCats.size || termW.size > 1 ? 1 : 1.8;
    s += tw * Math.min(3, (tasteAuthors.get(w.ak) || 0) * 1.2);
    s += tw * Math.min(4, w.s.reduce((a, x) => a + (tasteSubs.get(x) || 0), 0) * 0.6);
    s += tw * Math.min(2, w.th.reduce((a, x) => a + (tasteTopics.get(normAr(x)) || 0), 0) * 0.4);
    for (const l of likes) if (w.m.includes(l) || w.s.some((x) => x.startsWith(l + ':'))) s += 1;
    if (anchors.length) {
      if (anchorAuthors.has(w.ak)) s += 2;
      s += 3 * w.s.filter((x) => anchorSubs.has(x)).length;
      s += Math.min(3, 1.5 * w.th.filter((x) => anchorTopics.has(normAr(x))).length);
      s += w.m.filter((x) => anchorMoods.has(x)).length;
    }
    // quality signals the catalogue already has
    if (featured.has(w.id)) s += 1.5;
    if (picks.has(w.id)) s += 1;
    if (w.d) s += 0.6;
    if ((w.ar?.img || w.en?.img)) s += 0.3;
    s += (hash(w.id + day) % 1000) / 4000;   // < 0.25, only breaks ties
    scored.push({ w, s });
  }
  scored.sort((a, b) => b.s - a.s);

  // fill: best matches first, no author more than 6 times; then make sure every section of the
  // catalogue is represented (so a broad or changed request still has something to work with)
  const out: Work[] = must.map((id) => byId.get(id)!);
  const taken = new Set(must), perAuthor = new Map<string, number>();
  for (const w of out) perAuthor.set(w.ak, (perAuthor.get(w.ak) || 0) + 1);
  const room = Math.max(0, limit - out.length);
  const diversity = Math.min(room, Math.round(limit * 0.2));
  const take = (w: Work) => { taken.add(w.id); out.push(w); perAuthor.set(w.ak, (perAuthor.get(w.ak) || 0) + 1); };
  for (const { w } of scored) {
    if (out.length >= limit - diversity) break;
    if (taken.has(w.id) || (perAuthor.get(w.ak) || 0) >= 6) continue;
    take(w);
  }
  const keys = cat.CATS.map((c) => c[0]);
  for (let round = 0; out.length < limit && round < 6; round++) {
    let added = false;
    for (const k of keys) {
      if (out.length >= limit) break;
      const next = scored.find(({ w }) => !taken.has(w.id) && w.s.some((x) => x.startsWith(k + ':')) && (perAuthor.get(w.ak) || 0) < 6);
      if (next) { take(next.w); added = true; }
    }
    if (!added) break;
  }
  for (const { w } of scored) { if (out.length >= limit) break; if (!taken.has(w.id)) take(w); }
  const named = must.some((id) => reasons[id] === 'title') || namedAuthors.size > 0;
  // clear enough to recommend without asking: a book or author named, or two things said (section + mood/length, ...)
  const clear = named || [wantCats.size > 0, wantMoods.size > 0, !!(wantShort || wantLong)].filter(Boolean).length >= 2;
  const hasSignal = must.some((id) => reasons[id] !== 'shelf') || wantCats.size > 0 || wantMoods.size > 0 || !!wantShort || !!wantLong || namedAuthors.size > 0;
  return { works: out.slice(0, Math.max(limit, must.length)), must: must.length, reasons, signal: hasSignal, clear };
}
