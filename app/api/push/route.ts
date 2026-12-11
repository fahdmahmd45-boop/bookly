import { NextResponse } from 'next/server';
import * as webpush from 'web-push';
import { SB_URL, sbHeaders } from '@/lib/supabase';

// Push notifications.
// GET  → the public signing key the browser needs to subscribe.
// POST → called by the database (a trigger on messages, follow requests and approved book requests, via pg_net) with the server secret:
//        asks the database what to say and to which devices, sends it, and forgets devices that are gone.
// The signing keys are made here on first use and kept in the database (push_vapid); nobody types them in.
export const runtime = 'nodejs';

const SECRET = process.env.REVIEW_SECRET;
let keys: { pub: string; priv: string } | null = null;

async function rpc(fn: string, body: Record<string, unknown>) {
  const r = await fetch(`${SB_URL}/rest/v1/rpc/${fn}`, {
    method: 'POST', headers: { ...sbHeaders(), 'content-type': 'application/json' }, body: JSON.stringify(body), cache: 'no-store'
  });
  if (!r.ok) throw new Error(`${fn} ${r.status}`);
  const t = await r.text();
  return t ? JSON.parse(t) : null;
}

async function vapid() {
  if (keys) return keys;
  let k = await rpc('push_vapid', { p_secret: SECRET });
  if (!k?.pub || !k?.priv) {
    const g = webpush.generateVAPIDKeys();
    k = await rpc('push_vapid', { p_secret: SECRET, p_pub: g.publicKey, p_priv: g.privateKey });
  }
  keys = { pub: k.pub, priv: k.priv };
  webpush.setVapidDetails('mailto:fahdmahmd45@gmail.com', keys.pub, keys.priv);
  return keys;
}

export async function GET() {
  if (!SB_URL || !SECRET) return NextResponse.json({ error: 'unavailable' }, { status: 503 });
  try { return NextResponse.json({ key: (await vapid()).pub }, { headers: { 'cache-control': 'public, max-age=3600' } }); }
  catch { return NextResponse.json({ error: 'unavailable' }, { status: 503 }); }
}

export async function POST(req: Request) {
  if (!SB_URL || !SECRET || req.headers.get('x-push-secret') !== SECRET) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  let p: { kind?: string; ref?: unknown } = {};
  try { p = await req.json(); } catch { /* empty */ }
  if (p.kind !== 'dm' && p.kind !== 'follow' && p.kind !== 'request') return NextResponse.json({ error: 'bad_request' }, { status: 400 });
  try {
    await vapid();
    const m = await rpc('push_payload', { p_secret: SECRET, p_kind: p.kind, p_ref: p.ref });
    if (!m || !Array.isArray(m.subs) || !m.subs.length) return NextResponse.json({ sent: 0 });
    const msg = JSON.stringify({ title: m.title, body: m.body, url: m.url, tag: m.tag });
    let sent = 0;
    await Promise.all(m.subs.map(async (s: webpush.PushSubscription) => {
      try { await webpush.sendNotification(s, msg, { TTL: 60 * 60 * 24, urgency: 'high' }); sent++; }
      catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) await rpc('push_drop', { p_secret: SECRET, p_endpoint: s.endpoint }).catch(() => {});
      }
    }));
    return NextResponse.json({ sent });
  } catch {
    return NextResponse.json({ error: 'failed' }, { status: 502 });
  }
}
