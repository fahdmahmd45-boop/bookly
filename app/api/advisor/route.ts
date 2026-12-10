import { NextResponse } from 'next/server';
import { getCatalog } from '@/lib/catalog';
import { buildAdvisorPrompt, LITE } from '@/lib/advisor-prompt';
// The reading partner's model. gpt-5.4-nano answered 12 test conversations as well as gpt-6.1-terra at ~1/16 of the
// cost (scripts/qa/advisor-cost.ts, Dec 2026); ADVISOR_MODEL in Vercel switches it back without a deploy.
const ADVISOR_MODEL = process.env.ADVISOR_MODEL || 'gpt-5.4-nano';
import { SB_URL, SB_KEY } from '@/lib/supabase';
import { aiText, aiReady, AIError } from '@/lib/ai';
import { refundAdvisor } from '@/lib/ai-usage';

export const runtime = 'nodejs';
export const maxDuration = 30;


// Best-effort per-instance rate limit (30 requests / 10 min / IP).
const hits = new Map<string, number[]>();
function limited(ip: string) {
  const now = Date.now();
  const arr = (hits.get(ip) || []).filter((t) => now - t < 600_000);
  arr.push(now);
  hits.set(ip, arr);
  if (hits.size > 5000) hits.clear();
  return arr.length > 30;
}

// Pull the JSON object out of the model's reply; if it isn't valid JSON, keep its text as the answer.
const noMd = (x: unknown) => String(x || '').replace(/\*\*|__|`|^#+\s*/gm, '').trim();
function parseReply(text: string) {
  const a = text.indexOf('{'), b = text.lastIndexOf('}');
  if (a >= 0 && b > a) {
    try {
      const o = JSON.parse(text.slice(a, b + 1));
      // the model sometimes writes markdown (**bold**): the chat shows plain text, so it's taken out
      if (o && typeof o === 'object') return { say: noMd(o.say), options: Array.isArray(o.options) ? o.options.map(noMd).filter(Boolean) : [], recs: Array.isArray(o.recs) ? o.recs : [], summary: String(o.summary || '') };
    } catch {}
  }
  if (a >= 0) {
    // reply was cut off or malformed: keep whatever finished cleanly (say, options)
    const opts = text.slice(a).match(/"options"\s*:\s*\[((?:\s*"(?:[^"\\]|\\.)*"\s*,?)*)/);
    const options = opts ? [...opts[1].matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((m) => JSON.parse('"' + m[1] + '"')) : [];
    const say = text.slice(a).match(/"say"\s*:\s*"((?:[^"\\]|\\.)*)"/);
    if (say) return { say: JSON.parse('"' + say[1] + '"'), options, recs: [], summary: '' };
  }
  const plain = text.replace(/```[a-z]*|```/g, '').trim();
  return plain && !plain.startsWith('{') ? { say: plain.slice(0, 800), options: [], recs: [], summary: '' } : null;
}

export async function GET() {
  return NextResponse.json({ ok: aiReady() });
}

// The daily limit itself lives in advisor_take: 10 messages, 25 for Pro readers (the site as a whole stops at 300).
// This number is only sent for older versions of that function.
const DAILY_CAP = Number(process.env.ADVISOR_DAILY_CAP || 10);

// Signed-in users only: verifies the Supabase session and counts one message against the user's daily cap.
async function takeQuota(token: string): Promise<'ok' | 'auth' | 'cap'> {
  if (!SB_URL || !SB_KEY || !token) return 'auth';
  const r = await fetch(`${SB_URL}/rest/v1/rpc/advisor_take`, {
    method: 'POST',
    headers: { apikey: SB_KEY, Authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ max_per_day: DAILY_CAP }),
    cache: 'no-store'
  });
  if (r.status === 401 || r.status === 403) return 'auth';
  if (!r.ok) return 'auth';
  return (await r.json()) === true ? 'ok' : 'cap';
}

// The site owner has no limits (private.admins); everyone else keeps the per-IP and daily caps.
async function isAdmin(token: string): Promise<boolean> {
  if (!SB_URL || !SB_KEY || !token) return false;
  try {
    const r = await fetch(`${SB_URL}/rest/v1/rpc/is_admin`, { method: 'POST', headers: { apikey: SB_KEY, Authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: '{}', cache: 'no-store' });
    return r.ok && (await r.json()) === true;
  } catch { return false; }
}

function userIdFromToken(token: string): string | null {
  try {
    const p = JSON.parse(Buffer.from(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'));
    return typeof p.sub === 'string' && /^[0-9a-f-]{36}$/i.test(p.sub) ? p.sub : null;
  } catch { return null; }
}

export async function POST(req: Request) {
  if (!aiReady()) return NextResponse.json({ error: 'not_configured' }, { status: 503 });
  const origin = req.headers.get('origin');
  if (origin && new URL(origin).host !== req.headers.get('host')) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'anon';
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (limited(ip) && !(await isAdmin(token))) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  const q = await takeQuota(token);
  if (q === 'auth') return NextResponse.json({ error: 'login_required' }, { status: 401 });
  if (q === 'cap') return NextResponse.json({ error: 'daily_cap' }, { status: 429 });

  // the reader's id from their (already checked) session token: for the usage log and to give back a failed message
  const uid = userIdFromToken(token);
  let b: any;
  try { b = await req.json(); } catch { return NextResponse.json({ error: 'bad_json' }, { status: 400 }); }
  let cat;
  // no catalogue, no recommendations: the page falls back to its own built-in partner (same as when the AI is off)
  try { cat = await getCatalog(); } catch { refundAdvisor(uid); return NextResponse.json({ error: 'down' }, { status: 503 }); }
  const built = buildAdvisorPrompt(cat, b, { lite: LITE });
  if (!built) return NextResponse.json({ error: 'empty' }, { status: 400 });
  const { system, user } = built;

  try {
    let text: string;
    try { text = await aiText({ system, user, maxTokens: 3000, fn: 'advisor', userId: uid, model: ADVISOR_MODEL }); }
    catch (e) {
      refundAdvisor(uid);
      if (e instanceof AIError) {
        console.error('ai error', e.status, e.body);
        // out of credit or the key was refused: not a busy moment. 503 makes the page use its built-in partner instead of
        // asking the reader to send the same message again and again
        if (e.down) return NextResponse.json({ error: 'down' }, { status: 503 });
        // overloaded / rate-limited / too slow even after retries: tell the reader it's a busy moment, not their message
        const busy = e.status === 429 || e.status >= 500;
        return NextResponse.json({ error: busy ? 'busy' : 'upstream' }, { status: 502 });
      }
      throw e;
    }
    const reply = parseReply(text);
    // no catalogue was sent, so any book it names would be made up
    if (reply && built.noCat) reply.recs = [];
    if (!reply) { console.warn('advisor: unparseable reply', text.slice(0, 300)); refundAdvisor(uid); }
    return NextResponse.json(reply ? { reply } : { text });
  } catch (e) {
    console.error('advisor failed', e);
    return NextResponse.json({ error: 'failed' }, { status: 502 });
  }
}
