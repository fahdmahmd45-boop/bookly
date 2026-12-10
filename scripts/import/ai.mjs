// OpenAI side of the importer's model calls (Responses API). Used when OPENAI_API_KEY is set;
// otherwise each script keeps calling Claude as before.
import { sleep, db } from './lib.mjs';

// Phase 3: each call is written to ai_usage (fn = what it was for). Same prices as lib/ai-usage.ts:
// gpt-6.1-terra $1 / $0.05 cached / $5 output per 1M tokens (output includes reasoning); web search $10 per 1,000.
const PRICES = { 'gpt-6.1-terra': { input: 1, cached: 0.05, output: 5 } };
function usageOf(j) {
  const u = j?.usage || {};
  return { input: u.input_tokens || 0, cached: u.input_tokens_details?.cached_tokens || 0, output: u.output_tokens || 0,
    reasoning: u.output_tokens_details?.reasoning_tokens || 0, web: (j?.output || []).filter((o) => o?.type === 'web_search_call').length };
}
function cost(model, u) {
  const p = PRICES[model]; if (!p) return null;
  return +((((u.input - u.cached) * p.input + u.cached * p.cached + u.output * p.output) / 1e6) + u.web * 0.01).toFixed(6);
}
async function logUsage(row) {
  try {
    await db('ai_usage', { method: 'POST', prefer: 'return=minimal', body: {
      fn: row.fn, model: row.model, source: 'import', input_tokens: row.u.input, cached_tokens: row.u.cached, output_tokens: row.u.output,
      reasoning_tokens: row.u.reasoning, web_searches: row.u.web, cost_usd: cost(row.model, row.u), ok: row.ok, status: row.status, tries: row.tries, ms: row.ms } });
  } catch (e) { console.warn('ai_usage log failed:', e.message); }   // logging never stops an import
}
const NOU = { input: 0, cached: 0, output: 0, reasoning: 0, web: 0 };

export const useOpenAI = () => !!process.env.OPENAI_API_KEY;
const MODEL = process.env.OPENAI_MODEL || 'gpt-6.1-terra';

// parts: [{text}] or [{image:{type,data}}]; returns the parsed JSON object the model wrote.
// pad: room left for the model's own reasoning on top of the answer (callers that want a hard cap pass a small one)
export async function openaiJSON(parts, { web = false, maxTokens = 8000, model = MODEL, fn = 'import', pad = 4000 } = {}) {
  const t0 = Date.now(); let tries = 0, last = 503, lastMsg = '';
  const content = parts.map((p) => (p.image ? { type: 'input_image', image_url: `data:${p.image.type};base64,${p.image.data}` } : { type: 'input_text', text: p.text }));
  content.push({ type: 'input_text', text: 'Answer with one JSON object only, no other text.' });
  const body = { model, input: [{ role: 'user', content }], max_output_tokens: maxTokens + pad, reasoning: { effort: web ? 'medium' : 'low' } };
  if (web) body.tools = [{ type: 'web_search' }];   // web search can't run with JSON mode: the JSON is read out of the text
  else body.text = { format: { type: 'json_object' } };
  for (let t = 0; t < 5; t++) {
    tries++;
    const r = await fetch('https://api.openai.com/v1/responses', {
      method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${process.env.OPENAI_API_KEY}` }, body: JSON.stringify(body)
    });
    if (r.status === 429 || r.status >= 500) {
      last = r.status; lastMsg = (await r.text().catch(() => '')).slice(0, 200);
      // an empty balance answers 429 too, but waiting won't fix it: stop and say so
      if (/insufficient_quota|billing|exceeded your current quota/i.test(lastMsg)) { await logUsage({ fn, model, u: NOU, ok: false, status: r.status, tries, ms: Date.now() - t0 }); throw new Error(`openai ${r.status} out of credit: ${lastMsg}`); }
      await sleep(8000 * (t + 1)); continue;
    }
    if (r.status === 400) { const e = await r.text(); if (/reasoning/i.test(e) && body.reasoning) { delete body.reasoning; continue; } await logUsage({ fn, model, u: NOU, ok: false, status: 400, tries, ms: Date.now() - t0 }); throw new Error(`openai 400: ${e.slice(0, 300)}`); }
    if (!r.ok) { await logUsage({ fn, model, u: NOU, ok: false, status: r.status, tries, ms: Date.now() - t0 }); throw new Error(`openai ${r.status}: ${(await r.text()).slice(0, 300)}`); }
    const j = await r.json();
    const text0 = typeof j.output_text === 'string' ? j.output_text : '';
    await logUsage({ fn, model, u: usageOf(j), ok: j.status !== 'incomplete' || !!text0, status: 200, tries, ms: Date.now() - t0 });
    const text = typeof j.output_text === 'string' ? j.output_text : (j.output || []).flatMap((o) => o.content || []).filter((c) => c.type === 'output_text').map((c) => c.text).join('');
    const a = text.indexOf('{'), b = text.lastIndexOf('}');
    if (a < 0 || b <= a) throw new Error(`openai: no JSON (${j.status || ''} ${j.incomplete_details?.reason || ''})`);
    return JSON.parse(text.slice(a, b + 1));
  }
  await logUsage({ fn, model, u: NOU, ok: false, status: last, tries, ms: Date.now() - t0 });   // the real last status, not always 503
  throw new Error(`openai busy (${last}): ${lastMsg}`);
}
