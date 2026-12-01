// Minifies the vanilla client scripts (client/*.js → public/*.js) and records content hashes
// so pages can reference them with long-lived, immutable caching.
import { transform } from 'esbuild';
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const files = ['app', 'reveal'];
const out = {};
for (const f of files) {
  const src = await readFile(`client/${f}.js`, 'utf8');
  const { code } = await transform(src, { minify: true, target: 'es2020', legalComments: 'none', charset: 'utf8' });
  await writeFile(`public/${f}.js`, code);
  out[f] = createHash('sha1').update(code).digest('hex').slice(0, 10);
  console.log(`client/${f}.js ${(Buffer.byteLength(src) / 1024).toFixed(1)}KB → public/${f}.js ${(Buffer.byteLength(code) / 1024).toFixed(1)}KB`);
}
await writeFile('lib/assets.json', JSON.stringify(out) + '\n');
