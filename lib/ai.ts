// One door to the language model for the site's server routes.
// OPENAI_API_KEY set → OpenAI (Responses API); otherwise ANTHROPIC_API_KEY → Claude.
// Both return the model's plain text; callers parse their own JSON as before.

const OPENAI_MODEL = process.env.OPENAI_MODEL || 'gpt-6.1-terra';
const ANTHROPIC_MODEL = process.env.ANTHROPIC_MODEL || 'claude-haiku-5-5';

export const aiReady = () => !!(process.env.OPENAI_API_KEY || process.env.ANTHROPIC_API_KEY);
export const aiProvider = () => (process.env.OPENAI_API_KEY ? 'openai' : process.env.ANTHROPIC_API_KEY ? 'anthropic' : null);

export class AIError extends Error { constructor(public status: number, public body: string) { super(`ai ${status}`); } }

export async function aiText(opts: { system: string[]; user: string; maxTokens: number; timeoutMs?: number }): Promise<string> {
  const signal = AbortSignal.timeout(opts.timeoutMs ?? 28_000);
  if (process.env.OPENAI_API_KEY) {
    // reasoning models spend output tokens on thinking first: keep it light and leave room for the answer
    const call = (extra: Record<string, unknown>) => fetch('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
      // the catalogue sits first in the instructions, so OpenAI's automatic prompt caching reuses it between messages
      body: JSON.stringify({ model: OPENAI_MODEL, instructions: opts.system.join('\n\n'), input: opts.user, max_output_tokens: opts.maxTokens + 2000, ...extra }),
      signal
    });
    let r = await call({ reasoning: { effort: 'low' } });
    if (r.status === 400) { const t = await r.text(); if (/reasoning/i.test(t)) r = await call({}); else throw new AIError(400, t.slice(0, 500)); }
    if (!r.ok) throw new AIError(r.status, (await r.text()).slice(0, 500));
    const j = await r.json();
    if (typeof j.output_text === 'string') return j.output_text;
    return (j.output || []).flatMap((o: any) => o.content || []).filter((c: any) => c.type === 'output_text').map((c: any) => c.text).join('');
  }
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new AIError(503, 'no key');
  const system = opts.system.map((text, i) => (i === opts.system.length - 1 && opts.system.length > 1 ? { type: 'text', text, cache_control: { type: 'ephemeral' } } : { type: 'text', text }));
  const call = (extra: Record<string, unknown>) => fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model: ANTHROPIC_MODEL, max_tokens: opts.maxTokens, system, messages: [{ role: 'user', content: opts.user }], ...extra }),
    signal
  });
  let r = await call({ thinking: { type: 'disabled' } });
  if (r.status === 400) r = await call({}); // a model that doesn't accept the thinking switch
  if (!r.ok) throw new AIError(r.status, (await r.text()).slice(0, 500));
  const j = await r.json();
  return (j.content || []).filter((c: any) => c.type === 'text').map((c: any) => c.text).join('');
}
