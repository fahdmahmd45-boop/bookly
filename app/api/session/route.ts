import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { SB_URL, SB_KEY } from '@/lib/supabase';

// «Remember me» that survives the browser clearing its storage.
// Safari (and some in-app browsers) wipe script storage — where the Supabase session lives — after
// a while, or keep it per tab. A first-party, httpOnly cookie set by this server is kept far longer,
// so when the page finds no session it can ask here for a fresh one.
// The cookie only ever holds the Supabase refresh token; it is never readable from JavaScript.
export const runtime = 'nodejs';

const NAME = 'bk_rt';
const MAX_AGE = 60 * 60 * 24 * 400; // 400 days, the most browsers allow

function sameOrigin(req: Request) {
  const origin = req.headers.get('origin');
  return !origin || new URL(origin).host === req.headers.get('host');
}

async function setCookie(rt: string) {
  (await cookies()).set(NAME, rt, { httpOnly: true, secure: true, sameSite: 'lax', path: '/api/session', maxAge: MAX_AGE });
}
async function clearCookie() {
  (await cookies()).set(NAME, '', { httpOnly: true, secure: true, sameSite: 'lax', path: '/api/session', maxAge: 0 });
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  if (!SB_URL || !SB_KEY) return NextResponse.json({ error: 'unavailable' }, { status: 503 });
  let p: Record<string, unknown> = {};
  try { p = await req.json(); } catch { /* empty body */ }

  if (p.action === 'save') {
    // keep the cookie in step with the browser's newest refresh token (they rotate on every refresh)
    const rt = typeof p.refresh_token === 'string' ? p.refresh_token : '';
    const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
    if (!rt || rt.length > 200 || !token) return NextResponse.json({ error: 'bad_request' }, { status: 400 });
    const u = await fetch(`${SB_URL}/auth/v1/user`, { headers: { apikey: SB_KEY, Authorization: `Bearer ${token}` }, cache: 'no-store' });
    if (!u.ok) return NextResponse.json({ error: 'auth' }, { status: 401 });
    await setCookie(rt);
    return NextResponse.json({ ok: true });
  }

  if (p.action === 'restore') {
    const rt = (await cookies()).get(NAME)?.value;
    if (!rt) return NextResponse.json({ session: null });
    const r = await fetch(`${SB_URL}/auth/v1/token?grant_type=refresh_token`, {
      method: 'POST', headers: { apikey: SB_KEY, 'content-type': 'application/json' }, body: JSON.stringify({ refresh_token: rt }), cache: 'no-store'
    });
    if (!r.ok) {
      // a dead token (signed out elsewhere, or revoked) is dropped; a network hiccup keeps it for next time
      if (r.status >= 400 && r.status < 500) await clearCookie();
      return NextResponse.json({ session: null }, { status: r.status >= 500 ? 503 : 200 });
    }
    const s = await r.json();
    if (s.refresh_token) await setCookie(s.refresh_token);
    return NextResponse.json({ session: { access_token: s.access_token, refresh_token: s.refresh_token } });
  }

  if (p.action === 'clear') {
    await clearCookie();
    return NextResponse.json({ ok: true });
  }
  return NextResponse.json({ error: 'bad_request' }, { status: 400 });
}
