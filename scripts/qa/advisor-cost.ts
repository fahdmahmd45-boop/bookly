// Cheaper reading partner: the same 12 conversations answered three ways, side by side.
//   A = today (gpt-6.1-terra, 120 books, full descriptions, catalogue on every message)
//   B = lite + gpt-5.4-nano   C = lite + gpt-5.4-mini
// Prints each answer, whether its picks are real catalogue books, tokens, cost and time. Costs ~$0.3.
import { buildAdvisorPrompt, LITE } from '../../lib/advisor-prompt';
import { aiText } from '../../lib/ai';
import { costUSD } from '../../lib/ai-usage';
import { normAr } from '../../lib/candidates';
import type { Catalog, Work } from '../../lib/catalog';

const URL_ = process.env.CATALOG_URL || 'https://readbookly.vercel.app/api/catalog';
const parse = (t: string) => { const a = t.indexOf('{'), b = t.lastIndexOf('}'); try { return JSON.parse(t.slice(a, b + 1)); } catch { return null; } };

async function main() {
  const cat: Catalog = await (await fetch(URL_)).json(); (cat as any).source = 'eval';
  const byId = new Map(cat.W.map((w) => [w.id, w]));
  const title = (w?: Work) => (w ? w.ar?.t || w.en?.t || w.id : '?');
  const au = new Map<string, number>(); for (const w of cat.W) au.set(w.ak, (au.get(w.ak) || 0) + 1);
  const bigAr = [...au].filter(([k]) => /[؀-ۿ]/.test(cat.AU[k]?.[0] || '')).sort((a, b) => b[1] - a[1])[0][0];
  const liked = cat.W.filter((w) => w.ar && w.d && w.s.includes('lit:رواية عربية'))[7];
  const novels = cat.W.filter((w) => w.s.includes('lit:رواية عربية') && w.ar).slice(0, 5).map((w) => w.id + '(5★)');
  const R = (...l: string[]) => l.map((x, i) => (i % 2 ? 'المستشار: ' : 'القارئ: ') + x).join('\n');
  const convs: { name: string; body: any }[] = [
    { name: 'هلا', body: { transcript: R('هلا') } },
    { name: 'هلا ← موضوع معيّن ← التاريخ', body: { transcript: R('هلا', 'هلا والله! وش يشدك هالأيام؟', 'كتاب عن موضوع معيّن', 'أكيد! وش الموضوع اللي في بالك؟', 'التاريخ') } },
    { name: 'رواية رعب', body: { transcript: R('أبي رواية رعب') } },
    { name: 'رواية حزينة قصيرة', body: { transcript: R('رواية حزينة قصيرة') } },
    { name: `شي مثل ${title(liked)}`, body: { transcript: R(`أبي شي مثل ${title(liked)}`) } },
    { name: `كاتب: ${cat.AU[bigAr][0]}`, body: { transcript: R(`عندك كتب لـ${cat.AU[bigAr][0]}؟`) } },
    { name: 'رشّح لي أي شي', body: { transcript: R('رشح لي أي شي') } },
    { name: 'تطوير ذات وإدارة', body: { transcript: R('أبي أطوّر نفسي في الإدارة والقيادة') } },
    { name: 'شعر نبطي', body: { transcript: R('ودي بديوان شعر نبطي') } },
    { name: 'كتاب خفيف للسفر', body: { transcript: R('أبي كتاب خفيف أقراه في السفر') } },
    { name: 'سياسة الخليج', body: { transcript: R('أبي أفهم سياسة الخليج') } },
    { name: 'وش تنصحني (عنده ٥ روايات)', body: { transcript: R('وش تنصحني أقرا بعدين؟'), read: novels } }
  ];
  const only = (process.env.CFG || '').split(',').filter(Boolean);
  const cfgs0 = [
    { key: 'A', label: 'الحالي (terra)', model: 'gpt-6.1-terra', lite: null as any },
    { key: 'B', label: 'الخفيف + nano', model: 'gpt-5.4-nano', lite: LITE },
    { key: 'C', label: 'الخفيف + mini', model: 'gpt-5.4-mini', lite: LITE }
  ];
  const cfgs = only.length ? cfgs0.filter((c) => only.includes(c.key)) : cfgs0;
  const tot: Record<string, { cost: number; ms: number; inp: number; out: number; bad: number; noJson: number; recs: number; noCat: number }> = {};
  for (const c of cfgs) tot[c.key] = { cost: 0, ms: 0, inp: 0, out: 0, bad: 0, noJson: 0, recs: 0, noCat: 0 };
  for (const cv of convs) {
    console.log(`\n=== ${cv.name}`);
    for (const c of cfgs) {
      const built = buildAdvisorPrompt(cat, { lang: 'ar', ...cv.body }, { lite: c.lite })!;
      const meta: any = {}; let text = '';
      try { text = await aiText({ system: built.system, user: built.user, maxTokens: 3000, fn: 'eval', model: c.model, meta, timeoutMs: 60_000 }); }
      catch (e: any) { console.log(`  [${c.key}] FAILED ${e.status || ''} ${String(e.body || e).slice(0, 120)}`); continue; }
      const o = parse(text); const t = tot[c.key];
      const cost = costUSD(c.model, meta.usage) || 0;
      t.cost += cost; t.ms += meta.ms; t.inp += meta.usage.input; t.out += meta.usage.output; if (built.noCat) t.noCat++;
      if (!o) { t.noJson++; console.log(`  [${c.key}] ${c.label}: NO JSON · ${text.slice(0, 100)}`); continue; }
      const recs = (o.recs || []).map((r: any) => (typeof r === 'string' ? r : r && r.id)).filter(Boolean);
      const bad = recs.filter((id: string) => !byId.has(id)); t.bad += bad.length; t.recs += recs.length;
      console.log(`  [${c.key}] ${c.label}${built.noCat ? ' (بدون فهرس)' : ` (${built.candidates} كتاب)`} · in ${meta.usage.input} (cached ${meta.usage.cached}) out ${meta.usage.output} (reasoning ${meta.usage.reasoning}) · $${cost.toFixed(5)} · ${(meta.ms / 1000).toFixed(1)}s`);
      console.log(`      يقول: ${String(o.say || '').replace(/\s+/g, ' ').slice(0, 160)}`);
      if (recs.length) console.log(`      يرشّح: ${recs.map((id: string) => byId.has(id) ? title(byId.get(id)) : `«${id}» غير موجود`).join(' · ')}`);
      if (o.options?.length) console.log(`      خيارات: ${o.options.slice(0, 4).join(' | ')}`);
    }
  }
  console.log('\n=== المجموع (12 محادثة)');
  for (const c of cfgs) { const t = tot[c.key]; console.log(`  [${c.key}] ${c.label}: $${t.cost.toFixed(4)} ($${(t.cost / convs.length).toFixed(5)}/رسالة) · in ${t.inp} out ${t.out} · متوسط ${(t.ms / convs.length / 1000).toFixed(1)}s · ترشيحات ${t.recs} (غير موجودة ${t.bad}) · بدون JSON ${t.noJson} · رسائل بدون فهرس ${t.noCat}`); }
}
main().catch((e) => { console.error(e); process.exit(1); });
