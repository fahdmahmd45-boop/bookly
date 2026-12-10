// One door to the language model for the site's server routes.
// OPENAI_API_KEY set → OpenAI (Responses API); otherwise ANTHROPIC_API_KEY → Claude.
// Both return the model's plain text; callers parse their own JSON as before.
// Every call is logged to ai_usage (lib/ai-usage.ts) under the caller's `fn` name.
import { logAI, openaiUsage, type Usage } from '@/lib/ai-usage';

const OPENAI_DEFAULT = process.env.OPENAI_MODEL || 'gpt-6.1-terra';
const ANTHROPIC_MODEL = process.env.ANTHROPIC_MODEL || 'claude-haiku-5-5';

export const aiReady = () => !!(process.env.OPENAI_API_KEY || process.env.ANTHROPIC_API_KEY);
export const aiProvider = () => (process.env.OPENAI_API_KEY ? 'openai' : process.env.ANTHROPIC_API_KEY ? 'anthropic' : null);

// down: the provider can't answer until someone acts (no credit left, key refused). Waiting and retrying won't help.
export class AIError extends Error { constructor(public status: number, public body: string, public down = false) { super(`ai ${status}`); } }
const NO_CREDIT = /insufficient_quota|billing|exceeded your current quota/i;

// OpenAI sometimes answers 503 "server_is_overloaded" (or 429/5xx) for a few seconds: those are retried
// with a short pause, as long as the whole call still fits in its time budget. Any other error fails at once.
const RETRY = new Set([429, 500, 502, 503, 504]);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// model: an OpenAI model for this call (else OPENAI_MODEL); meta: filled with the call's model and usage (for tests)
export async function aiText(opts: { system: string[]; user: string; maxTokens: number; timeoutMs?: number; fn?: string; userId?: string | null; model?: string; meta?: { model?: string; usage?: Usage; ms?: number } }): Promise<string> {
  const OPENAI_MODEL = opts.model || OPENAI_DEFAULT;
  const t0 = Date.now(), fn = opts.fn || 'other';
  let tries = 0;
  const fail = (model: string, e: AIError) => { logAI({ fn, model, user_id: opts.userId, ok: false, status: e.status, tries, ms: Date.now() - t0 }); return e; };
  const budget = opts.timeoutMs ?? 28_000;
  const deadline = Date.now() + budget;
  const signal = AbortSignal.timeout(budget);
  let down: AIError | null = null;   // OpenAI is out of credit or refused the key: Claude answers instead when its key is set
  if (process.env.OPENAI_API_KEY) {
    // reasoning models spend output tokens on thinking first: keep it light and leave room for the answer
    const call = (extra: Record<string, unknown>) => fetch('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
      // the catalogue sits first in the instructions, so OpenAI's automatic prompt caching reuses it between messages
      body: JSON.stringify({ model: OPENAI_MODEL, instructions: opts.system.join('\n\n'), input: opts.user, max_output_tokens: opts.maxTokens + 2000, ...extra }),
      signal
    });
    let extra: Record<string, unknown> = { reasoning: { effort: 'low' } };
    for (let attempt = 0; ; attempt++) {
      let r: Response;
      tries++;
      try { r = await call(extra); }
      catch (e: any) { if (e?.name === 'TimeoutError' || e?.name === 'AbortError') throw fail(OPENAI_MODEL, new AIError(504, 'timeout')); throw e; }
      if (r.status === 400 && extra.reasoning) {
        const t = await r.text();
        if (/reasoning/i.test(t)) { extra = {}; attempt--; continue; }
        throw fail(OPENAI_MODEL, new AIError(400, t.slice(0, 500)));
      }
      if (RETRY.has(r.status)) {
        const body = (await r.text()).slice(0, 500);
        // an empty balance answers 429 too, but no retry fixes it (logged as 402 so the usage report shows it apart from busy moments)
        if (NO_CREDIT.test(body)) { down = fail(OPENAI_MODEL, new AIError(402, body, true)); break; }
        const wait = Math.min(Number(r.headers.get('retry-after')) * 1000 || 0, 4000) || [700, 1800, 3500][attempt] || 0;
        // stop when out of tries, or when a retry would not leave ~8s for the model to answer
        if (attempt >= 2 || Date.now() + wait + 8_000 > deadline) throw fail(OPENAI_MODEL, new AIError(r.status, body));
        console.warn('ai retry', r.status, attempt + 1);
        await sleep(wait);
        continue;
      }
      if (r.status === 401 || r.status === 403) { down = fail(OPENAI_MODEL, new AIError(r.status, (await r.text()).slice(0, 500), true)); break; }
      if (!r.ok) throw fail(OPENAI_MODEL, new AIError(r.status, (await r.text()).slice(0, 500)));
      const j = await r.json();
      const usage = openaiUsage(j);
      if (opts.meta) Object.assign(opts.meta, { model: OPENAI_MODEL, usage, ms: Date.now() - t0 });
      logAI({ fn, model: OPENAI_MODEL, user_id: opts.userId, usage, ok: true, status: 200, tries, ms: Date.now() - t0 });
      if (typeof j.output_text === 'string') return j.output_text;
      return (j.output || []).flatMap((o: any) => o.content || []).filter((c: any) => c.type === 'output_text').map((c: any) => c.text).join('');
    }
  }
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw down || new AIError(503, 'no key', true);
  const system = opts.system.map((text, i) => (i === opts.system.length - 1 && opts.system.length > 1 ? { type: 'text', text, cache_control: { type: 'ephemeral' } } : { type: 'text', text }));
  const call = (extra: Record<string, unknown>) => fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model: ANTHROPIC_MODEL, max_tokens: opts.maxTokens, system, messages: [{ role: 'user', content: opts.user }], ...extra }),
    signal
  });
  let r = await call({ thinking: { type: 'disabled' } });
  if (r.status === 400) r = await call({}); // a model that doesn't accept the thinking switch
  if (!r.ok) throw fail(ANTHROPIC_MODEL, new AIError(r.status, (await r.text()).slice(0, 500), !!down || r.status === 401 || r.status === 403));
  const j = await r.json();
  const au = j.usage || {};
  logAI({ fn, model: ANTHROPIC_MODEL, user_id: opts.userId, usage: { input: (au.input_tokens || 0) + (au.cache_read_input_tokens || 0) + (au.cache_creation_input_tokens || 0), cached: au.cache_read_input_tokens || 0, output: au.output_tokens || 0, reasoning: 0, web: 0 }, ok: true, status: 200, ms: Date.now() - t0 });
  return (j.content || []).filter((c: any) => c.type === 'text').map((c: any) => c.text).join('');
}
