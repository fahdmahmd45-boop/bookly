import sharp from 'sharp';

// A cover found for a scanned barcode comes straight from Google Books or Open Library, which now and then hand back
// the publisher's logo, an «image not available» picture or a wide banner instead of the book. These checks run before
// such a picture is shown as the cover: a wrong cover is worse than none (the book then shows its plain placeholder and
// the reader can add the real photo). They follow the catalogue importer's rules (scripts/import/requests.mjs, coverCheck),
// a little looser on size because the stores' thumbnails are small.
const MAX_BYTES = 6 * 1024 * 1024;
const MIN_W = 120;
const RATIO: [number, number] = [0.5, 0.85];   // width ÷ height of a book front
const HOSTS = /(^|\.)(books\.google\.com|googleusercontent\.com|covers\.openlibrary\.org|archive\.org)$/i;

export type CoverVerdict = { ok: true; w: number; h: number } | { ok: false; why: string };

export async function coverVerdict(bytes: Uint8Array): Promise<CoverVerdict> {
  if (!bytes.length || bytes.length > MAX_BYTES) return { ok: false, why: 'size' };
  try {
    const img = sharp(bytes, { limitInputPixels: 40_000_000, failOn: 'error', animated: false });
    const m = await img.metadata();
    if (!m.format || !['jpeg', 'png', 'webp', 'gif'].includes(m.format)) return { ok: false, why: 'not an image' };
    const turned = (m.orientation || 1) >= 5;
    const w = (turned ? m.height : m.width) || 0, h = (turned ? m.width : m.height) || 0;
    if (!w || !h) return { ok: false, why: 'no size' };
    if (w < MIN_W) return { ok: false, why: `too small (${w}px)` };
    const r = w / h;
    if (r < RATIO[0] || r > RATIO[1]) return { ok: false, why: `shape ${r.toFixed(2)}` };
    const st = await img.stats();
    // a logo on white, or a «not available» picture, is a few flat colours: very little detail in it
    if (st.entropy < 2 || st.channels.every((c) => c.stdev < 6)) return { ok: false, why: `flat (detail ${st.entropy.toFixed(2)})` };
    return { ok: true, w, h };
  } catch {
    return { ok: false, why: 'unreadable' };
  }
}

// the address if the picture there passes, else null. Only the stores' own hosts are fetched, over https.
export async function vetCover(url: string | null | undefined): Promise<string | null> {
  if (!url) return null;
  let u: URL;
  try { u = new URL(url); } catch { return null; }
  if (u.protocol !== 'https:' || !HOSTS.test(u.hostname)) return null;
  try {
    const r = await fetch(u, { signal: AbortSignal.timeout(4000), headers: { 'User-Agent': 'Booksle (book discovery)' } });
    const type = r.headers.get('content-type') || '';
    if (!r.ok || !type.startsWith('image/') || Number(r.headers.get('content-length') || 0) > MAX_BYTES) return null;
    const v = await coverVerdict(new Uint8Array(await r.arrayBuffer()));
    return v.ok ? url : null;
  } catch {
    return null;
  }
}
