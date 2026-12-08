/* Library import: reads the export file in a Web Worker, so a broken or hostile file can't freeze the page (the page
   stops this worker after a time limit). Every file is treated as hostile:
   - the content decides the type, not the name: a zip that is an .xlsx (starts «PK»), or UTF-8 text for CSV; any
     other bytes (binary, another encoding) are refused
   - caps: the page refuses files over 5 MB; here at most 20,000 rows, and for .xlsx at most 64 zip entries and 50 MB
     unzipped (checked before and while unzipping: zip bombs stop early)
   - every cell is plain text: control characters removed, trimmed, length-capped. Nothing is evaluated; the page
     escapes it on display.
   In: {buf: ArrayBuffer}. Out: {ok:true, src:'gr'|'sg', recs:[…]} or {ok:false, err:'type'|'rows'|'empty'|'cols'|'zip'}. */
const ROWS = 20000, ZIP_ENTRIES = 64, ZIP_MAX = 50 * 1024 * 1024;
const fail = (err) => { throw Object.assign(new Error(err), { imp: err }); };

/* one cell as safe plain text (\n kept only where a field may hold paragraphs) */
const CTRL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F​-‏‪-‮⁦-⁩]/g;
const cell = (s, max, lines) => {
  s = String(s ?? '').replace(CTRL, '');
  if (!lines) s = s.replace(/[\r\n\t]+/g, ' ');
  return s.trim().slice(0, max);
};

function isbn13(s) {
  s = String(s || '').replace(/[^0-9Xx]/g, '').toUpperCase();
  if (s.length === 13 && /^\d{13}$/.test(s)) return s;
  if (s.length !== 10 || !/^\d{9}[\dX]$/.test(s)) return null;
  const b = '978' + s.slice(0, 9);
  let t = 0;
  for (let i = 0; i < 12; i++) t += +b[i] * (i % 2 ? 3 : 1);
  return b + ((10 - (t % 10)) % 10);
}

/* RFC 4180: quoted fields may hold commas, quotes ("") and line breaks */
function csvRows(text) {
  const out = []; let row = [], f = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++ } else q = false } else f += c }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(f); f = '' }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(f); f = '';
      if (row.length > 1 || row[0]) { out.push(row); if (out.length > ROWS + 1) fail('rows') }
      row = [];
    } else f += c;
  }
  if (f !== '' || row.length) { row.push(f); out.push(row) }
  return out;
}

/* A file opened and saved again in Excel often comes back with its Arabic garbled («Ø£ÙŠØ§Ù…» for «أيام»): the UTF-8
   bytes were read as Windows-1252. Mapping the characters back to those bytes and reading them as UTF-8 restores
   the text; anything that doesn't round-trip is left as it was. */
const CP1252 = { 0x20AC: 0x80, 0x201A: 0x82, 0x192: 0x83, 0x201E: 0x84, 0x2026: 0x85, 0x2020: 0x86, 0x2021: 0x87, 0x2C6: 0x88, 0x2030: 0x89, 0x160: 0x8A, 0x2039: 0x8B, 0x152: 0x8C, 0x17D: 0x8E, 0x2018: 0x91, 0x2019: 0x92, 0x201C: 0x93, 0x201D: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97, 0x2DC: 0x98, 0x2122: 0x99, 0x161: 0x9A, 0x203A: 0x9B, 0x153: 0x9C, 0x17E: 0x9E, 0x178: 0x9F };
function unmoji(s) {
  if (!/[Â-ß][\u0080-¿Œ-™]/.test(s)) return s;
  const b = [];
  for (const ch of s) { const o = ch.codePointAt(0); if (o < 256) b.push(o); else if (CP1252[o]) b.push(CP1252[o]); else return s }
  try { return new TextDecoder('utf-8', { fatal: true }).decode(new Uint8Array(b)) } catch (e) { return s }
}

/* a review exported with line breaks as <br/> (and the odd tag): plain text with its paragraphs */
const impText = (s) => String(s || '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>\s*<p[^>]*>/gi, '\n\n').replace(/<[^>]+>/g, '')
  .replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
  .replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();

const ST = { read: 'read', 'currently-reading': 'reading', 'to-read': 'want' };
/* one record per book, whichever app the file came from (column names as the two apps export them) */
function impRecords(rows) {
  if (!rows || rows.length < 2) fail('empty');
  if (rows.length > ROWS + 1) fail('rows');
  const H = rows[0].map((h) => String(h || '').replace(/^﻿/, '').trim()), col = (n) => H.indexOf(n);
  const get = (r, n) => { const i = col(n); return i < 0 ? '' : unmoji(String(r[i] ?? '')) };
  const date = (s) => {
    s = cell(s, 40);
    if (/^\d{5}(\.\d+)?$/.test(s)) return new Date(Date.UTC(1899, 11, 30) + Math.floor(+s) * 864e5).toISOString().slice(0, 10);   // an Excel date
    const m = s.match(/^(\d{4})[\/-](\d{1,2})[\/-](\d{1,2})/);
    return m && +m[2] >= 1 && +m[2] <= 12 && +m[3] >= 1 && +m[3] <= 31 ? `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}` : '';
  };
  const gr = col('Exclusive Shelf') >= 0 && col('Title') >= 0, sg = col('Read Status') >= 0 && col('Title') >= 0;
  if (!gr && !sg) fail('cols');
  const recs = [];
  for (const r of rows.slice(1)) {
    const t = cell(get(r, 'Title'), 300); if (!t) continue;
    const isbns = (gr ? [get(r, 'ISBN13'), get(r, 'ISBN')] : [get(r, 'ISBN/UID')]).map(isbn13).filter(Boolean);
    const rate = +cell(gr ? get(r, 'My Rating') : get(r, 'Star Rating'), 8) || 0;
    const shelf = cell(gr ? get(r, 'Exclusive Shelf') : get(r, 'Read Status'), 60).toLowerCase();
    recs.push({
      t, a: cell(gr ? get(r, 'Author') : get(r, 'Authors').split(',')[0], 200), isbns: [...new Set(isbns)], st: ST[shelf] || null,
      r: rate >= 1 && rate <= 5 ? Math.round(rate * 2) / 2 : 0, fin: date(gr ? get(r, 'Date Read') : get(r, 'Last Date Read')), at: date(get(r, 'Date Added')),
      own: gr ? +cell(get(r, 'Owned Copies'), 8) > 0 : /^y/i.test(cell(get(r, 'Owned?'), 8)),
      fav: gr && /(^|[,\s])favou?rites?($|[,\s])/i.test(cell(get(r, 'Bookshelves'), 2000)),
      rev: cell(impText(gr ? get(r, 'My Review') : get(r, 'Review')), 5000, 1), sp: gr && /^(true|yes|1)$/i.test(cell(get(r, 'Spoiler'), 8)),
      notes: gr ? cell(impText(get(r, 'Private Notes')), 5000, 1) : ''
    });
  }
  if (!recs.length) fail('empty');
  return { src: gr ? 'gr' : 'sg', recs };
}

/* .xlsx (the same export saved by Excel or Numbers) is a zip of XML: only the first sheet and the shared strings are
   read, as a plain table. No XML parser runs on it: values are picked out with patterns and entity-decoded. */
const XENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const xdec = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (m, e) => e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : +e.slice(1)) : XENT[e.toLowerCase()]);
async function inflate(raw, limit) {
  const rd = new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), parts = [];
  let n = 0;
  for (;;) {
    const { done, value } = await rd.read(); if (done) break;
    n += value.length; if (n > limit) { rd.cancel(); fail('zip') }
    parts.push(value);
  }
  const u = new Uint8Array(n); let o = 0; for (const p of parts) { u.set(p, o); o += p.length }
  return u;
}
async function xlsxRows(buf) {
  const u = new Uint8Array(buf), dv = new DataView(buf), files = {}, td = new TextDecoder('utf-8', { fatal: true });
  let e = -1;
  for (let i = u.length - 22; i >= Math.max(0, u.length - 65558); i--) if (dv.getUint32(i, true) === 0x06054b50) { e = i; break }
  if (e < 0) fail('type');
  const n = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true);
  if (n > ZIP_ENTRIES) fail('zip');
  let total = 0;
  for (let k = 0; k < n; k++) {
    if (p + 46 > u.length || dv.getUint32(p, true) !== 0x02014b50) fail('type');
    const m = dv.getUint16(p + 10, true), cs = dv.getUint32(p + 20, true), us = dv.getUint32(p + 24, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), lo = dv.getUint32(p + 42, true);
    total += us; if (total > ZIP_MAX) fail('zip');
    files[new TextDecoder().decode(u.subarray(p + 46, p + 46 + nl))] = { m, cs, us, lo };
    p += 46 + nl + xl + cl;
  }
  let left = ZIP_MAX;
  const read = async (name) => {
    const f = files[name]; if (!f) return '';
    if (f.lo + 30 > u.length) fail('type');
    const s = f.lo + 30 + dv.getUint16(f.lo + 26, true) + dv.getUint16(f.lo + 28, true), raw = u.subarray(s, s + f.cs);
    const lim = Math.min(left, f.us || left);
    const bytes = f.m === 0 ? raw : f.m === 8 ? await inflate(raw, lim) : fail('zip');
    left -= bytes.length;
    try { return td.decode(bytes) } catch (err) { fail('type') }
  };
  const sheet = Object.keys(files).filter((f) => /^xl\/worksheets\/sheet\d+\.xml$/.test(f)).sort((a, b) => parseInt(a.match(/\d+/)) - parseInt(b.match(/\d+/)))[0];
  if (!sheet) fail('type');
  const tOf = (x) => [...x.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => xdec(m[1])).join('');
  const ss = [...(await read('xl/sharedStrings.xml')).matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => tOf(m[1]));
  const colN = (ref) => { let c = 0; for (const ch of ref.replace(/\d+/g, '')) c = c * 26 + ch.charCodeAt(0) - 64; return Math.min(c - 1, 200) };
  const rows = [];
  for (const rm of (await read(sheet)).matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
    const row = [];
    for (const cm of rm[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const at = cm[1], body = cm[2] || '', r = (at.match(/\br="([A-Z]+)\d*"/) || [])[1] || 'A', t = (at.match(/\bt="(\w+)"/) || [])[1];
      const v = (body.match(/<v>([\s\S]*?)<\/v>/) || [])[1];
      row[colN(r)] = t === 's' ? ss[+v] || '' : t === 'inlineStr' ? tOf(body) : v != null ? xdec(v) : '';
    }
    rows.push(Array.from(row, (x) => x ?? ''));
    if (rows.length > ROWS + 1) fail('rows');
  }
  return rows;
}

self.onmessage = async ({ data }) => {
  try {
    const buf = data && data.buf;
    if (!(buf instanceof ArrayBuffer) || !buf.byteLength) fail('empty');
    const h = new Uint8Array(buf, 0, Math.min(4, buf.byteLength));
    let rows;
    if (h[0] === 0x50 && h[1] === 0x4b && h[2] === 0x03 && h[3] === 0x04) {
      if (typeof DecompressionStream === 'undefined') fail('type');
      rows = await xlsxRows(buf);
    } else {
      let text;
      try { text = new TextDecoder('utf-8', { fatal: true }).decode(buf) } catch (e) { fail('type') }   // not UTF-8 text
      text = text.replace(/^﻿/, '');
      if (/[\u0000-\u0008\u000E-\u001F]/.test(text.slice(0, 65536))) fail('type');                     // binary bytes
      rows = csvRows(text);
    }
    postMessage({ ok: true, ...impRecords(rows) });
  } catch (e) {
    postMessage({ ok: false, err: (e && e.imp) || 'type' });
  }
};
