/* ---------- the cover finder (client/ccw.js → public/ccw.js) ----------
   Runs in a module Web Worker, so the camera screen never waits on it: on an iPhone the detectors held the page's
   main thread long enough for iOS to drop the camera screen for a moment, again and again. The same file is
   imported on the page as a fallback when a worker can't start (find() below).
   Scanic (public/vendor/scanic-1.8.0/, MIT) finds the cover's corners: its small neural detector
   (public/vendor/scanic-ml-0.2.0/, ~3.4MB once, then cached, on our own origin: the photo never leaves the phone)
   copes with a book held in a hand or a dim room; the classic edge detector is exact on clean edges.
   Live frames: the neural one, the classic one only if it found nothing. The full photo: both, and when they agree
   (every corner within 6% of the diagonal) the classic corners are kept, otherwise the neural ones.
   The full photo: first the book's own shape, from a small segmentation network (shape() below).
   Message in {id, bmp: ImageBitmap, live, spine}; out {id, corners|null, dark}. */
const K = ['topLeft', 'topRight', 'bottomRight', 'bottomLeft'];
const ML = { detector: 'ml', ml: { assetBaseUrl: '/vendor/scanic-ml-0.2.0/', minScore: .5 } };
let SC = null, ML_OFF = false;

const area = c => { const P = K.map(k => c[k]); let a = 0; for (let i = 0; i < 4; i++) { const p = P[i], n = P[(i + 1) % 4]; a += p.x * n.y - n.x * p.y } return Math.abs(a) / 2 };
/* a cover is a convex four-sided shape inside the picture: not smaller than a tenth of it (a sticker, a label),
   not two corners on the picture's own edge (a dim photo can give the whole frame), every angle 50°–130° and
   opposite sides alike (a book seen at a slant, not a kite or a triangle) */
export function isCover(c, w, h) {
  if (!c || !K.every(k => c[k] && Number.isFinite(c[k].x) && Number.isFinite(c[k].y))) return false;
  const P = K.map(k => c[k]);
  if (P.some(p => p.x < -w * .02 || p.x > w * 1.02 || p.y < -h * .02 || p.y > h * 1.02)) return false;
  if (area(c) < w * h * .1 || P.filter(p => p.x < w * .01 || p.x > w * .99 || p.y < h * .01 || p.y > h * .99).length >= 2) return false;
  let sign = 0; const len = [];
  for (let i = 0; i < 4; i++) {
    const a = P[(i + 3) % 4], b = P[i], n = P[(i + 1) % 4], u = { x: a.x - b.x, y: a.y - b.y }, v = { x: n.x - b.x, y: n.y - b.y }, cr = u.x * v.y - u.y * v.x;
    if (!cr || (sign && Math.sign(cr) !== sign)) return false;
    sign = Math.sign(cr);
    const ang = Math.acos(Math.max(-1, Math.min(1, (u.x * v.x + u.y * v.y) / (Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y))))) * 180 / Math.PI;
    if (ang < 50 || ang > 130) return false;
    len.push(Math.hypot(n.x - b.x, n.y - b.y));
  }
  return Math.min(len[0], len[2]) / Math.max(len[0], len[2]) > .55 && Math.min(len[1], len[3]) / Math.max(len[1], len[3]) > .55;
}

async function scanner() {
  if (!SC) { const m = await import('/vendor/scanic-1.8.0/scanic.js'); const s = new m.Scanner(); await s.initialize(); SC = s }
  return SC;
}

/* a dark picture (mean brightness under 55 of 255): the camera screen says so */
function dark(img) {
  try {
    const c = new OffscreenCanvas(24, 24), x = c.getContext('2d'); x.drawImage(img, 0, 0, 24, 24);
    const d = x.getImageData(0, 0, 24, 24).data; let t = 0;
    for (let i = 0; i < d.length; i += 4) t += d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11;
    return t / (d.length / 4) < 55;
  } catch (e) { return false }
}

/* ---------- the book's own shape (the full photo only) ----------
   What the well-known scanner apps moved to: a small network marks which part of the picture is the object (here U²-Net
   small, public/vendor/u2netp-1, 4.5MB, run by onnxruntime-web on the phone; both are fetched once, on the first photo),
   then geometry turns that shape into four corners:
   1. the blob nearest the middle is the book (with the hand holding it, if any);
   2. its four sides are the four straight lines most of its outline lies on. Fingers over an edge, a rounded corner or
      a thumb are bumps on the outline, not lines, so they don't move a side (a box round the whole blob would follow
      them). Of the lines found, the four that make the shape matching the blob best are kept;
   3. each side is then slid onto the nearest clear edge in the photo itself (sharp), scored by how much of its length
      has an edge, so a covered stretch or one loud patch of table can't pull it away.
   Measured on 111 test photos with known corners (see claude/cover-spine-tool.md) against the detectors above alone. */
const SG = 320; let SEG = null, SEG_OFF = false;
const segNet = () => SEG || (SEG = (async () => {
  const ort = await import('/vendor/ort-1.31.1/ort.wasm.min.mjs'); ort.env.wasm.wasmPaths = '/vendor/ort-1.31.1/'; ort.env.wasm.numThreads = 1;
  return { ort, s: await ort.InferenceSession.create('/vendor/u2netp-1/u2netp.onnx', { executionProviders: ['wasm'] }) };
})().catch(e => { SEG = null; throw e }));
/* 320×320 of 0/1: the object */
async function segMask(img) {
  const { ort, s } = await segNet(), n = SG * SG, c = new OffscreenCanvas(SG, SG), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, SG, SG);
  const d = x.getImageData(0, 0, SG, SG).data, t = new Float32Array(3 * n), M = [.485, .456, .406], D = [.229, .224, .225];
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) t[k * n + i] = (d[i * 4 + k] / 255 - M[k]) / D[k];
  const o = (await s.run({ [s.inputNames[0]]: new ort.Tensor('float32', t, [1, 3, SG, SG]) }))[s.outputNames[0]].data;
  let lo = Infinity, hi = -Infinity; for (let i = 0; i < n; i++) { if (o[i] < lo) lo = o[i]; if (o[i] > hi) hi = o[i] }
  const m = new Uint8Array(n), th = lo + (hi - lo) * .5; for (let i = 0; i < n; i++) m[i] = o[i] > th ? 1 : 0;
  return m;
}
const meet = (p, d, q, e) => { const den = d.x * e.y - d.y * e.x; if (Math.abs(den) < 1e-9) return null; const t = ((q.x - p.x) * e.y - (q.y - p.y) * e.x) / den; return { x: p.x + d.x * t, y: p.y + d.y * t } };
/* the four corners (in the 320 grid, going round) from the mask, or null */
function maskQuad(m, spine) {
  const S = SG, lab = new Int32Array(S * S), st = []; let best = -1, bs = 0;
  for (let i = 0; i < S * S; i++) { if (!m[i] || lab[i]) continue; const id = st.length + 1; let a = 0, sx = 0, sy = 0; const q = [i]; lab[i] = id;
    while (q.length) { const p = q.pop(), x = p % S, y = (p / S) | 0; a++; sx += x; sy += y;
      if (x > 0 && m[p - 1] && !lab[p - 1]) { lab[p - 1] = id; q.push(p - 1) } if (x < S - 1 && m[p + 1] && !lab[p + 1]) { lab[p + 1] = id; q.push(p + 1) }
      if (y > 0 && m[p - S] && !lab[p - S]) { lab[p - S] = id; q.push(p - S) } if (y < S - 1 && m[p + S] && !lab[p + S]) { lab[p + S] = id; q.push(p + S) } }
    const sc = a * (1 - .8 * Math.min(1, Math.hypot(sx / a - S / 2, sy / a - S / 2) / (.5 * Math.hypot(S, S)))); st.push({ a, cx: sx / a, cy: sy / a }); if (sc > bs) { bs = sc; best = id } }
  if (best < 0 || st[best - 1].a < 24) return null;
  const B = st[best - 1], on = (x, y) => x >= 0 && y >= 0 && x < S && y < S && lab[y * S + x] === best, all = [];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (on(x, y) && !(on(x - 1, y) && on(x + 1, y) && on(x, y - 1) && on(x, y + 1))) all.push({ x, y });
  /* the blob's own box, turned the way the blob lies: a spine is a thin bar, too small in this grid for its short ends to
     count as lines, and a bar's box is the bar */
  const box = () => { let xx = 0, xy = 0, yy = 0, n = 0; for (let i = 0; i < S * S; i++) if (lab[i] === best) { const u = i % S - B.cx, v = ((i / S) | 0) - B.cy; xx += u * u; xy += u * v; yy += v * v; n++ }
    const a = .5 * Math.atan2(2 * xy, xx - yy), dx = Math.cos(a), dy = Math.sin(a); let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (const p of all) { const s = (p.x - B.cx) * dx + (p.y - B.cy) * dy, t = (p.x - B.cx) * -dy + (p.y - B.cy) * dx; if (s < a0) a0 = s; if (s > a1) a1 = s; if (t < b0) b0 = t; if (t > b1) b1 = t }
    const at = (s, t) => ({ x: B.cx + dx * s - dy * t, y: B.cy + dy * s + dx * t }); return [at(a0, b0), at(a1, b0), at(a1, b1), at(a0, b1)] };
  if (all.length < 12) return null;
  if (spine || all.length < 40) return box();
  const stp = Math.max(1, Math.floor(all.length / 500)), P = all.filter((_, i) => i % stp === 0), N = P.length, tol = Math.hypot(S, S) * .006, left = new Uint8Array(N).fill(1), lines = [];
  let seed = 12345; const rnd = n => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n };
  const fit = idx => { let mx = 0, my = 0; for (const i of idx) { mx += P[i].x; my += P[i].y } mx /= idx.length; my /= idx.length; let xx = 0, xy = 0, yy = 0;
    for (const i of idx) { const u = P[i].x - mx, v = P[i].y - my; xx += u * u; xy += u * v; yy += v * v } const a = .5 * Math.atan2(2 * xy, xx - yy); return { x: mx, y: my, dx: Math.cos(a), dy: Math.sin(a) } };
  const near = (L, k) => { const r = []; for (let i = 0; i < N; i++) if (left[i] && Math.abs((P[i].x - L.x) * -L.dy + (P[i].y - L.y) * L.dx) < tol * k) r.push(i); return r };
  for (let it = 0; it < 7; it++) {
    const idx = []; for (let i = 0; i < N; i++) if (left[i]) idx.push(i); if (idx.length < N * .05) break;
    let bn = 0, bl = null;
    for (let t = 0; t < 260; t++) { const p = P[idx[rnd(idx.length)]], q = P[idx[rnd(idx.length)]], L = Math.hypot(q.x - p.x, q.y - p.y); if (L < 12) continue;
      const l = { x: p.x, y: p.y, dx: (q.x - p.x) / L, dy: (q.y - p.y) / L }; let k = 0; for (const i of idx) if (Math.abs((P[i].x - l.x) * -l.dy + (P[i].y - l.y) * l.dx) < tol) k++; if (k > bn) { bn = k; bl = l } }
    if (!bl || bn < N * .045) break;
    let L = fit(near(bl, 1)); const inl = near(L, 1.3); L = fit(inl); let a = Infinity, b = -Infinity; for (const i of inl) { const s = (P[i].x - L.x) * L.dx + (P[i].y - L.y) * L.dy; if (s < a) a = s; if (s > b) b = s }
    L.span = b - a; lines.push(L); for (const i of inl) left[i] = 0;
  }
  if (lines.length < 4) return box();
  let top = -1, out = null; const n = lines.length;
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) for (let c = b + 1; c < n; c++) for (let e = c + 1; e < n; e++) {
    const L = [lines[a], lines[b], lines[c], lines[e]].sort((u, v) => Math.atan2(u.y - B.cy, u.x - B.cx) - Math.atan2(v.y - B.cy, v.x - B.cx)), Q = [];
    for (let i = 0; i < 4; i++) { const u = L[(i + 3) % 4], v = L[i], x = meet(u, { x: u.dx, y: u.dy }, v, { x: v.dx, y: v.dy }); if (!x || x.x < -S * .3 || x.y < -S * .3 || x.x > S * 1.3 || x.y > S * 1.3) break; Q.push(x) }
    if (Q.length < 4) continue;
    let sg = 0, ok = true; for (let i = 0; i < 4; i++) { const p = Q[i], q = Q[(i + 1) % 4], r = Q[(i + 2) % 4], cr = (q.x - p.x) * (r.y - q.y) - (q.y - p.y) * (r.x - q.x); if (!cr || (sg && Math.sign(cr) !== sg)) { ok = false; break } sg = Math.sign(cr) }
    if (!ok) continue;
    /* how well the shape matches the blob (every other pixel), and how much of each side lies on the outline */
    let inter = 0, uni = 0; for (let y = 0; y < S; y += 2) for (let x = 0; x < S; x += 2) { let ins = true; for (let i = 0; i < 4; i++) { const p = Q[i], q = Q[(i + 1) % 4]; if (((q.x - p.x) * (y - p.y) - (q.y - p.y) * (x - p.x)) * sg < 0) { ins = false; break } }
      const o = lab[y * S + x] === best; if (ins && o) inter++; if (ins || o) uni++ }
    let cov = 0; for (let i = 0; i < 4; i++) cov += Math.min(1, L[i].span / Math.max(1, Math.hypot(Q[i].x - Q[(i + 1) % 4].x, Q[i].y - Q[(i + 1) % 4].y))) / 4;
    const sc = inter / Math.max(1, uni) * (.5 + .5 * cov); if (sc > top) { top = sc; out = Q }
  }
  return out || box();
}
/* each side onto the nearest clear edge of the photo; Q: four corners going round, in img pixels */
function edges(img, Q, frac) {
  const W = img.width, H = img.height, k = Math.min(1, 900 / Math.max(W, H)), w = Math.max(2, Math.round(W * k)), h = Math.max(2, Math.round(H * k));
  const cv = new OffscreenCanvas(w, h), x = cv.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h).data, P = Q.map(p => ({ x: p.x * k, y: p.y * k })), cx = (P[0].x + P[1].x + P[2].x + P[3].x) / 4, cy = (P[0].y + P[1].y + P[2].y + P[3].y) / 4, B = Math.hypot(w, h) * (frac || .022);
  const at = (X, Y) => { X = X < 0 ? 0 : X > w - 1 ? w - 1 : X | 0; Y = Y < 0 ? 0 : Y > h - 1 ? h - 1 : Y | 0; return (Y * w + X) * 4 };
  const score = (ax, ay, bx, by, nx, ny) => { let hit = 0, sum = 0; const N = 48;
    for (let i = 0; i < N; i++) { const t = .06 + .88 * i / (N - 1), px = ax + (bx - ax) * t, py = ay + (by - ay) * t; let r = 0, g = 0, b = 0;
      for (let o = 2; o <= 5; o += 1.5) { const p = at(px + nx * o, py + ny * o), q = at(px - nx * o, py - ny * o); r += d[p] - d[q]; g += d[p + 1] - d[q + 1]; b += d[p + 2] - d[q + 2] }
      const e = (Math.abs(r) + Math.abs(g) + Math.abs(b)) / 3; if (e > 22) hit++; sum += Math.min(e, 60) }
    return hit / N + sum / N / 600 };
  const L = [];
  for (let i = 0; i < 4; i++) { const a = P[i], b = P[(i + 1) % 4], len = Math.hypot(b.x - a.x, b.y - a.y) || 1; let nx = -(b.y - a.y) / len, ny = (b.x - a.x) / len; if ((cx - a.x) * nx + (cy - a.y) * ny < 0) { nx = -nx; ny = -ny }
    let best = -1, ua = 0, ub = 0;
    for (let u = -B; u <= B; u += 1) for (let t = -B * .45; t <= B * .45; t += 1.5) { const s = score(a.x + nx * (u - t), a.y + ny * (u - t), b.x + nx * (u + t), b.y + ny * (u + t), nx, ny) - (Math.abs(u) + Math.abs(t)) / B * .12; if (s > best) { best = s; ua = u - t; ub = u + t } }
    if (best <= .25) ua = ub = 0;   /* no clear edge near this side: it stays where the shape put it */
    L.push([{ x: a.x + nx * ua, y: a.y + ny * ua }, { x: b.x + nx * ub, y: b.y + ny * ub }]) }
  const out = []; for (let i = 0; i < 4; i++) { const u = L[(i + 3) % 4], v = L[i], c = meet(u[0], { x: u[1].x - u[0].x, y: u[1].y - u[0].y }, v[0], { x: v[1].x - v[0].x, y: v[1].y - v[0].y }); if (!c) return Q; out.push({ x: Math.min(W, Math.max(0, c.x / k)), y: Math.min(H, Math.max(0, c.y / k)) }) }
  return out;
}
/* a spine: convex, inside the picture, and 3 or more times longer than wide (it may be a small part of the photo) */
function isSpine(c, w, h) { const P = K.map(k => c[k]); if (P.some(p => !Number.isFinite(p.x) || !Number.isFinite(p.y))) return false;
  const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), a = (d(P[0], P[1]) + d(P[2], P[3])) / 2, b = (d(P[1], P[2]) + d(P[3], P[0])) / 2;
  return Math.min(a, b) > Math.hypot(w, h) * .008 && Math.max(a, b) / Math.max(1, Math.min(a, b)) >= 3 }
export async function shape(img, spine) {
  const w = img.width, h = img.height, q = maskQuad(await segMask(img), spine); if (!q) return null;
  const c = named(edges(img, q.map(p => ({ x: p.x * w / SG, y: p.y * h / SG }))));
  return (spine ? isSpine(c, w, h) : isCover(c, w, h)) ? c : null;
}
/* four points going round, as named corners: going round from the one nearest the picture's top-left, clockwise on screen */
function named(Q) {
  let s = 0; for (let i = 1; i < 4; i++) if (Q[i].x + Q[i].y < Q[s].x + Q[s].y) s = i; Q = [0, 1, 2, 3].map(i => Q[(s + i) % 4]);
  if ((Q[1].x - Q[0].x) * (Q[2].y - Q[1].y) - (Q[1].y - Q[0].y) * (Q[2].x - Q[1].x) < 0) Q = [Q[0], Q[3], Q[2], Q[1]];
  return Object.fromEntries(K.map((k, i) => [k, Q[i]]));
}
/* The reader aimed at the cover (the frame on the camera screen, or the corners the live finder gave when they sat in the
   frame): the corners stay where they put them, and each side is only moved onto the clear edge close to it, first
   with a wide reach and then a narrow one. Nothing is looked for elsewhere in the picture, so another book or the
   table's pattern can't pull the cover away; with no clear edge near a side, the side stays on the frame. */
export function refine(img, q) {
  let Q = K.map(k => ({ x: q[k].x, y: q[k].y }));
  Q = edges(img, Q, .07); Q = edges(img, Q, .02);
  const c = named(Q);
  return isCover(c, img.width, img.height) ? c : null;
}

/* img: an ImageBitmap or a canvas; corners in its pixels. spine: looking for a book's spine (the full photo only) */
export async function find(img, live, spine) {
  const w = img.width, h = img.height;
  /* the full photo: the book's own shape first; no clear shape (or the network can't load: offline, an old phone): the
     corner detectors below, as before */
  if (!live && !SEG_OFF) { try { const c = await shape(img, spine); if (c) return { corners: c, dark: false } } catch (e) { SEG_OFF = true } }
  if (spine) return { corners: null, dark: false };   /* a spine is not a document: the page's own spine finder takes over */
  const sc = await scanner();
  let ml = null, cl = null;
  if (!ML_OFF) { try { const r = await sc.scan(img, { mode: 'detect', ...ML }); if (r && r.success && isCover(r.corners, w, h)) ml = r.corners } catch (e) { ML_OFF = true } }
  if (!(live && ml)) {
    try { const r = await sc.scan(img, { mode: 'detect', maxProcessingDimension: live ? 720 : 1000, minDetectionConfidence: live ? .5 : undefined }); if (r && r.success && isCover(r.corners, w, h)) cl = r.corners } catch (e) {}
  }
  let corners = ml || cl;
  if (ml && cl) { const dg = Math.hypot(w, h); corners = K.every(k => Math.hypot(ml[k].x - cl[k].x, ml[k].y - cl[k].y) < dg * .06) ? cl : ml }
  return { corners: corners && Object.fromEntries(K.map(k => [k, { x: corners[k].x, y: corners[k].y }])), dark: corners ? false : dark(img) };
}

if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  self.onmessage = async e => {
    const { id, bmp, live, spine, region } = e.data || {}; let out = { corners: null, dark: false };
    try { out = region ? { corners: refine(bmp, region), dark: false } : await find(bmp, live, spine) } catch (x) {}
    try { bmp.close() } catch (x) {}
    self.postMessage({ id, ...out });
  };
}
