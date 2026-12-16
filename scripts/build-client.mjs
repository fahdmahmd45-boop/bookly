// Minifies the vanilla client scripts (client/*.js → public/*.js) and records content hashes
// so pages can reference them with long-lived, immutable caching.
import { transform, build } from 'esbuild';
import { copyFile, mkdir } from 'node:fs/promises';
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const files = ['app', 'reveal', 'share', 'impw', 'ccw'];   // impw: the library-import file reader (a Web Worker); ccw: the book-cover finder (a module Web Worker)

// English bundles (public/<file>.en.js): the same minified code with every Arabic text segment swapped through
// i18n/en.json. A segment is a run of text between quotes, tags or ${ } that holds Arabic letters. What isn't in the
// dictionary stays Arabic and is listed in .i18n/todo.json, so the build itself shows how much is left.
const DICT = JSON.parse(await readFile('i18n/en.json', 'utf8'));
const SEG = /[^'"`<>{}\n]*[\u0600-\u06FF][^'"`<>{}\n]*/g;
const SKIP = new Set(DICT.skip || []);
const TODO = {};
for (const [k, v] of Object.entries({ ...DICT.segments, ...DICT.phrases })) {
  if (/['"`\\]|\$\{/.test(v) && !(k in (DICT.phrases || {}))) throw new Error(`i18n/en.json: no quotes, backticks or backslashes in «${k}» → «${v}»`);
}
const PHRASES = Object.entries(DICT.phrases || {}).sort((a, b) => b[0].length - a[0].length);
function toEnglish(code, file) {
  for (const [k, v] of PHRASES) code = code.split(k).join(v);
  code = code.replace(SEG, (seg, at) => {
    const t = seg.trim();
    if (DICT.segments[t] != null) return seg.slice(0, seg.indexOf(t)) + DICT.segments[t] + seg.slice(seg.indexOf(t) + t.length);
    // Regexes and expressions that happen to hold Arabic (search normalisation, intent matching) are code, never UI text.
    if (!SKIP.has(t) && !/=|\.(replace|test|split)\(/.test(t)) { const e = TODO[t] || (TODO[t] = { n: 0, file, at: code.slice(Math.max(0, at - 60), at + seg.length + 40) }); e.n++; }
    return seg;
  });
  // Arabic guillemets read oddly in English text; the one regex that matches them was escaped by a phrase above.
  code = code.replace(/«/g, '“').replace(/»/g, '”');
  try { new Function(code); } catch (e) { throw new Error(`public/${file}.en.js does not parse: ${e.message}`); }
  return code;
}
const out = {};
for (const f of files) {
  let src = await readFile(`client/${f}.js`, 'utf8');
  if (f === 'app') src = src.replace('/*@SOCIAL@*/', await readFile('client/social.js', 'utf8')).replace('/*@IMPORT@*/', await readFile('client/import.js', 'utf8')).replace('/*@COVER@*/', await readFile('client/cover.js', 'utf8')).replace('/*@SESS@*/', await readFile('client/sessions.js', 'utf8')).replace('/*@TOUR@*/', await readFile('client/tour.js', 'utf8'))
    // «رفّي» themes: the measurements live once, in public/shelves/shelves.json, beside the images they describe
    .replace('/*@SHELF@*/', (await readFile('client/shelf.js', 'utf8')).replace('/*@SHELVES@*/', 'const SHELVES=' + JSON.stringify(JSON.parse(await readFile('public/shelves/shelves.json', 'utf8'))) + ';'));
  const { code } = await transform(src, { minify: true, target: 'es2020', legalComments: 'none', charset: 'utf8' });
  await writeFile(`public/${f}.js`, code);
  out[f] = createHash('sha1').update(code).digest('hex').slice(0, 10);
  // ccw is an ES module with no text in it: no English bundle (and new Function can't parse «export»)
  if (f === 'ccw') { console.log(`client/${f}.js → public/${f}.js ${(Buffer.byteLength(code) / 1024).toFixed(1)}KB`); continue; }
  // the app's English bundle carries the catalogue vocabulary (categories, moods…) it swaps in at start (see DATA_EN)
  const en = (f === 'app' ? `window.BOOKLY_DATA_EN=${JSON.stringify(DICT.data || {})};` : '') + toEnglish(code, f);
  await writeFile(`public/${f}.en.js`, en);
  out[f + '.en'] = createHash('sha1').update(en).digest('hex').slice(0, 10);
  console.log(`client/${f}.js ${(Buffer.byteLength(src) / 1024).toFixed(1)}KB → public/${f}.js ${(Buffer.byteLength(code) / 1024).toFixed(1)}KB`);
}
// The shelf pictures (public/shelves) get one version for the lot: their links carry it, so the service worker can keep
// them on the phone (the shelf then draws with no network) and a changed picture reaches everyone.
{ const { readdir } = await import('node:fs/promises'); const h = createHash('sha1');
  for (const t of (await readdir('public/shelves', { withFileTypes: true })).filter((d) => d.isDirectory()).map((d) => d.name).sort())
    for (const f of (await readdir(`public/shelves/${t}`)).sort()) { h.update(`${t}/${f}`); h.update(await readFile(`public/shelves/${t}/${f}`)); }
  out.shelves = h.digest('hex').slice(0, 10); }
await writeFile('lib/assets.json', JSON.stringify(out) + '\n');
await mkdir('.i18n', { recursive: true });
await writeFile('.i18n/todo.json', JSON.stringify(TODO, null, 1) + '\n');
console.log(`English: ${Object.keys(TODO).length} Arabic segments still untranslated (.i18n/todo.json)`);

// Barcode decoder for browsers without a native BarcodeDetector (iPhone Safari): ZXing-C++ compiled to WebAssembly, self-hosted.
await mkdir('public/vendor', { recursive: true });
await build({
  stdin: {
    contents: `import { BarcodeDetector, prepareZXingModule } from 'barcode-detector/ponyfill';
      prepareZXingModule({ overrides: { locateFile: (path, prefix) => path.endsWith('.wasm') ? '/vendor/zxing_reader.wasm' : prefix + path } });
      window.BarcodeDetectorPolyfill = BarcodeDetector;`,
    resolveDir: process.cwd(), loader: 'js'
  },
  bundle: true, minify: true, format: 'iife', target: 'es2020', outfile: 'public/vendor/barcode-detector-3.2.5.js', legalComments: 'none', logLevel: 'warning'
});
await copyFile('node_modules/zxing-wasm/dist/reader/zxing_reader.wasm', 'public/vendor/zxing_reader.wasm');
console.log('vendor barcode-detector + wasm ready');
