// Makes a small 320px WebP thumbnail for every edition cover and saves its URL in editions.thumb_url.
// Lists and grids load the thumbnail (~12KB); only the book page loads the full cover.
// Runs in GitHub Actions with sharp installed. Safe to re-run: it only does editions without a thumbnail,
// or all of them with --all.
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { db, dbAll, SB_URL, UA, log, need } from './lib.mjs';

const sharp = (await import('sharp')).default;
const ALL = process.argv.includes('--all');
need('SUPABASE_URL', SB_URL);
const KEY = need('SUPABASE_SERVICE_ROLE_KEY', process.env.SUPABASE_SERVICE_ROLE_KEY);

const rows = await dbAll(`editions?select=id,work_id,lang,cover_url,thumb_url&cover_url=not.is.null${ALL ? '' : '&thumb_url=is.null'}&order=id`);
log(`${rows.length} covers need a thumbnail`);

async function bytesOf(url) {
  if (url.startsWith('/covers/')) return readFile(new URL('../../public' + url, import.meta.url));
  const r = await fetch(url, { headers: { 'user-agent': UA } });
  if (!r.ok) throw new Error(`fetch ${r.status}`);
  return Buffer.from(await r.arrayBuffer());
}

async function one(e) {
  const src = await bytesOf(e.cover_url);
  const out = await sharp(src).rotate().resize({ width: 320, withoutEnlargement: true }).webp({ quality: 72 }).toBuffer();
  // the file name carries a hash of the picture: a changed cover gets a new address, so phones and caches that kept the
  // old thumbnail (cached for a year) load the new one
  const hash = createHash('sha1').update(out).digest('hex').slice(0, 8);
  const path = `thumbs/${encodeURIComponent(e.work_id)}-${e.lang}-${e.id}-${hash}.webp`;
  const h = { apikey: KEY, 'content-type': 'image/webp', 'x-upsert': 'true', 'cache-control': 'max-age=31536000' };
  if (!KEY.startsWith('sb_')) h.Authorization = `Bearer ${KEY}`;
  const r = await fetch(`${SB_URL}/storage/v1/object/covers/${path}`, { method: 'POST', headers: h, body: out });
  if (!r.ok) throw new Error(`upload ${r.status}: ${(await r.text()).slice(0, 160)}`);
  const url = `${SB_URL}/storage/v1/object/public/covers/${path}`;
  await db(`editions?id=eq.${e.id}`, { method: 'PATCH', body: { thumb_url: url } });
  return out.length;
}

let ok = 0, bad = 0, bytes = 0, i = 0;
async function worker() {
  while (i < rows.length) {
    const e = rows[i++];
    try { const n = await one(e); bytes += n; ok++; } catch (err) { bad++; log('skip', e.work_id, e.lang, String(err.message || err).slice(0, 120)); }
  }
}
await Promise.all(Array.from({ length: 6 }, worker));
log(`done: ${ok} thumbnails (avg ${ok ? Math.round(bytes / ok / 1024) : 0}KB), ${bad} skipped`);
