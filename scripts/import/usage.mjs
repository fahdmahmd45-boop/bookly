// AI usage report from ai_usage, per function and model: calls, failures, tokens, cost.
// Usage: node scripts/import/usage.mjs [days=7]
import { dbAll } from './lib.mjs';
const days = Number(process.argv[2] || 7);
const since = new Date(Date.now() - days * 864e5).toISOString();
const rows = await dbAll(`ai_usage?select=fn,model,source,input_tokens,cached_tokens,output_tokens,reasoning_tokens,web_searches,cost_usd,ok,ms&at=gte.${since}&fn=neq.selftest&order=id`);
const g = new Map();
for (const r of rows) {
  const k = `${r.fn} · ${r.model} · ${r.source}`;
  const a = g.get(k) || { calls: 0, failed: 0, input: 0, cached: 0, output: 0, reasoning: 0, web: 0, cost: 0, ms: 0 };
  a.calls++; if (!r.ok) a.failed++; a.input += r.input_tokens; a.cached += r.cached_tokens; a.output += r.output_tokens;
  a.reasoning += r.reasoning_tokens; a.web += r.web_searches; a.cost += Number(r.cost_usd || 0); a.ms += r.ms || 0; g.set(k, a);
}
console.log(`AI usage, last ${days} day(s): ${rows.length} calls, $${rows.reduce((s, r) => s + Number(r.cost_usd || 0), 0).toFixed(4)}`);
for (const [k, a] of [...g].sort((x, y) => y[1].cost - x[1].cost))
  console.log(`${k}\n  calls ${a.calls} (failed ${a.failed}) · in ${a.input} (cached ${a.cached}) · out ${a.output} (reasoning ${a.reasoning}) · web ${a.web} · $${a.cost.toFixed(4)} · $${(a.cost / Math.max(1, a.calls - a.failed)).toFixed(5)}/call · avg ${Math.round(a.ms / a.calls)}ms`);
