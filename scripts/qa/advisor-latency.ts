// Times the reading partner end to end on one real conversation, through the same code the site uses
// (buildAdvisorPrompt + aiText, retries included). Costs a few cents. Needs OPENAI_API_KEY.
//   N=4 npx tsx scripts/qa/advisor-latency.ts
import { buildAdvisorPrompt } from '../../lib/advisor-prompt';
import { aiText } from '../../lib/ai';
import { getEncoding } from 'js-tiktoken';

const enc = getEncoding('o200k_base');
const URL_ = process.env.CATALOG_URL || 'https://readbookly.vercel.app/api/catalog';
const transcript = [
  'المستشار: هلا! عن وش حاب تقرا؟ قل لي موضوع يشغلك، أو كتاب عجبك، أو حتى مزاجك الحين.',
  'القارئ: هلا',
  'المستشار: هلا والله! وش يشدك هالأيام؟ رواية، فكر، تاريخ، أو شي خفيف؟',
  'القارئ: كتاب عن موضوع معيّن',
  'المستشار: أكيد! وش الموضوع اللي في بالك؟',
  'القارئ: التاريخ'
].join('\n');

async function main() {
  const t0 = Date.now(); const cat = await (await fetch(URL_)).json(); (cat as any).source = 'eval';
  console.log(`catalogue ${cat.W.length} books, fetched in ${Date.now() - t0}ms`);
  const built = buildAdvisorPrompt(cat, { transcript, read: [], want: [], nope: [], likes: [], shown: [], lang: 'ar' });
  if (!built) throw new Error('empty prompt');
  console.log(`prompt ≈ ${enc.encode(built.system.join('\n\n') + built.user).length} tokens, ${built.candidates?.length ?? '?'} candidates`);
  const n = Number(process.env.N || 4); const times: number[] = []; let fails = 0;
  for (let i = 0; i < n; i++) {
    const s = Date.now();
    try {
      const text = await aiText({ system: built.system, user: built.user, maxTokens: 3000 });
      const ms = Date.now() - s; times.push(ms);
      let o: any = {}; try { o = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)); } catch {}
      console.log(`#${i + 1} ${ms}ms  json=${o.say ? 'yes' : 'NO'}  recs=${(o.recs || []).length}  say: ${String(o.say || text).slice(0, 140)}`);
    } catch (e: any) { fails++; console.log(`#${i + 1} FAILED after ${Date.now() - s}ms: ${e.status ?? ''} ${String(e.body ?? e).slice(0, 160)}`); }
  }
  times.sort((a, b) => a - b);
  console.log(`\nok ${times.length}/${n}  min ${times[0]}ms  median ${times[Math.floor(times.length / 2)]}ms  max ${times[times.length - 1]}ms`);
  process.exit(fails ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(1); });
