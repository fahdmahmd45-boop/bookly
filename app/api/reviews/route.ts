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

const MOD = `أنت مساعد مشرف لموقع Bookly (مراجعات كتب). كل مراجعة لازم تكون تجربة قراءة لكتاب، بدون حرق.
افحص النص وأجب بـ JSON فقط: {"verdict":"ok" أو "spoiler" أو "flag","reason":"سبب قصير بالعربي"}
- "spoiler": إذا يكشف أحداث مهمة أو نهاية أو مفاجأة أو مصير شخصية. الكلام عن الموضوع والفكرة والفترة والأسلوب ولمين يناسب مو حرق.
- "flag": شتم أو إهانة لشخص أو فئة، كلام جنسي صريح، تحريض أو عنف، روابط أو دعاية أو سبام، معلومات شخصية لأحد، أو كلام ما له علاقة بالكتاب أو القراءة (خواطر عامة، أبيات منفصلة، يوميات شخصية).
- غير كذا "ok". النقد القاسي للكتاب أو الكاتب مسموح، واللهجات مسموحة.`;

async function moderate(text: string, title: string) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return null;
  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: MODEL, max_tokens: 200, system: MOD, messages: [{ role: 'user', content: `الكتاب: ${title}\nالمراجعة:\n${text}` }] })
    });
    if (!r.ok) throw new Error('mod ' + r.status);
    const j = await r.json();
    const out = (j.content || []).map((c: { text?: string }) => c.text || '').join('');
    const a = out.indexOf('{'), b = out.lastIndexOf('}');
    const o = JSON.parse(out.slice(a, b + 1));
    const verdict = o.verdict === 'spoiler' ? 'spoiler' : o.verdict === 'flag' ? 'flag' : 'ok';
    return { verdict, reason: String(o.reason || '').slice(0, 200) };
  } catch (e) {
    console.error('review moderation failed', e);
    return null;
  }
}

const txt = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+\n/g, '\n').trim().slice(0, max) : '');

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
  const rating = Number(p.rating);
  if (!work || !(rating >= 1 && rating <= 5 && Number.isInteger(rating * 2))) return NextResponse.json({ error: 'rating' }, { status: 400 });
  const body = txt(p.body, 4000), liked = txt(p.liked, 1000), disliked = txt(p.disliked, 1000), forWhom = txt(p.for_whom, 300);
  const readOn = typeof p.read_on === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(p.read_on) ? p.read_on : null;
  const all = [body && 'الانطباع: ' + body, liked && 'عجبني: ' + liked, disliked && 'ما عجبني: ' + disliked, forWhom && 'أنصح فيه: ' + forWhom].filter(Boolean).join('\n');

  // stars alone publish at once; written words are checked first.
  // The checker can ask the writer to remove spoilers, but it never throws a review away on its own:
  // anything it is unsure about waits for a person (the admin queue).
  let status = 'published', modNote: string | null = null;
  if (all) {
    const t = await fetch(`${SB_URL}/rest/v1/editions?select=title&work_id=eq.${encodeURIComponent(work)}&limit=1`, { headers: sbHeaders() }).then((r) => r.json()).catch(() => []);
    const m = await moderate(all, (Array.isArray(t) && t[0]?.title) || work);
    if (m && m.verdict === 'spoiler' && p.ack_spoiler !== true) return NextResponse.json({ error: 'spoiler', reason: m.reason }, { status: 422 });
    if (!m) { status = 'pending'; modNote = 'ما قدر الفحص التلقائي يراجعها'; }
    else if (m.verdict !== 'ok') { status = 'pending'; modNote = (m.verdict === 'spoiler' ? 'حرق محتمل: ' : '') + (m.reason || 'تحتاج مراجعة'); }
  }

  const r = await fetch(`${SB_URL}/rest/v1/rpc/review_save`, {
    method: 'POST',
    headers: { ...sbHeaders(), 'content-type': 'application/json' },
    body: JSON.stringify({ p_secret: secret, p_user: uid, p_work: work, p_rating: rating, p_body: body || null, p_liked: liked || null, p_disliked: disliked || null,
      p_for_whom: forWhom || null, p_on_book: p.on_book !== false, p_read_on: readOn, p_status: status, p_mod_note: modNote })
  });
  const txtRes = await r.text();
  if (!r.ok) {
    if (/no_username/.test(txtRes)) return NextResponse.json({ error: 'no_username' }, { status: 409 });
    console.error('review_save failed', r.status, txtRes.slice(0, 300));
    return NextResponse.json({ error: 'save_failed' }, { status: 500 });
  }
  return NextResponse.json({ review: JSON.parse(txtRes), pending: status === 'pending' });
}
