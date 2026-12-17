// Swap the cover of a book already in the catalogue for a better one: data/picks/cover-fixes.json lists
// { work_id, url, crop?: [left, top, width, height] } — the publisher's or a store's image, and where the cover sits
// inside it when the image is wider (a social card with white bands). Each cover is checked like an imported one,
// shrunk the same way (uploadCover) and set on every edition of that work; the old address goes to cover_rejected.
import { readFile } from 'node:fs/promises';
import { db, get, uploadCover, coverProblem, log } from './lib.mjs';

let sharp = null;
try { sharp = (await import('sharp')).default; } catch {}

export async function fixCovers() {
  const list = JSON.parse(await readFile(new URL('../../data/picks/cover-fixes.json', import.meta.url), 'utf8'));
  for (const f of list) {
    if (!f?.work_id || !/^https?:\/\//.test(f.url || '')) { log(`cover fix skipped: ${JSON.stringify(f)}`); continue; }
    const img = await get(f.url, { type: 'bytes', delay: 400, timeout: 120000 }).catch(() => null);
    if (!img) { log(`cover fix ${f.work_id}: could not download`); continue; }
    let bytes = img.bytes;
    if (f.crop) {
      if (!sharp) { log(`cover fix ${f.work_id}: needs sharp to crop`); continue; }
      const [left, top, width, height] = f.crop;
      bytes = await sharp(bytes).extract({ left, top, width, height }).jpeg({ quality: 92 }).toBuffer();
    }
    const why = await coverProblem(bytes);
    if (why) { log(`cover fix ${f.work_id}: ${why}`); continue; }
    const eds = await db(`editions?work_id=eq.${encodeURIComponent(f.work_id)}&select=id,cover_url`);
    if (!eds?.length) { log(`cover fix ${f.work_id}: no edition`); continue; }
    const url = await uploadCover(`fix/${f.work_id}.jpg`, bytes, 'image/jpeg');
    for (const e of eds) {
      await db(`editions?id=eq.${e.id}`, { method: 'PATCH', prefer: 'return=minimal',
        body: { cover_url: url, thumb_url: null, cover_check: null, cover_rejected: e.cover_url || null, cover_note: 'replaced by hand: ' + f.url } });
    }
    log(`cover fix ${f.work_id}: ${url}`);
  }
}
