import { NextResponse } from 'next/server';
import { SB_URL, SB_KEY, sbHeaders } from '@/lib/supabase';
import { limited, userFromToken, screen, txt } from '@/lib/review-check';

// Ratings and reviews a reader brings from another reading app (the import page sends them in chunks of up to 40).
// A rating without text is saved like a rating given here; text, when there is any, is the review.
// Nothing from the request is trusted: the reader is the one in the token, every field is re-checked and capped here,
// and one import session (one file) is counted per `session` id: at most 3 per reader per hour (import_touch).
// Same rules as a review written here: every text goes through the free abuse filter (one call per chunk); only abuse
// waits for a person, and a spoiler the other app recorded is kept as «فيها حرق». A book the reader already reviewed
// on Booksle is left alone: an import never overwrites what they wrote here.
export const runtime = 'nodejs';
export const maxDuration = 60;

const MAX = 40;        // reviews per request

export async function POST(req: Request) {
  const origin = req.headers.get('origin');
  if (origin && new URL(origin).host !== req.headers.get('host')) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  const secret = process.env.REVIEW_SECRET;
  if (!secret || !SB_URL || !SB_KEY) return NextResponse.json({ error: 'unavailable' }, { status: 503 });
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'anon';
  if (limited('imp-ip:' + ip, 30)) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const uid = await userFromToken(token);
  if (!uid) return NextResponse.json({ error: 'auth' }, { status: 401 });
  if (limited('imp:' + uid, 15)) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });   // 15 × 40 = 600 reviews in 10 minutes

  let p: { items?: unknown; on_book?: unknown; session?: unknown };
  try { p = await req.json(); } catch { return NextResponse.json({ error: 'bad_request' }, { status: 400 }); }
  const seen = new Set<string>();
  const items = (Array.isArray(p.items) ? p.items : []).slice(0, MAX).map((x) => {
    const o = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>;
    const work = typeof o.work_id === 'string' ? o.work_id.slice(0, 80) : '';
    const rating = Number(o.rating);
    const readOn = typeof o.read_on === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(o.read_on) ? o.read_on : null;
    return { work, rating, body: txt(o.body, 5000), readOn, spoiler: o.spoiler === true };
  // a rating without text is saved too (like a rating given here); text is optional
  }).filter((x) => x.work && x.rating >= 1 && x.rating <= 5 && Number.isInteger(x.rating * 2) && !seen.has(x.work) && seen.add(x.work));
  if (!items.length) return NextResponse.json({ saved: 0, rated: 0, pending: 0, skipped: 0 });

  const sid = typeof p.session === 'string' && /^[A-Za-z0-9_-]{8,64}$/.test(p.session) ? p.session : '';
  if (!sid) return NextResponse.json({ error: 'bad_request' }, { status: 400 });
  const touch = await fetch(`${SB_URL}/rest/v1/rpc/import_touch`, {
    method: 'POST', headers: { ...sbHeaders(), 'content-type': 'application/json' },
    body: JSON.stringify({ p_secret: secret, p_user: uid, p_sid: sid })
  }).catch(() => null);
  if (!touch) return NextResponse.json({ error: 'unavailable' }, { status: 503 });
  if (!touch.ok) {
    const t = await touch.text();
    if (/\brate\b/.test(t)) return NextResponse.json({ error: 'import_limit' }, { status: 429 });   // 3 files an hour
    console.error('import_touch failed', touch.status, t.slice(0, 200));
    return NextResponse.json({ error: 'unavailable' }, { status: 503 });
  }

  // books the reader already reviewed here (read as the reader, so only their own rows come back)
  const ids = items.map((x) => encodeURIComponent(`"${x.work.replace(/"/g, '')}"`)).join(',');
  const mine = await fetch(`${SB_URL}/rest/v1/reviews?select=work_id&user_id=eq.${uid}&work_id=in.(${ids})`, { headers: { apikey: SB_KEY, Authorization: `Bearer ${token}` }, cache: 'no-store' })
    .then((r) => (r.ok ? r.json() : null)).catch(() => null);
  if (!Array.isArray(mine)) return NextResponse.json({ error: 'unavailable' }, { status: 503 });
  const have = new Set(mine.map((r: { work_id: string }) => r.work_id));
  const todo = items.filter((x) => !have.has(x.work));

  // only texts go to the abuse filter; a bare rating has nothing to check
  const texts = todo.filter((x) => x.body).map((x) => x.body as string);
  const screened = await screen(texts);
  let k = 0;
  const checks = todo.map((x) => (x.body ? screened[k++] : { hold: false, note: null }));

  let saved = 0, rated = 0, pending = 0, failed = 0;
  for (const [i, x] of todo.entries()) {
    const m = checks[i];
    const status = m.hold ? 'pending' : 'published';
    const note = m.hold ? 'من الاستيراد: ' + m.note : null;
    const r = await fetch(`${SB_URL}/rest/v1/rpc/review_save`, {
      method: 'POST', headers: { ...sbHeaders(), 'content-type': 'application/json' },
      body: JSON.stringify({ p_secret: secret, p_user: uid, p_work: x.work, p_rating: x.rating, p_body: x.body || null, p_liked: null, p_disliked: null, p_for_whom: null,
        p_on_book: p.on_book !== false, p_read_on: x.readOn, p_status: status, p_mod_note: note, p_spoiler: x.spoiler })
    });
    if (!r.ok) {
      const t = await r.text();
      if (/no_username/.test(t)) return NextResponse.json({ error: 'no_username' }, { status: 409 });
      console.error('review import save failed', r.status, t.slice(0, 200)); failed++; continue;
    }
    if (status === 'pending') pending++; else if (x.body) saved++; else rated++;
  }
  return NextResponse.json({ saved, rated, pending, skipped: items.length - todo.length, failed });
}
