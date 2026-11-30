import { NextResponse } from 'next/server';
import seed from '@/lib/seed-data.json';
import { isbn13 } from '@/lib/catalog';
import { sbHeaders } from '@/lib/supabase';

export const runtime = 'nodejs';

// One-time import of the starter catalogue into Supabase. Guarded by SEED_SECRET.
export async function GET(req: Request) {
  const secret = process.env.SEED_SECRET;
  const given = req.headers.get('x-seed-secret') || new URL(req.url).searchParams.get('secret');
  if (!secret || given !== secret) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return NextResponse.json({ error: 'no_supabase' }, { status: 500 });
  const s = seed as any;
  const works = s.W.map((w: any) => ({ ...w, y: w.y == null ? null : String(w.y), rank: s.FEATURED.indexOf(w.id) + 1 || null }));
  const editions: any[] = [];
  for (const w of s.W) for (const lang of ['ar', 'en']) {
    const e = w[lang];
    if (!e) continue;
    editions.push({ work: w.id, lang, t: e.t, tr: e.tr, pub: e.pub, pages: e.pages, bind: e.bind, ed: e.ed, isbn: e.isbn, isbn13: e.isbn ? isbn13(e.isbn) : null, isbnNote: e.isbnNote, v: !!e.v, img: e.img ? `/covers/${w.id}.jpg` : null });
  }
  const r = await fetch(`${url}/rest/v1/rpc/seed_catalog`, {
    method: 'POST',
    headers: { ...sbHeaders(), 'content-type': 'application/json' },
    body: JSON.stringify({ payload: { works, editions }, secret })
  });
  return NextResponse.json({ status: r.status, body: await r.json().catch(() => null) });
}
