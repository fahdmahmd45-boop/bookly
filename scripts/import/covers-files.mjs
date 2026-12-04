// Covers kept as files in data/covers/files (list.json: [{edition, file}]): each is uploaded and set on its edition,
// only if the edition has no cover yet, then sent back for the cover check.
import { readFile } from 'node:fs/promises';
import { db, uploadCover, coverProblem, log } from './lib.mjs';

const dir = new URL('../../data/covers/files/', import.meta.url);
const list = JSON.parse(await readFile(new URL('list.json', dir), 'utf8'));
let ok = 0;
for (const it of list) {
  try {
    const bytes = await readFile(new URL(it.file, dir));
    const why = await coverProblem(bytes);
    if (why) { log(`${it.file}: ${why}`); continue; }
    const url = await uploadCover(`manual/ed-${it.edition}.jpg`, bytes, 'image/jpeg');
    await db(`editions?id=eq.${it.edition}&cover_url=is.null`, { method: 'PATCH', prefer: 'return=minimal', body: { cover_url: url, thumb_url: null, cover_check: null } });
    log(`${it.edition} ${it.book || ''}: cover set`); ok++;
  } catch (e) { log(`${it.file}: ${e.message}`); }
}
log(`covers from files: ${ok}/${list.length}`);
