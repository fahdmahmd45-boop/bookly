// Puts researched descriptions into works that have none yet. Reads every data/descriptions/apply/*.json
// ([{id, description, source_url}]) and never overwrites a description that is already there.
import { readdir, readFile } from 'node:fs/promises';
import { db, log } from './lib.mjs';

const DIR = new URL('../../data/descriptions/apply/', import.meta.url);
let put = 0, had = 0, missing = 0, bad = 0;
for (const f of (await readdir(DIR)).filter((x) => x.endsWith('.json')).sort()) {
  const rows = JSON.parse(await readFile(new URL(f, DIR), 'utf8'));
  for (const r of rows) {
    const d = String(r.description || '').trim();
    if (!r.id || d.length < 80 || d.length > 600) { bad++; continue; }
    const id = encodeURIComponent(r.id);
    const done = await db(`works?id=eq.${id}&or=(description.is.null,description.eq.)`, { method: 'PATCH', body: { description: d, desc_source: 'chatgpt' }, prefer: 'return=representation' });
    if (done && done.length) put++;
    else { const w = await db(`works?id=eq.${id}&select=id`); w && w.length ? had++ : missing++; }
  }
  log(`${f}: done`);
}
log(`descriptions added ${put}, already had one ${had}, not in the catalog ${missing}, rejected ${bad}`);
