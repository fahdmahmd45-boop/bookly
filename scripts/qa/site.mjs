// Live-site check at phone size: every main page, console errors, failed requests, broken images, layout overflow.
import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
const BASE = process.env.SITE || 'https://readbookly.vercel.app';
await mkdir('qa-out', { recursive: true });
const b = await chromium.launch();
const report = [];
for (const scheme of ['dark', 'light']) {
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: scheme });
  const errs = [], fails = [];
  p.on('pageerror', (e) => errs.push(e.message.slice(0, 200)));
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  p.on('requestfailed', (r) => fails.push(r.url().slice(0, 140) + ' ' + (r.failure()?.errorText || '')));
  p.on('response', (r) => { if (r.status() >= 400) fails.push(r.status() + ' ' + r.url().slice(0, 140)); });
  await p.goto(BASE + '/#home', { waitUntil: 'networkidle' }); await p.waitForTimeout(2500);
  const firstBook = await p.evaluate(() => { const W = window.BOOKLY_DATA?.W || []; const list = Array.isArray(W) ? W : Object.values(W); return { n: list.length, id: list[0]?.id }; }).catch(() => ({}));
  const routes = ['home', 'browse', 'advisor', 'library', 'me', firstBook.id ? 'book-' + firstBook.id : null, 'browse'].filter(Boolean);
  for (const r of routes) {
    errs.length = 0; fails.length = 0;
    await p.evaluate((h) => { location.hash = h; }, '#' + r); await p.waitForTimeout(2500);
    for (let y = 0; y < 6; y++) { await p.mouse.wheel(0, 1200); await p.waitForTimeout(400); }
    await p.waitForTimeout(1200);
    const s = await p.evaluate(() => {
      const imgs = [...document.images].filter((i) => i.complete && i.offsetParent !== null);
      const broken = imgs.filter((i) => i.naturalWidth === 0).map((i) => i.src.slice(0, 120));
      const wide = [...document.querySelectorAll('body *')].filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && (r.right > innerWidth + 2 || r.left < -2) && getComputedStyle(el).position !== 'fixed'; }).slice(0, 5).map((el) => el.tagName + '.' + (el.className || '').toString().slice(0, 30));
      return { imgs: imgs.length, broken, overflowX: document.documentElement.scrollWidth > innerWidth + 1, wide, text: document.querySelector('#view')?.innerText.slice(0, 80) };
    });
    await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(300);
    await p.screenshot({ path: `qa-out/${scheme}-${r.replace(/[^\w-]/g, '_')}.png` });
    report.push({ scheme, route: r, ...s, errors: [...new Set(errs)], failed: [...new Set(fails)].slice(0, 10) });
  }
  // catalogue numbers
  if (scheme === 'dark') report.push({ catalogue: await p.evaluate(() => { const D = window.BOOKLY_DATA || {}; const W = Object.values(D.W || {}); const E = W.flatMap((w) => w.e || w.eds || []); return { works: W.length, keys: Object.keys(D).join(','), sample: JSON.stringify(W[0]).slice(0, 300) }; }) });
  await p.close();
}
await writeFile('qa-out/report.json', JSON.stringify(report, null, 1));
console.log(JSON.stringify(report, null, 1));
await b.close();
