import { NextResponse } from 'next/server';
import sharp from 'sharp';
import { SB_URL, SB_KEY } from '@/lib/supabase';
import { limited, userFromToken } from '@/lib/review-check';

// POST /api/profile-cover: the reader's cover photo (DESIGN_SYSTEM §4D). The page resizes it first (≤1600px, so the
// request stays small); here the upload is treated as hostile all the same:
//  - only JPEG, PNG or WebP, judged by the file's first bytes (never its name or type header); no SVG, no GIF
//  - at most 8 MB and 40 megapixels; decoded and re-encoded to WebP ≤1600px wide, which drops EXIF/GPS and anything
//    hidden in the file (sharp keeps no metadata unless asked)
//  - stored as the reader (their own token, so storage RLS allows only their own avatars/<id>/ folder), as
//    cover-<random>.webp. Older cover files in that folder are removed, except the one their profile points to.
// The profile itself is updated by the page (profiles_guard accepts only this folder and this file name).
export const runtime = 'nodejs';
export const maxDuration = 20;

const MAX_BYTES = 8 * 1024 * 1024, MAX_OUT = 900 * 1024;
const kind = (b: Uint8Array) =>
  b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff ? 'jpeg'
  : b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a ? 'png'
  : b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50 ? 'webp'
  : null;

export async function POST(req: Request) {
  const origin = req.headers.get('origin');
  if (origin && new URL(origin).host !== req.headers.get('host')) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  if (!SB_URL || !SB_KEY) return NextResponse.json({ error: 'unavailable' }, { status: 503 });
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const uid = await userFromToken(token);
  if (!uid) return NextResponse.json({ error: 'auth' }, { status: 401 });
  if (limited('cover:' + uid, 10)) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  if (Number(req.headers.get('content-length') || 0) > MAX_BYTES) return NextResponse.json({ error: 'too_big' }, { status: 413 });

  const buf = new Uint8Array(await req.arrayBuffer());
  if (!buf.length || buf.length > MAX_BYTES) return NextResponse.json({ error: 'too_big' }, { status: 413 });
  const k = kind(buf);
  if (!k) return NextResponse.json({ error: 'type' }, { status: 415 });

  let out: Buffer;
  try {
    const img = sharp(buf, { limitInputPixels: 40_000_000, failOn: 'error', animated: false });
    const meta = await img.metadata();
    if (meta.format !== k) return NextResponse.json({ error: 'type' }, { status: 415 });
    const base = img.rotate().resize({ width: 1600, withoutEnlargement: true });
    out = await base.clone().webp({ quality: 80 }).toBuffer();
    for (const q of [70, 60]) { if (out.length <= MAX_OUT) break; out = await base.clone().webp({ quality: q }).toBuffer(); }
    if (out.length > MAX_OUT) return NextResponse.json({ error: 'too_big' }, { status: 413 });
  } catch {
    return NextResponse.json({ error: 'type' }, { status: 415 });
  }

  const as = { apikey: SB_KEY, Authorization: `Bearer ${token}` };
  const name = `cover-${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}.webp`;
  const up = await fetch(`${SB_URL}/storage/v1/object/avatars/${uid}/${name}`, {
    method: 'POST', headers: { ...as, 'content-type': 'image/webp', 'cache-control': '31536000', 'x-upsert': 'false' }, body: new Uint8Array(out)
  });
  if (!up.ok) { console.error('cover upload failed', up.status, (await up.text()).slice(0, 200)); return NextResponse.json({ error: 'unavailable' }, { status: 503 }); }
  const url = `${SB_URL}/storage/v1/object/public/avatars/${uid}/${name}`;

  // tidy up: older cover files go, except the one the profile shows now (the page saves the new one next)
  try {
    const [list, prof] = await Promise.all([
      fetch(`${SB_URL}/storage/v1/object/list/avatars`, { method: 'POST', headers: { ...as, 'content-type': 'application/json' }, body: JSON.stringify({ prefix: `${uid}/`, search: 'cover-', limit: 50 }) }).then((r) => (r.ok ? r.json() : [])),
      fetch(`${SB_URL}/rest/v1/profiles?select=cover_url&id=eq.${uid}`, { headers: as, cache: 'no-store' }).then((r) => (r.ok ? r.json() : []))
    ]);
    const keep = new Set([name, String(prof?.[0]?.cover_url || '').split('/').pop()]);
    const stale = (Array.isArray(list) ? list : []).map((f: { name: string }) => f.name).filter((n: string) => n.startsWith('cover-') && !keep.has(n)).map((n: string) => `${uid}/${n}`);
    if (stale.length) await fetch(`${SB_URL}/storage/v1/object/avatars`, { method: 'DELETE', headers: { ...as, 'content-type': 'application/json' }, body: JSON.stringify({ prefixes: stale }) });
  } catch { /* leftovers are removed next time */ }

  return NextResponse.json({ url });
}
