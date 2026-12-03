// Exports every work with no description into CSV batches for the ChatGPT description pass.
// Batches go to data/descriptions/batches/batch-NN.csv, books with covers first. Ids in data/descriptions/exclude.txt are skipped.
import { writeFile, readFile, mkdir, rm } from 'node:fs/promises';
import { dbAll, log } from './lib.mjs';

const SIZE = Number(process.argv[2] || 100);
const root = new URL('../../data/descriptions/', import.meta.url);
const exclude = new Set((await readFile(new URL('exclude.txt', root), 'utf8').catch(() => '')).split('\n').map((s) => s.trim()).filter((s) => s && !s.startsWith('#')));

const works = (await dbAll('works?select=id,author_key,description,year,cats&order=id')).filter((w) => !(w.description || '').trim() && !exclude.has(w.id));
const eds = await dbAll('editions?select=work_id,lang,title,translator,publisher,isbn13,cover_url&order=id');
const authors = new Map((await dbAll('authors?select=key,name_ar,name_en')).map((a) => [a.key, a]));
const items = await dbAll('import_items?select=work_id,url,raw&work_id=not.is.null&order=id');
const urlOf = new Map();
for (const it of items) { const u = it.url || it.raw?.canonical; if (u && !urlOf.has(it.work_id)) urlOf.set(it.work_id, u); }
const edsOf = new Map();
for (const e of eds) (edsOf.get(e.work_id) || edsOf.set(e.work_id, []).get(e.work_id)).push(e);

const rows = works.map((w) => {
  const es = (edsOf.get(w.id) || []).sort((a, b) => (b.lang === 'ar') - (a.lang === 'ar') || !!b.cover_url - !!a.cover_url);
  const ar = es.find((e) => e.lang === 'ar'), en = es.find((e) => e.lang === 'en'), e = es[0] || {};
  const a = authors.get(w.author_key) || {};
  return {
    cover: es.some((x) => x.cover_url) ? 1 : 0,
    id: w.id, title_ar: ar?.title || '', title_en: en?.title || '', author_ar: a.name_ar || '', author_en: a.name_en || '',
    translator: e.translator || '', publisher: e.publisher || '', isbn: es.map((x) => x.isbn13).filter(Boolean).join(' '),
    year: w.year || '', category: (w.cats || [])[0] || '', store_url: urlOf.get(w.id) || ''
  };
}).sort((a, b) => b.cover - a.cover || a.id.localeCompare(b.id));

const cols = ['id', 'title_ar', 'title_en', 'author_ar', 'author_en', 'translator', 'publisher', 'isbn', 'year', 'category', 'store_url'];
const q = (v) => { const s = String(v ?? ''); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const dir = new URL('batches/', root);
await rm(dir, { recursive: true, force: true }); await mkdir(dir, { recursive: true });
let n = 0;
for (let i = 0; i < rows.length; i += SIZE) {
  n++;
  const part = rows.slice(i, i + SIZE);
  await writeFile(new URL(`batch-${String(n).padStart(2, '0')}.csv`, dir), '﻿' + [cols.join(','), ...part.map((r) => cols.map((c) => q(r[c])).join(','))].join('\n') + '\n');
}
log(`${rows.length} works without a description → ${n} batches of ${SIZE} (excluded ${exclude.size})`);
