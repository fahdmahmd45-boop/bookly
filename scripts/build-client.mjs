// Minifies the vanilla client scripts (client/*.js → public/*.js) and records content hashes
// so pages can reference them with long-lived, immutable caching.
import { transform, build } from 'esbuild';
import { copyFile, mkdir } from 'node:fs/promises';
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const files = ['app', 'reveal', 'share', 'impw'];   // impw: the library-import file reader (a Web Worker)
const out = {};
for (const f of files) {
  let src = await readFile(`client/${f}.js`, 'utf8');
  if (f === 'app') src = src.replace('/*@SOCIAL@*/', await readFile('client/social.js', 'utf8')).replace('/*@IMPORT@*/', await readFile('client/import.js', 'utf8')).replace('/*@COVER@*/', await readFile('client/cover.js', 'utf8')).replace('/*@SESS@*/', await readFile('client/sessions.js', 'utf8')).replace('/*@TOUR@*/', await readFile('client/tour.js', 'utf8'));
  const { code } = await transform(src, { minify: true, target: 'es2020', legalComments: 'none', charset: 'utf8' });
  await writeFile(`public/${f}.js`, code);
  out[f] = createHash('sha1').update(code).digest('hex').slice(0, 10);
  console.log(`client/${f}.js ${(Buffer.byteLength(src) / 1024).toFixed(1)}KB → public/${f}.js ${(Buffer.byteLength(code) / 1024).toFixed(1)}KB`);
}
await writeFile('lib/assets.json', JSON.stringify(out) + '\n');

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
