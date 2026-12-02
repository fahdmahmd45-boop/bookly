// Reading partner evaluation: the new candidate selection against the old full-catalogue prompt.
//   npx tsx scripts/qa/advisor-eval.ts            → selection checks + token counts (free, no API calls)
//   AB=1 npx tsx scripts/qa/advisor-eval.ts       → also asks OpenAI with both prompts (costs money) and
//                                                    compares the recommendations and the billed tokens
import { buildAdvisorPrompt } from '../../lib/advisor-prompt';
import { selectCandidates, normAr } from '../../lib/candidates';
import type { Catalog, Work } from '../../lib/catalog';
import { getEncoding } from 'js-tiktoken';

const enc = getEncoding('o200k_base');
const T = (s: string) => enc.encode(s).length;
const URL_ = process.env.CATALOG_URL || 'https://readbookly.vercel.app/api/catalog';

const out: string[] = [];
const say = (...a: unknown[]) => { const l = a.map(String).join(' '); out.push(l); console.log(l); };
let fails = 0;
const check = (ok: boolean, what: string) => { if (!ok) fails++; say(ok ? '  PASS' : '  FAIL', what); };

async function main() {
  let cat: Catalog;
  if (process.env.CATALOG_FILE) cat = JSON.parse(await (await import('node:fs/promises')).readFile(process.env.CATALOG_FILE, 'utf8'));
  else { const r = await fetch(URL_); cat = await r.json(); }
  (cat as any).source = 'eval';
  say(`catalogue: ${cat.W.length} books, ${Object.keys(cat.AU).length} authors`);
  const byId = new Map(cat.W.map((w) => [w.id, w]));
  const arT = (w: Work) => w.ar?.t || w.en?.t || w.id;
  const subsOf = (w: Work) => w.s;

  // concrete picks from the real catalogue
  const authorCount = new Map<string, number>(); for (const w of cat.W) authorCount.set(w.ak, (authorCount.get(w.ak) || 0) + 1);
  const bigAuthors = [...authorCount].filter(([k]) => (cat.AU[k]?.[0] || '').match(/[؀-ۿ]/)).sort((a, b) => b[1] - a[1]);
  const [author1] = bigAuthors[0]; const [author2] = bigAuthors[3] || bigAuthors[1];
  const twoWord = cat.W.filter((w) => w.ar && normAr(w.ar.t).split(' ').length >= 2 && w.d);
  const titled = twoWord[Math.floor(twoWord.length / 3)], liked = twoWord[Math.floor(twoWord.length / 2)];
  const arNovels = cat.W.filter((w) => w.s.includes('lit:رواية عربية') && w.ar);
  const profileRead = arNovels.slice(0, 5).map((w) => w.id + '(5★)');
  const nopeIds = arNovels.slice(5, 8).map((w) => w.id);
  const shelfIds = cat.W.filter((w) => w.s.includes('fic:جريمة وغموض')).slice(0, 3).map((w) => w.id);

  type Sc = { name: string; body: any; checks: (pick: Work[], must: number) => void };
  const R = (...lines: string[]) => lines.map((l, i) => (i % 2 ? 'المستشار: ' : 'القارئ: ') + l).join('\n');
  const share = (pick: Work[], pred: (w: Work) => boolean, skip = 0, n = 30) => { const p = pick.slice(skip, skip + n); return p.filter(pred).length / Math.max(1, p.length); };
  const avail = (pred: (w: Work) => boolean) => cat.W.filter(pred).length;
  const scenarios: Sc[] = [
    { name: `كاتب بالاسم: ${cat.AU[author1][0]}`, body: { transcript: R(`أبي شي لـ${cat.AU[author1][0]}`) },
      checks: (p) => { const all = cat.W.filter((w) => w.ak === author1); check(all.every((w) => p.some((x) => x.id === w.id)) || p.filter((x) => x.ak === author1).length >= 40, `كل كتب الكاتب داخلة (${all.length})`); } },
    { name: `كاتب بجزء من الاسم: ${cat.AU[author2][0]}`, body: { transcript: R(`عندك كتب ${cat.AU[author2][0].split(' ').slice(-1)[0]}؟`) },
      checks: (p) => { const all = cat.W.filter((w) => w.ak === author2); check(all.filter((w) => p.some((x) => x.id === w.id)).length >= Math.min(all.length, 5), `كتب الكاتب داخلة بالاسم الأخير (${all.length})`); } },
    { name: `كتاب بالعنوان: ${arT(titled)}`, body: { transcript: R(`وش رأيك في «${arT(titled)}»؟`) },
      checks: (p) => check(p.some((x) => x.id === titled.id), 'الكتاب المذكور داخل') },
    { name: `شي يشبه: ${arT(liked)}`, body: { transcript: R(`أبي شي مثل ${arT(liked)}`) },
      checks: (p, m) => { check(p.some((x) => x.id === liked.id), 'الكتاب نفسه داخل'); const a = avail((w) => w.id !== liked.id && w.s.some((s) => liked.s.includes(s))); const n = Math.min(30, a); const sh = share(p, (w) => w.s.some((s) => liked.s.includes(s)), m, n); check(sh >= 0.6, `أول ${n} بعد الإلزامي يشاركونه التصنيف: ${Math.round(sh * 100)}٪ (المتوفر ${a})`); } },
    { name: 'رواية رعب', body: { transcript: R('أبي رواية رعب') },
      checks: (p, m) => { const a = avail((w) => w.s.includes('fic:رعب')); const sh = share(p, (w) => w.s.includes('fic:رعب'), m, Math.min(30, a)); check(sh >= 0.8, `أول ${Math.min(30, a)} رعب: ${Math.round(sh * 100)}٪ (المتوفر ${a})`); } },
    { name: 'شعر نبطي', body: { transcript: R('ودي بديوان شعر نبطي') },
      checks: (p, m) => { const a = avail((w) => w.s.includes('poet:شعر سعودي ونبطي')); const n = Math.min(20, a); const sh = share(p, (w) => w.s.includes('poet:شعر سعودي ونبطي'), m, n); check(sh >= 0.8, `أول ${n} نبطي: ${Math.round(sh * 100)}٪ (المتوفر ${a})`); } },
    { name: 'سياسة الخليج', body: { transcript: R('أبي أفهم سياسة الخليج') },
      checks: (p, m) => { const a = avail((w) => w.s.includes('pol:سياسة الخليج')); const n = Math.min(20, a); const sh = share(p, (w) => w.s.includes('pol:سياسة الخليج'), m, n); check(sh >= 0.7, `أول ${n} سياسة الخليج: ${Math.round(sh * 100)}٪ (المتوفر ${a})`); } },
    { name: 'رواية حزينة قصيرة', body: { transcript: R('رواية حزينة قصيرة') },
      checks: (p, m) => { const a = avail((w) => w.s.some((s) => s.startsWith('lit:')) && w.m.includes('حزين')); const n = Math.min(20, a); const sh = share(p, (w) => w.s.some((s) => s.startsWith('lit:')) && w.m.includes('حزين'), m, n); check(sh >= 0.6, `أول ${n} روايات حزينة: ${Math.round(sh * 100)}٪ (المتوفر ${a})`); } },
    { name: 'فاجئني مع ملف قراءة', body: { transcript: R('فاجئني'), read: profileRead, nope: nopeIds },
      checks: (p) => { check(!p.some((x) => profileRead.map((r) => r.replace(/\(.*/, '')).includes(x.id)), 'ما فيه كتاب مقروء'); check(!p.some((x) => nopeIds.includes(x.id)), 'ما فيه كتاب مرفوض'); const readSet = new Set(profileRead.map((r) => r.replace(/\(.*/, ''))); const a = avail((w) => w.s.includes('lit:رواية عربية') && !readSet.has(w.id) && !nopeIds.includes(w.id)); const n = Math.min(40, a); const sh = share(p, (w) => w.s.includes('lit:رواية عربية'), 0, n); check(sh >= 0.5, `ذوقه حاضر: ${Math.round(sh * 100)}٪ من أول ${n} روايات عربية (المتوفر ${a})`); const cats = new Set(p.flatMap((w) => w.s.map((s) => s.split(':')[0]))); check(cats.size >= Math.min(10, cat.CATS.length), `تنوّع: ${cats.size} قسم`); } },
    { name: 'إنجليزي فقط', body: { transcript: R('I want a fantasy novel'), lang: 'en' },
      checks: (p, m) => { check(p.slice(m).every((w) => !!w.en), 'كل المرشحين لهم نسخة إنجليزية'); const a = avail((w) => w.s.includes('fic:فانتازيا') && !!w.en); const n = Math.min(20, a); const sh = share(p, (w) => w.s.includes('fic:فانتازيا'), m, n); check(sh >= 0.6, `أول ${n} فانتازيا: ${Math.round(sh * 100)}٪ (المتوفر ${a})`); } },
    { name: 'رف + كتاب مسؤول عنه', body: { transcript: R('رشح لي شي غامض', 'هذي ثلاثة', 'احكي لي عن الكتاب رقم ٢'), shelf: shelfIds.map((id) => ({ id, open: false })), focus: shelfIds[1], shown: shelfIds },
      checks: (p) => check(shelfIds.every((id) => p.some((x) => x.id === id)), 'كتب الرف والكتاب المسؤول عنه داخلة') },
    { name: 'تغيّر الطلب بالمحادثة', body: { transcript: R('أبي رواية', 'عربية ولا مترجمة؟', 'لا، خلها كتاب تاريخ عن الأندلس') },
      checks: (p, m) => { const a = avail((w) => w.s.some((s) => s.startsWith('hist:'))); const n = Math.min(20, a); const sh = share(p, (w) => w.s.some((s) => s.startsWith('hist:')), m, n); check(sh >= 0.5, `آخر طلب (تاريخ) يغلب: ${Math.round(sh * 100)}٪ من أول ${n} (المتوفر ${a})`); } }
  ];

  const rows: any[] = [];
  for (const sc of scenarios) {
    say(`\n■ ${sc.name}`);
    const fullP = buildAdvisorPrompt(cat, sc.body, { full: true })!;
    const newP = buildAdvisorPrompt(cat, sc.body)!;
    const pick = selectCandidates(cat, { transcript: sc.body.transcript, read: sc.body.read, want: sc.body.want, nope: sc.body.nope, likes: sc.body.likes, shown: sc.body.shown, shelf: (sc.body.shelf || []).map((x: any) => x.id), focus: sc.body.focus, lang: sc.body.lang });
    const tf = T(fullP.system.join('\n\n') + fullP.user), tn = T(newP.system.join('\n\n') + newP.user);
    say(`  tokens: ${tf} → ${tn} (−${Math.round((1 - tn / tf) * 100)}٪) · مرشحين ${pick.works.length}، منهم ${pick.must} إلزامي`);
    say(`  أول ٨: ${pick.works.slice(pick.must, pick.must + 8).map(arT).join(' · ')}`);
    sc.checks(pick.works, pick.must);
    rows.push({ name: sc.name, body: sc.body, fullP, newP, tf, tn });
  }

  if (process.env.AB === '1' && process.env.OPENAI_API_KEY) {
    say('\n===== A/B مع OpenAI (نفس الموديل والإعدادات) =====');
    const model = process.env.OPENAI_MODEL || 'gpt-6.1-terra';
    const call = async (p: { system: string[]; user: string }) => {
      const body: any = { model, instructions: p.system.join('\n\n'), input: p.user, max_output_tokens: 5000, reasoning: { effort: 'low' } };
      let r = await fetch('https://api.openai.com/v1/responses', { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${process.env.OPENAI_API_KEY}` }, body: JSON.stringify(body) });
      if (r.status === 400) { const t = await r.text(); if (/reasoning/i.test(t)) { delete body.reasoning; r = await fetch('https://api.openai.com/v1/responses', { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${process.env.OPENAI_API_KEY}` }, body: JSON.stringify(body) }); } else return { err: t.slice(0, 200) }; }
      const t0 = Date.now(); const j: any = await r.json(); const ms = Date.now() - t0;
      const text = typeof j.output_text === 'string' ? j.output_text : (j.output || []).flatMap((o: any) => o.content || []).filter((c: any) => c.type === 'output_text').map((c: any) => c.text).join('');
      let o: any = {}; try { o = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)); } catch {}
      return { usage: j.usage, recs: (o.recs || []).map((x: any) => x.id), say: String(o.say || '').slice(0, 160), ms };
    };
    const ab = rows.filter((r) => !/رف/.test(r.name)).slice(0, Number(process.env.AB_N || 8));
    let sumF = 0, sumN = 0;
    for (const r of ab) {
      const [a, b] = await Promise.all([call(r.fullP), call(r.newP)]);
      const show = (x: any) => x.err ? 'خطأ ' + x.err : `${(x.recs || []).map((id: string) => byId.has(id) ? arT(byId.get(id)!) : '⚠️' + id).join(' · ') || '(سؤال، بدون ترشيح)'} | in ${x.usage?.input_tokens} (cached ${x.usage?.input_tokens_details?.cached_tokens ?? '?'}) out ${x.usage?.output_tokens} (reasoning ${x.usage?.output_tokens_details?.reasoning_tokens ?? '?'})`;
      say(`\n■ ${r.name}\n  قديم: ${show(a)}\n  جديد: ${show(b)}\n  رد الجديد: ${b.say || ''}`);
      const bad = (b.recs || []).filter((id: string) => !byId.has(id));
      check(bad.length === 0, 'كل ترشيحات الجديد موجودة في الفهرس');
      const readIds = (r.body.read || []).map((x: string) => x.replace(/\(.*/, ''));
      check(!(b.recs || []).some((id: string) => readIds.includes(id) || (r.body.nope || []).includes(id)), 'ما رشّح مقروء أو مرفوض');
      sumF += a.usage?.input_tokens || 0; sumN += b.usage?.input_tokens || 0;
    }
    say(`\nمجموع input_tokens المفوترة: قديم ${sumF} → جديد ${sumN} (−${sumF ? Math.round((1 - sumN / sumF) * 100) : 0}٪)`);
  }

  say(`\nالنتيجة: ${fails ? fails + ' فحص فشل' : 'كل الفحوصات نجحت'}`);
  await (await import('node:fs/promises')).writeFile('advisor-eval.txt', out.join('\n'));
  process.exit(fails ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(1); });
