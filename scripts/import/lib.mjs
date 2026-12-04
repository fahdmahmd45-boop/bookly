// Shared helpers for the Bookly importer. Runs in Node 22 (GitHub Actions). No dependencies.
export const SB_URL = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const SB_KEY_RAW = () => process.env.SUPABASE_SERVICE_ROLE_KEY;
export const UA = 'BooklyBot/1.0 (+https://readbookly.vercel.app; book discovery, not a store)';

export function need(name, v) { if (!v) { console.error(`Missing ${name}`); process.exit(1); } return v; }
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

// ---------- Supabase (service role, server-side only) ----------
function headers(extra = {}) {
  const SB_KEY = need('SUPABASE_SERVICE_ROLE_KEY', SB_KEY_RAW());
  const h = { apikey: SB_KEY, 'content-type': 'application/json', ...extra };
  if (!SB_KEY.startsWith('sb_')) h.Authorization = `Bearer ${SB_KEY}`;
  return h;
}
export async function db(path, { method = 'GET', body, prefer } = {}) {
  need('SUPABASE_URL', SB_URL);
  // a dropped connection or a 5xx from the database is retried, so one network blip doesn't end a whole import run
  let r, t;
  for (let i = 0; ; i++) {
    try {
      r = await fetch(`${SB_URL}/rest/v1/${path}`, { method, headers: headers(prefer ? { Prefer: prefer } : {}), body: body ? JSON.stringify(body) : undefined });
      t = await r.text();
      if (r.status >= 500 && i < 3) { await sleep(3000 * (i + 1)); continue; }
      break;
    } catch (e) { if (i >= 3) throw e; await sleep(3000 * (i + 1)); }
  }
  if (!r.ok) throw new Error(`db ${method} ${path.split('?')[0]} ${r.status}: ${t.slice(0, 300)}`);
  return t ? JSON.parse(t) : null;
}
// Supabase returns at most 1000 rows per request whatever `limit` says: read whole tables page by page.
// (Before this, the importer only saw the first 1000 editions/authors/items, so it could re-crawl known
// products and miss existing books and authors.)
export async function dbAll(path, page = 1000) {
  const out = [];
  const sep = path.includes('?') ? '&' : '?';
  for (let off = 0; ; off += page) {
    const rows = await db(`${path}${sep}limit=${page}&offset=${off}`);
    out.push(...(rows || []));
    if (!rows || rows.length < page) return out;
  }
}

// Covers are shrunk to 480px WebP (~25KB) when sharp is available, so the free storage tier lasts.
let sharp = null;
try { sharp = (await import('sharp')).default; } catch {}
// A publisher's cover sent as a PDF: its first page as a JPEG (needs pdftoppm from poppler-utils), or null.
export async function pdfToImage(bytes) {
  if (!bytes || bytes.slice(0, 4).toString('latin1') !== '%PDF') return null;
  const { execFile } = await import('node:child_process');
  const { mkdtemp, writeFile, readFile, rm } = await import('node:fs/promises');
  const { tmpdir } = await import('node:os');
  const dir = await mkdtemp(`${tmpdir()}/cov-`);
  try {
    await writeFile(`${dir}/c.pdf`, bytes);
    await new Promise((ok, no) => execFile('pdftoppm', ['-jpeg', '-f', '1', '-l', '1', '-scale-to', '1200', '-singlefile', `${dir}/c.pdf`, `${dir}/p`], { timeout: 60000 }, (e) => (e ? no(e) : ok())));
    return await readFile(`${dir}/p.jpg`);
  } catch { return null; } finally { await rm(dir, { recursive: true, force: true }).catch(() => {}); }
}
// Why a downloaded picture can't be a front cover, or null when it can: not an image at all (a sign-in or warning page,
// a PDF), or wider than tall (a publisher's print file showing back, spine and front together).
export async function coverProblem(bytes) {
  const b = bytes || Buffer.alloc(0);
  const img = (b[0] === 0xff && b[1] === 0xd8) || (b[0] === 0x89 && b[1] === 0x50) || b.slice(0, 4).toString() === 'GIF8' || b.slice(8, 12).toString() === 'WEBP' || /^(II\*\0|MM\0\*)$/.test(b.slice(0, 4).toString('latin1'));
  let m = null;
  if (sharp) { try { m = await sharp(b).metadata(); } catch {} }   // also reads AVIF/HEIF that the magic bytes above miss
  if (!img && !(m && m.width && m.format !== 'svg')) return `not an image (starts ${JSON.stringify(b.slice(0, 4).toString('latin1').replace(/[^\x20-\x7e]/g, '.'))})`;
  const w = m?.autoOrient?.width || m?.width, h = m?.autoOrient?.height || m?.height;
  if (w && h && w > h * 1.15) return `wider than tall (${w}x${h})`;
  return null;
}
export async function uploadCover(path, bytes, type) {
  if (sharp) {
    try {
      bytes = await sharp(bytes).rotate().resize({ width: 480, withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();
      type = 'image/webp'; path = path.replace(/\.(jpe?g|png|webp)$/i, '') + '.webp';
    } catch {}
  }
  const r = await fetch(`${SB_URL}/storage/v1/object/covers/${path}`, {
    method: 'POST', headers: { ...headers({ 'content-type': type, 'x-upsert': 'true', 'cache-control': 'max-age=31536000' }) }, body: bytes
  });
  if (!r.ok) throw new Error(`upload ${r.status}: ${(await r.text()).slice(0, 200)}`);
  return `${SB_URL}/storage/v1/object/public/covers/${path}`;
}

// ---------- polite HTTP ----------
const lastHit = new Map();
export async function get(url, { delay = 1500, type = 'text', tries = 3, timeout = 20000, headers: h = {} } = {}) {
  const host = new URL(url).host;
  const wait = (lastHit.get(host) || 0) + delay - Date.now();
  if (wait > 0) await sleep(wait);
  for (let i = 0; i < tries; i++) {
    lastHit.set(host, Date.now());
    try {
      const r = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'ar,en;q=0.8', ...h }, redirect: 'follow', signal: AbortSignal.timeout(timeout) });
      if (r.status === 404 || r.status === 410) return null;
      if (r.status === 429 || r.status >= 500) { if (i === tries - 1) throw new Error(`HTTP ${r.status}`); await sleep(5000 * (i + 1)); continue; }
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      if (type === 'bytes') return { bytes: Buffer.from(await r.arrayBuffer()), type: r.headers.get('content-type') || 'image/jpeg' };
      if (type === 'json') return await r.json();
      return await r.text();
    } catch (e) {
      if (i === tries - 1) throw e;
      await sleep(3000 * (i + 1));
    }
  }
  return null;
}

// ---------- parsing ----------
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", '#39': "'", nbsp: ' ' };
export const decode = (s) => String(s ?? '').replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e) => {
  if (e[0] === '#') return String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10));
  return ENT[e] ?? m;
});
export function metas(html) {
  const out = {};
  for (const m of html.matchAll(/<meta\s+[^>]*>/gi)) {
    const tag = m[0];
    const k = (tag.match(/(?:property|name|itemprop)\s*=\s*["']([^"']+)["']/i) || [])[1];
    const v = (tag.match(/content\s*=\s*"([^"]*)"/i) || tag.match(/content\s*=\s*'([^']*)'/i) || [])[1];
    if (k && v != null && !(k in out)) out[k] = decode(v).trim();
  }
  const canon = html.match(/<link[^>]+rel=["']canonical["'][^>]*href=["']([^"']+)["']/i);
  if (canon) out.canonical = decode(canon[1]);
  return out;
}
export function sitemapUrls(xml) {
  const out = [];
  for (const m of xml.matchAll(/<url>([\s\S]*?)<\/url>/g)) {
    const loc = (m[1].match(/<loc>\s*([^<]+?)\s*<\/loc>/) || [])[1];
    const img = (m[1].match(/<image:loc>\s*([^<]+?)\s*<\/image:loc>/) || [])[1];
    if (loc) out.push({ loc: decode(loc), img: img ? decode(img) : null });
  }
  return out;
}
export const childSitemaps = (xml) => [...xml.matchAll(/<sitemap>[\s\S]*?<loc>\s*([^<]+?)\s*<\/loc>/g)].map((m) => decode(m[1]));

// ---------- text helpers ----------
export const norm = (s) => String(s || '').toLowerCase()
  .replace(/[ً-ٰٟـ]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
  .replace(/^(روايه|كتاب|ديوان|سلسله)\s+/, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
export function isbn13(s) {
  s = String(s || '').replace(/[^0-9Xx]/g, '');
  if (s.length === 13) return /^97[89]/.test(s) ? s : null;
  if (s.length !== 10) return null;
  const b = '978' + s.slice(0, 9); let t = 0;
  for (let i = 0; i < 12; i++) t += +b[i] * (i % 2 ? 3 : 1);
  return b + ((10 - (t % 10)) % 10);
}
export function slug(s, max = 40) {
  const t = String(s || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return t.slice(0, max).replace(/-$/, '');
}
export function hash(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; } return h.toString(36); }
