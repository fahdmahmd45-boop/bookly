// Phase 3: every AI call the site makes is written to public.ai_usage (tokens, cost, time, ok or not),
// after the response has gone out, so logging never slows a reply. Written through ai_log() with the server
// secret; browsers can't read or write the table.
import { after } from 'next/server';
import { SB_URL, SB_KEY } from '@/lib/supabase';

// USD per 1M tokens. output includes reasoning tokens (OpenAI bills them as output).
// gpt-6.1-terra: $1 input, $0.05 cached input, $5 output; web search $10 per 1,000 calls.
// A model not listed here is logged with cost null rather than a guessed price.
// gpt-5.4-mini $0.75 / $0.075 / $4.50 and gpt-5.4-nano $0.20 / $0.02 / $1.25 (OpenAI pricing page, Dec 2026).
export const PRICES: Record<string, { input: number; cached: number; output: number }> = {
  'gpt-6.1-terra': { input: 1, cached: 0.05, output: 5 },
  'gpt-5.4-mini': { input: 0.75, cached: 0.075, output: 4.5 },
  'gpt-5.4-nano': { input: 0.2, cached: 0.02, output: 1.25 }
};
export const WEB_SEARCH_USD = 0.01;

export type Usage = { input: number; cached: number; output: number; reasoning: number; web: number };

export function costUSD(model: string, u: Usage): number | null {
  const p = PRICES[model];
  if (!p) return null;
  const fresh = Math.max(0, u.input - u.cached);
  return +(((fresh * p.input + u.cached * p.cached + u.output * p.output) / 1e6) + u.web * WEB_SEARCH_USD).toFixed(6);
}

// OpenAI Responses API usage → our numbers
export function openaiUsage(j: any): Usage {
  const u = j?.usage || {};
  return {
    input: u.input_tokens || 0,
    cached: u.input_tokens_details?.cached_tokens || 0,
    output: u.output_tokens || 0,
    reasoning: u.output_tokens_details?.reasoning_tokens || 0,
    web: (j?.output || []).filter((o: any) => o?.type === 'web_search_call').length
  };
}

export type UsageRow = { fn: string; model: string; user_id?: string | null; usage?: Usage; ok: boolean; status?: number | null; tries?: number; ms?: number };

export function logAI(row: UsageRow) {
  const secret = process.env.REVIEW_SECRET;
  if (!secret || !SB_URL || !SB_KEY) return;
  const u = row.usage || { input: 0, cached: 0, output: 0, reasoning: 0, web: 0 };
  const body = JSON.stringify({ p_secret: secret, p_rows: [{
    fn: row.fn, model: row.model, user_id: row.user_id || null,
    input_tokens: u.input, cached_tokens: u.cached, output_tokens: u.output, reasoning_tokens: u.reasoning, web_searches: u.web,
    cost_usd: row.ok || u.input || u.output ? costUSD(row.model, u) : 0, ok: row.ok, status: row.status ?? null, tries: row.tries || 1, ms: row.ms ?? null
  }] });
  const send = () => fetch(`${SB_URL}/rest/v1/rpc/ai_log`, {
    method: 'POST', headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}`, 'content-type': 'application/json' }, body, cache: 'no-store'
  }).then((r) => { if (!r.ok) console.warn('ai_log', r.status); }).catch(() => {});
  try { after(send); } catch { void send(); }   // outside a request (scripts): send right away
}

// a message the AI never answered gives the reader's daily message back
export function refundAdvisor(userId: string | null) {
  const secret = process.env.REVIEW_SECRET;
  if (!secret || !SB_URL || !SB_KEY || !userId) return;
  const send = () => fetch(`${SB_URL}/rest/v1/rpc/advisor_refund`, {
    method: 'POST', headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({ p_secret: secret, p_user: userId }), cache: 'no-store'
  }).catch(() => {});
  try { after(send); } catch { void send(); }
}
