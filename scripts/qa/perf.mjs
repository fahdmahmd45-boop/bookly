// Speed check of the live site as a phone sees it (4x slower CPU, mobile network): load timings,
// what was downloaded, long main-thread tasks, and how long each page switch takes.
import { chromium } from 'playwright';
const BASE = process.env.SITE || 'https://readbookly.vercel.app';
const out = {};
// 1) server: how fast the main endpoints answer, warm and cached
for (const path of ['/', '/api/catalog', '/app.js?probe=' + Date.now()]) {
  const runs = [];
  for (let i = 0; i < 4; i++) {
    const t = performance.now(); const r = await fetch(BASE + path, { headers: { 'accept-encoding': 'gzip, br' } });
    const ttfb = performance.now() - t; const buf = await r.arrayBuffer();
    runs.push({ status: r.status, ttfb: Math.round(ttfb), total: Math.round(performance.now() - t), kb: Math.round(buf.byteLength / 1024), cache: r.headers.get('x-vercel-cache'), cc: r.headers.get('cache-control'), enc: r.headers.get('content-encoding') });
  }
  out['server ' + path.split('?')[0]] = runs;
}
const b = await chromium.launch();
async function phone(label, fn) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  const p = await ctx.newPage(); const cdp = await ctx.newCDPSession(p);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 70, downloadThroughput: 12e6 / 8, uploadThroughput: 4e6 / 8 });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const res = []; p.on('response', async (r) => { try { const h = await r.allHeaders(); res.push({ url: r.url().replace(BASE, '').slice(0, 90), type: r.request().resourceType(), kb: Math.round(+(h['content-length'] || 0) / 1024), status: r.status() }); } catch {} });
  await p.addInitScript(() => { window.__lt = []; new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__lt.push(Math.round(e.duration)))).observe({ type: 'longtask', buffered: true });
    window.__lcp = 0; new PerformanceObserver((l) => { const e = l.getEntries().pop(); window.__lcp = Math.round(e.startTime); }).observe({ type: 'largest-contentful-paint', buffered: true }); });
  out[label] = await fn(p, res); await ctx.close();
}
await phone('cold load (phone)', async (p, res) => {
  const t = Date.now(); await p.goto(BASE + '/#home', { waitUntil: 'load' }); const loadMs = Date.now() - t;
  await p.waitForFunction(() => document.querySelectorAll('#view .bc, #view .bw').length > 3, null, { timeout: 30000 }).catch(() => {});
  const homeReady = Date.now() - t; await p.waitForTimeout(3000);
  const nav = await p.evaluate(() => { const n = performance.getEntriesByType('navigation')[0]; return { ttfb: Math.round(n.responseStart), dcl: Math.round(n.domContentLoadedEventEnd), load: Math.round(n.loadEventEnd) }; });
  const m = await p.evaluate(() => ({ lcp: window.__lcp, longTasks: window.__lt.length, longTaskMs: window.__lt.reduce((a, b) => a + b, 0), worst: Math.max(0, ...window.__lt), dom: document.querySelectorAll('*').length, imgs: document.images.length,
    res: performance.getEntriesByType('resource').map((r) => ({ u: r.name.replace(location.origin, '').slice(0, 80), ms: Math.round(r.duration), kb: Math.round(r.transferSize / 1024), dkb: Math.round(r.decodedBodySize / 1024) })).sort((a, b) => b.ms - a.ms).slice(0, 12) }));
  const byType = {}; res.forEach((r) => { byType[r.type] = byType[r.type] || { n: 0 }; byType[r.type].n++; });
  return { loadMs, homeReady, ...nav, ...m, requests: res.length, byType };
});
await phone('page switches (phone)', async (p) => {
  await p.goto(BASE + '/#home', { waitUntil: 'load' }); await p.waitForTimeout(4000);
  const id = await p.evaluate(() => (document.querySelector('#view a.bc') || {}).getAttribute?.('href'));
  const times = {};
  for (const h of ['#browse', '#library', '#advisor', id || '#browse', '#home', '#me']) {
    await p.evaluate(() => { window.__lt = []; });
    const t = await p.evaluate(async (h) => { const s = performance.now(); location.hash = h; await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); return Math.round(performance.now() - s); }, h);
    await p.waitForTimeout(1500);
    times[h] = { firstPaintMs: t, longTaskMs: await p.evaluate(() => window.__lt.reduce((a, b) => a + b, 0)), dom: await p.evaluate(() => document.querySelectorAll('#view *').length) };
  }
  const scroll = await p.evaluate(async () => { location.hash = '#browse'; await new Promise((r) => setTimeout(r, 1200)); window.__lt = []; for (let i = 0; i < 10; i++) { scrollBy(0, 600); await new Promise((r) => setTimeout(r, 120)); } await new Promise((r) => setTimeout(r, 800)); return { longTasks: window.__lt.length, longTaskMs: window.__lt.reduce((a, b) => a + b, 0) }; });
  return { times, scrollBrowse: scroll };
});
console.log(JSON.stringify(out, null, 1));
await b.close();
