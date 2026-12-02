// Checks the ISBNs that came from Open Library search. That search returns ISBNs for the whole work (every
// edition, audiobooks included), so the one picked may not be a printed book: Fahrenheit 451 got an audiobook's.
// Each ISBN is looked up as an edition; it's removed when that edition is an audiobook/ebook/CD or isn't found.
// Usage: node scripts/import/olisbn.mjs [limit] [--apply]   (without --apply it only reports)
import { db, get, log } from './lib.mjs';

const apply = process.argv.includes('--apply');
const limit = Number(process.argv.find((a) => /^\d+$/.test(a)) || 1000);
const NOT_PRINT = /audio|cd|mp3|cassette|e-?book|kindle|electronic|digital|online/i;

const eds = await db(`editions?select=id,work_id,title,isbn&source=eq.ol&isbn=not.is.null&order=id&limit=${limit}`);
const out = { checked: 0, print: 0, notPrint: [], notFound: [], failed: 0 };
for (const e of eds) {
  out.checked++;
  let j = null;
  try { j = await get(`https://openlibrary.org/isbn/${e.isbn}.json`, { type: 'json', delay: 700 }); } catch (err) { out.failed++; continue; }
  const fmt = j ? String(j.physical_format || '') : '';
  const bad = !j ? 'not found' : NOT_PRINT.test(fmt) ? fmt : null;
  if (!bad) { out.print++; continue; }
  (j ? out.notPrint : out.notFound).push(`${e.work_id} ${e.isbn} (${bad})`);
  if (apply) await db(`editions?id=eq.${e.id}`, { method: 'PATCH', prefer: 'return=minimal', body: { isbn: null } });
}
log(`${apply ? 'APPLIED' : 'DRY RUN'}: checked ${out.checked}, printed ${out.print}, not printed ${out.notPrint.length}, not found ${out.notFound.length}, lookup failed ${out.failed}`);
console.log('not printed:\n' + out.notPrint.join('\n'));
console.log('not found:\n' + out.notFound.join('\n'));
