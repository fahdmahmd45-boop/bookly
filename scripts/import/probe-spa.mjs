// Diagnostic only: for a single-page-app site, list its scripts and the API addresses its code calls.
const UA = 'BooklyBot/1.0 (+https://readbookly.vercel.app; book discovery, not a store)';
const base = process.argv[2];
const get = async (u) => { const r = await fetch(u, { headers: { 'User-Agent': UA } }); return { s: r.status, t: await r.text(), ct: r.headers.get('content-type') }; };
const home = await get(base);
console.log('HOME', home.s, home.t.replace(/\s+/g, ' ').slice(0, 2500));
const srcs = [...home.t.matchAll(/<script[^>]+src="([^"]+)"/g)].map((m) => new URL(m[1], base).href);
console.log('SCRIPTS', srcs);
for (const s of srcs) {
  const js = await get(s);
  console.log('\nJS', s, js.s, 'len', js.t.length);
  const urls = [...new Set([...js.t.matchAll(/["'`](https?:\/\/[^"'`\s]{6,160}|\/api\/[^"'`\s]{1,120}|\/rest\/[^"'`\s]{1,120}|\/graphql[^"'`\s]{0,80})["'`]/g)].map((m) => m[1]))];
  console.log('URLS', urls.slice(0, 80));
  for (const k of ['supabase', 'firebase', 'firestore', 'strapi', 'sanity', 'contentful', 'apiKey', 'anon', 'books', 'product', 'isbn']) {
    const i = js.t.indexOf(k);
    if (i >= 0) console.log('CTX', k, JSON.stringify(js.t.slice(Math.max(0, i - 160), i + 200)));
  }
}

// Supabase-backed apps: which project and tables the site reads (the public key itself is not printed)
for (const s of srcs.filter((x) => x.startsWith(base))) {
  const js = (await get(s)).t;
  const proj = [...new Set([...js.matchAll(/https:\/\/([a-z0-9]{20})\.supabase\.co/g)].map((m) => m[1]))];
  const hasKey = /sb_publishable_[A-Za-z0-9_-]{20,}|eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}/.test(js);
  const tables = [...new Set([...js.matchAll(/\.from\(\s*["'`]([a-z0-9_]+)["'`]\s*\)/g)].map((m) => m[1]))];
  const selects = [...new Set([...js.matchAll(/\.select\(\s*["'`]([^"'`]{1,300})["'`]/g)].map((m) => m[1]))];
  console.log('SUPA', s, { proj, hasKey, tables, selects: selects.slice(0, 20) });
}

// lazy chunks: where the book list lives
{
  const main = srcs.find((x) => x.startsWith(base) && /index-/.test(x));
  const js = (await get(main)).t;
  const chunks = [...new Set([...js.matchAll(/["'`](?:\.\/|\/assets\/|assets\/)([A-Za-z0-9_.-]+\.js)["'`]/g)].map((m) => new URL('/assets/' + m[1], base).href))];
  console.log('CHUNKS', chunks.length, chunks.slice(0, 40));
  const scan = (name, t) => {
    const imgs = (t.match(/supabase\.co\/storage\/v1\/object\/public\/[^"'`\s]+/g) || []);
    const keys = ['title', 'title_ar', 'titleAr', 'author', 'author_ar', 'authorAr', 'isbn', 'pages', 'cover', 'year', 'category', 'price'];
    const counts = Object.fromEntries(keys.map((k) => [k, (t.match(new RegExp('[{,]\\s*"?' + k + '"?\\s*:', 'g')) || []).length]));
    console.log('SCAN', name, 'len', t.length, 'storage imgs', imgs.length, counts, 'img buckets', [...new Set(imgs.map((u) => u.split('/').slice(5, 6)[0]))]);
    const i = t.search(/[{,]\s*"?(title_ar|titleAr|author)"?\s*:/);
    if (i >= 0) console.log('SAMPLE', name, JSON.stringify(t.slice(Math.max(0, i - 200), i + 700)));
  };
  scan('main', js);
  for (const c of chunks.slice(0, 40)) { const r = await get(c); if (r.s === 200) scan(c, r.t); }
  for (const p of ['/books', '/ar/books']) { const r = await get(new URL(p, base).href); console.log('PAGE', p, r.s, r.t.length); }
}
