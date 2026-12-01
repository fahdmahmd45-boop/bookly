import { NextResponse } from 'next/server';
import { SB_URL, SB_KEY, sbHeaders } from '@/lib/supabase';

// Writes a diary entry (rating and/or review) for the signed-in reader.
// Review text is checked by Claude first: abuse/spam is refused, plot spoilers are flagged.
// The database only accepts writes that come through here (review_upsert needs REVIEW_SECRET).
export const runtime = 'nodejs';
export const maxDuration = 20;

const MODEL = process.env.ANTHROPIC_MODEL || 'claude-haiku-5-5';
const hits = new Map<string, number[]>();
function limited(key: string, max: number) {
  const now = Date.now();
  const arr = (hits.get(key) || []).filter((t) => now - t < 600_000);
  arr.push(now);
  hits.set(key, arr);
  if (hits.size > 5000) hits.clear();
  return arr.length > max;
}

async function userFromToken(token: string) {
  if (!token || !SB_URL || !SB_KEY) return null;
  const r = await fetch(`${SB_URL}/auth/v1/user`, { headers: { apikey: SB_KEY, Authorization: `Bearer ${token}` }, cache: 'no-store' });
  if (!r.ok) return null;
  const u = await r.json();
  return u && u.id ? (u.id as string) : null;
}

const MOD = `أنت مشرف محتوى لموقع Bookly (ريفيوهات كتب عربية وإنجليزية). افحص نص الريفيو وأجب بـ JSON فقط:
{"verdict":"ok" أو "reject","spoiler":true/false,"reason":"سبب قصير بالعربي إذا رفضت"}
ارفض فقط إذا فيه: شتم أو إهانة لشخص أو فئة، كلام جنسي صريح، تحريض أو عنف، روابط أو دعاية أو سبام، معلومات شخصية لأحد (رقم أو إيميل أو عنوان)، أو كلام ما له علاقة بالكتاب أبدًا.
النقد القاسي للكتاب أو الكاتب مسموح. اللهجات والعامية مسموحة.
spoiler=true إذا يكشف أحداث مهمة أو النهاية أو مفاجأة في القصة.`;

async function moderate(body: string, title: string) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return { verdict: 'ok', spoiler: false, reason: '' };
  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: MODEL, max_tokens: 200, system: MOD, messages: [{ role: 'user', content: `الكتاب: ${title}\nالريفيو:\n${body}` }] })
    });
    if (!r.ok) throw new Error('mod ' + r.status);
    const j = await r.json();
    const text = (j.content || []).map((c: { text?: string }) => c.text || '').join('');
    const a = text.indexOf('{'), b = text.lastIndexOf('}');
    const o = JSON.parse(text.slice(a, b + 1));
    return { verdict: o.verdict === 'reject' ? 'reject' : 'ok', spoiler: !!o.spoiler, reason: String(o.reason || '').slice(0, 200) };
  } catch (e) {
    console.error('review moderation failed', e);
    return null;   // could not check: do not publish unchecked text
  }
}

export async function POST(req: Request) {
  const origin = req.headers.get('origin');
  if (origin && new URL(origin).host !== req.headers.get('host')) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  const secret = process.env.REVIEW_SECRET;
  if (!secret || !SB_URL) return NextResponse.json({ error: 'unavailable' }, { status: 503 });
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'anon';
  if (limited('ip:' + ip, 40)) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const uid = await userFromToken(token);
  if (!uid) return NextResponse.json({ error: 'auth' }, { status: 401 });
  if (limited('u:' + uid, 20)) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });

  let p: Record<string, unknown>;
  try { p = await req.json(); } catch { return NextResponse.json({ error: 'bad_request' }, { status: 400 }); }
  const work = typeof p.work_id === 'string' ? p.work_id.slice(0, 80) : '';
  let rating: number | null = p.rating == null ? null : Number(p.rating);
  if (rating != null && !(rating >= 0.5 && rating <= 5 && Number.isInteger(rating * 2))) rating = null;
  const body = typeof p.body === 'string' ? p.body.replace(/\s+\n/g, '\n').trim().slice(0, 4000) : '';
  const readOn = typeof p.read_on === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(p.read_on) ? p.read_on : null;
  if (!work || (rating == null && !body)) return NextResponse.json({ error: 'empty' }, { status: 400 });

  let spoiler = !!p.spoiler;
  if (body) {
    const t = await fetch(`${SB_URL}/rest/v1/editions?select=title&work_id=eq.${encodeURIComponent(work)}&limit=1`, { headers: sbHeaders() }).then((r) => r.json()).catch(() => []);
    const m = await moderate(body, (Array.isArray(t) && t[0]?.title) || work);
    if (!m) return NextResponse.json({ error: 'moderation_unavailable' }, { status: 503 });
    if (m.verdict === 'reject') return NextResponse.json({ error: 'rejected', reason: m.reason }, { status: 422 });
    spoiler = spoiler || m.spoiler;
  }

  const r = await fetch(`${SB_URL}/rest/v1/rpc/review_upsert`, {
    method: 'POST',
    headers: { ...sbHeaders(), 'content-type': 'application/json' },
    body: JSON.stringify({ p_secret: secret, p_user: uid, p_work: work, p_rating: rating, p_body: body || null, p_spoiler: spoiler, p_on_book: p.on_book !== false, p_read_on: readOn })
  });
  const txt = await r.text();
  if (!r.ok) {
    if (/no_username/.test(txt)) return NextResponse.json({ error: 'no_username' }, { status: 409 });
    console.error('review_upsert failed', r.status, txt.slice(0, 300));
    return NextResponse.json({ error: 'save_failed' }, { status: 500 });
  }
  return NextResponse.json({ review: JSON.parse(txt), spoiler });
}
