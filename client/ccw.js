/* ---------- the cover finder (client/ccw.js → public/ccw.js) ----------
   Runs in a module Web Worker, so the camera screen never waits on it: on an iPhone the detectors held the page's
   main thread long enough for iOS to drop the camera screen for a moment, again and again. The same file is
   imported on the page as a fallback when a worker can't start (find() below).
   Scanic (public/vendor/scanic-1.8.0/, MIT) finds the cover's corners: its small neural detector
   (public/vendor/scanic-ml-0.2.0/, ~3.4MB once, then cached, on our own origin: the photo never leaves the phone)
   copes with a book held in a hand or a dim room; the classic edge detector is exact on clean edges.
   Live frames: the neural one, the classic one only if it found nothing. The full photo: both, and when they agree
   (every corner within 6% of the diagonal) the classic corners are kept, otherwise the neural ones.
   Message in {id, bmp: ImageBitmap, live}; out {id, corners|null, dark}. */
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

/* img: an ImageBitmap or a canvas; corners in its pixels */
export async function find(img, live) {
  const w = img.width, h = img.height, sc = await scanner();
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
    const { id, bmp, live } = e.data || {}; let out = { corners: null, dark: false };
    try { out = await find(bmp, live) } catch (x) {}
    try { bmp.close() } catch (x) {}
    self.postMessage({ id, ...out });
  };
}
