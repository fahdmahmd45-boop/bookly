// OpenAI side of the importer's model calls (Responses API). Used when OPENAI_API_KEY is set;
// otherwise each script keeps calling Claude as before.
import { sleep } from './lib.mjs';

export const useOpenAI = () => !!process.env.OPENAI_API_KEY;
const MODEL = process.env.OPENAI_MODEL || 'gpt-6.1-terra';

// parts: [{text}] or [{image:{type,data}}]; returns the parsed JSON object the model wrote.
export async function openaiJSON(parts, { web = false, maxTokens = 8000, model = MODEL } = {}) {
  const content = parts.map((p) => (p.image ? { type: 'input_image', image_url: `data:${p.image.type};base64,${p.image.data}` } : { type: 'input_text', text: p.text }));
  content.push({ type: 'input_text', text: 'Answer with one JSON object only, no other text.' });
  const body = { model, input: [{ role: 'user', content }], max_output_tokens: maxTokens + 4000, reasoning: { effort: web ? 'medium' : 'low' } };
  if (web) body.tools = [{ type: 'web_search' }];   // web search can't run with JSON mode: the JSON is read out of the text
  else body.text = { format: { type: 'json_object' } };
  for (let t = 0; t < 5; t++) {
    const r = await fetch('https://api.openai.com/v1/responses', {
      method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${process.env.OPENAI_API_KEY}` }, body: JSON.stringify(body)
    });
    if (r.status === 429 || r.status >= 500) { await sleep(8000 * (t + 1)); continue; }
    if (r.status === 400) { const e = await r.text(); if (/reasoning/i.test(e) && body.reasoning) { delete body.reasoning; continue; } throw new Error(`openai 400: ${e.slice(0, 300)}`); }
    if (!r.ok) throw new Error(`openai ${r.status}: ${(await r.text()).slice(0, 300)}`);
    const j = await r.json();
    const text = typeof j.output_text === 'string' ? j.output_text : (j.output || []).flatMap((o) => o.content || []).filter((c) => c.type === 'output_text').map((c) => c.text).join('');
    const a = text.indexOf('{'), b = text.lastIndexOf('}');
    if (a < 0 || b <= a) throw new Error(`openai: no JSON (${j.status || ''} ${j.incomplete_details?.reason || ''})`);
    return JSON.parse(text.slice(a, b + 1));
  }
  throw new Error('openai busy');
}
