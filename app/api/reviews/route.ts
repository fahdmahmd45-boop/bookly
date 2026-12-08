import { NextResponse } from 'next/server';
import { SB_URL, sbHeaders } from '@/lib/supabase';
import { limited, userFromToken, screen, txt } from '@/lib/review-check';

// Writes a diary entry (rating and/or review) for the signed-in reader.
// Review text goes through the free abuse filter (lib/review-check); the writer marks spoilers themselves.
// The database only accepts writes that come through here (review_upsert needs REVIEW_SECRET).
export const runtime = 'nodejs';
export const maxDuration = 20;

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

  // stars alone publish at once; written words pass the abuse filter first. Only abuse waits for a person (the admin queue).
  let status = 'published', modNote: string | null = null;
  if (all) {
    const [m] = await screen([all]);
    if (m.hold) { status = 'pending'; modNote = m.note; }
  }

  const r = await fetch(`${SB_URL}/rest/v1/rpc/review_save`, {
    method: 'POST',
    headers: { ...sbHeaders(), 'content-type': 'application/json' },
    body: JSON.stringify({ p_secret: secret, p_user: uid, p_work: work, p_rating: rating, p_body: body || null, p_liked: liked || null, p_disliked: disliked || null,
      p_for_whom: forWhom || null, p_on_book: p.on_book !== false, p_read_on: readOn, p_status: status, p_mod_note: modNote, p_spoiler: p.spoiler === true })
  });
  const txtRes = await r.text();
  if (!r.ok) {
    if (/no_username/.test(txtRes)) return NextResponse.json({ error: 'no_username' }, { status: 409 });
    console.error('review_save failed', r.status, txtRes.slice(0, 300));
    return NextResponse.json({ error: 'save_failed' }, { status: 500 });
  }
  return NextResponse.json({ review: JSON.parse(txtRes), pending: status === 'pending' });
}
