/* Bookly — the reveal ("الكشف").
   Three books wrapped in kraft paper burst in, orbit each other, snap into a row, each with a
   handwritten clue from the reading partner (a blind date with a book). Pick one: it zooms in and
   you tear the paper with your finger; the torn strip stays attached and hangs/sways under gravity,
   a long strip rips off and falls, and once most is gone the rest drops as one sheet.
   Don't like it? Swipe it right and the next one comes in.
   Loaded on demand by app.js; exposes window.BooklyReveal.mount(host, opts). */
(() => {
'use strict';
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

/* ---------------- kraft wrapping paper (procedural) ---------------- */
const PAPERS=[{base:'#b8894f',acc:'#e0782f'},{base:'#a87a45',acc:'#f2c14e'},{base:'#bf9560',acc:'#c23b2e'}];
const CW=600,CH=900;
const noise=(()=>{const c=document.createElement('canvas');c.width=c.height=160;const x=c.getContext('2d'),d=x.createImageData(160,160);for(let i=0;i<d.data.length;i+=4){const v=Math.random()*255;d.data[i]=d.data[i+1]=d.data[i+2]=v;d.data[i+3]=26}x.putImageData(d,0,0);return c})();
function paint(ctx,P){ctx.save();ctx.fillStyle=P.base;ctx.fillRect(0,0,CW,CH);
  ctx.fillStyle=ctx.createPattern(noise,'repeat');ctx.fillRect(0,0,CW,CH);
  for(let i=0;i<1700;i++){ctx.strokeStyle=Math.random()<.5?'rgba(70,40,15,.13)':'rgba(245,215,165,.12)';ctx.lineWidth=rnd(.8,1.8);const x=rnd(0,CW),y=rnd(0,CH),a=rnd(0,6.28),l=rnd(6,22);ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+Math.cos(a)*l,y+Math.sin(a)*l);ctx.stroke()}
  const folds=[[0,CH*rnd(.2,.27),CW,CH*rnd(.2,.27)],[CW*rnd(.1,.16),0,CW*rnd(.1,.16),CH],[0,CH*rnd(.76,.82),CW,CH*rnd(.76,.82)]];
  folds.forEach(([a,b,c,d])=>{ctx.lineWidth=2.5;ctx.strokeStyle='rgba(55,32,10,.26)';ctx.beginPath();ctx.moveTo(a,b);ctx.lineTo(c,d);ctx.stroke();ctx.strokeStyle='rgba(255,232,190,.16)';ctx.beginPath();ctx.moveTo(a+3,b+3);ctx.lineTo(c+3,d+3);ctx.stroke()});
  ctx.save();ctx.translate(CW*.5,CH*.5);ctx.rotate(rnd(-.18,-.06));ctx.font='40px '+getComputedStyle(document.body).fontFamily;ctx.textAlign='center';ctx.fillStyle='rgba(55,32,10,.17)';ctx.fillText('Bookly',0,0);ctx.restore();
  const g=ctx.createRadialGradient(CW*.35,CH*.3,40,CW*.5,CH*.5,820);g.addColorStop(0,'rgba(255,240,215,.12)');g.addColorStop(.6,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,0,0,.22)');ctx.fillStyle=g;ctx.fillRect(0,0,CW,CH);
  ctx.strokeStyle='rgba(0,0,0,.22)';ctx.lineWidth=6;ctx.strokeRect(0,0,CW,CH);ctx.restore()}
const RIM = '#eadfc8';            // paper core colour that shows on torn edges
const BACK = [242, 231, 208];     // the inside of the wrapping paper (seen on torn strips)

/* ---------------- sound ---------------- */
const Snd = {
  on: (() => { try { return localStorage.getItem('bookly-snd') !== '0'; } catch (e) { return true; } })(),
  ac() {
    // iPhone mutes Web Audio while the ring/silent switch is on unless the page asks for media playback
    try { if (navigator.audioSession && navigator.audioSession.type !== 'playback') navigator.audioSession.type = 'playback'; } catch (e) {}
    try {
      const a = window.__booklyAC || (window.__booklyAC = new (window.AudioContext || window.webkitAudioContext)());
      if (a.state === 'suspended') a.resume();
      return a;
    } catch (e) { return null; }
  },
  buf: null,
  noise(a) {
    if (this.buf) return this.buf;
    const n = a.sampleRate * 1.6, b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0);
    let crack = 0;
    for (let i = 0; i < n; i++) {
      if (Math.random() < 0.0016) crack = rnd(0.6, 1.4);           // fibre snaps
      crack *= 0.993;
      d[i] = (Math.random() * 2 - 1) * (0.35 + crack);
    }
    return (this.buf = b);
  },
  tear: null,
  tearStart() {
    if (!this.on) return; const a = this.ac(); if (!a || this.tear) return;
    try {
      const s = a.createBufferSource(); s.buffer = this.noise(a); s.loop = true; s.loopStart = rnd(0, 1);
      const bp = a.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = rnd(1900, 2800); bp.Q.value = 0.8;
      const hp = a.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 450;
      const g = a.createGain(); g.gain.value = 0;
      s.connect(bp).connect(hp).connect(g).connect(a.destination); s.start();
      this.tear = { s, g, bp, a };
    } catch (e) {}
  },
  tearSpeed(v) {
    const t = this.tear; if (!t) return;
    const now = t.a.currentTime;
    t.g.gain.setTargetAtTime(clamp(v / 26, 0, 0.6), now, 0.025);
    t.bp.frequency.setTargetAtTime(1500 + clamp(v * 40, 0, 2200), now, 0.05);
  },
  tearEnd() {
    const t = this.tear; if (!t) return; this.tear = null;
    try { t.g.gain.setTargetAtTime(0, t.a.currentTime, 0.04); t.s.stop(t.a.currentTime + 0.3); } catch (e) {}
  },
  burst(len, f0, f1, vol) {
    if (!this.on) return; const a = this.ac(); if (!a) return;
    try {
      const s = a.createBufferSource(); s.buffer = this.noise(a);
      const bp = a.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.7;
      const t = a.currentTime; bp.frequency.setValueAtTime(f0, t); bp.frequency.exponentialRampToValueAtTime(f1, t + len);
      const g = a.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.001, t + len);
      s.connect(bp).connect(g).connect(a.destination); s.start(t, rnd(0, 1)); s.stop(t + len + 0.05);
    } catch (e) {}
  },
  rip() { this.burst(0.42, 3200, 900, 0.6); setTimeout(() => this.burst(0.28, 2600, 1200, 0.45), 110); },
  snap() { this.burst(0.16, 2400, 1300, 0.5); },
  whoosh() { this.burst(0.7, 260, 1800, 0.28); },
  pop(f = 520) {
    if (!this.on) return; const a = this.ac(); if (!a) return;
    try {
      const o = a.createOscillator(), g = a.createGain(), t = a.currentTime;
      o.type = 'sine'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.55, t + 0.12);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      o.connect(g).connect(a.destination); o.start(t); o.stop(t + 0.2);
    } catch (e) {}
  }
};
const svg = (d) => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const IC = { x: svg('<path d="M6 6l12 12M18 6L6 18"/>'), on: svg('<path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>'), off: svg('<path d="M11 5 6 9H3v6h3l5 4z"/><path d="M22 9l-6 6M16 9l6 6"/>') };
const buzz = (ms) => { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} };

/* ---------------- falling paper layer ---------------- */
const Fall = {
  layer: null, items: [], raf: 0,
  ensure() {
    if (this.layer && this.layer.isConnected) return;
    this.layer = document.createElement('div'); this.layer.className = 'rv2-fall'; document.body.appendChild(this.layer);
  },
  // el: a canvas already sized in CSS px; (x,y) = its top-left on screen
  drop(el, x, y, o = {}) {
    this.ensure(); el.classList.add('rv2-bit'); this.layer.appendChild(el);
    this.items.push({ el, x, y, vx: o.vx ?? rnd(-1.6, 1.6), vy: o.vy ?? rnd(-3.5, -1), r: o.r ?? 0, vr: o.vr ?? rnd(-3, 3),
      fx: rnd(0, 6.28), fs: rnd(0.07, 0.13), amp: o.amp ?? rnd(35, 70), g: o.g ?? 0.32, drag: o.drag ?? 0.985, t: 0 });
    if (!this.raf) this.raf = requestAnimationFrame(() => this.step());
  },
  step() {
    const H = innerHeight + 200;
    this.items = this.items.filter((p) => {
      p.t++; p.vy = Math.min(p.vy + p.g, 7.5); p.vx *= p.drag;
      const flut = Math.sin(p.t * p.fs + p.fx);
      p.x += p.vx + flut * 1.3; p.y += p.vy * (0.75 + 0.25 * Math.abs(Math.cos(p.t * p.fs + p.fx))); p.r += p.vr;
      p.el.style.transform = `translate3d(${p.x}px,${p.y}px,0) rotate(${p.r}deg) rotateX(${flut * p.amp}deg) rotateY(${Math.cos(p.t * p.fs * 0.7) * p.amp * 0.6}deg)`;
      if (p.y > H || p.t > 420) { p.el.remove(); return false; }
      return true;
    });
    this.raf = this.items.length ? requestAnimationFrame(() => this.step()) : 0;
  },
  clear() { this.items.forEach((p) => p.el.remove()); this.items = []; }
};

/* ---------------- torn strips: hang from where the tear stopped, sway, then fall ---------------- */
function makeStrips(root) {
  const layer = document.createElement('div'); layer.className = 'rv2-layer'; root.appendChild(layer);
  const cv = document.createElement('canvas'); layer.appendChild(cv);
  const x = cv.getContext('2d'); let list = [], sheets = [], raf = 0, W = 0, H = 0, dpr = 1;
  const size = () => { const r = root.getBoundingClientRect(); dpr = Math.min(2, devicePixelRatio || 1); W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px'; };
  size();
  const G = 1700, DAMP = 0.986;
  const local = (cx, cy) => { const r = root.getBoundingClientRect(); return { x: cx - r.left, y: cy - r.top }; };
  const step = (dt) => {
    for (const s of list) {
      const N = s.nodes;
      for (const n of N) { if (n.pin) continue; const vx = (n.x - n.px) * DAMP, vy = (n.y - n.py) * DAMP; n.px = n.x; n.py = n.y; n.x += vx; n.y += vy + G * dt * dt; }
      for (let it = 0; it < 8; it++) for (let i = 0; i < N.length - 1; i++) {
        const a = N[i], b = N[i + 1], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, f = (d - s.rest[i]) / d;
        if (a.pin && b.pin) continue;
        if (a.pin) { b.x -= dx * f; b.y -= dy * f; } else if (b.pin) { a.x += dx * f; a.y += dy * f; }
        else { a.x += dx * f / 2; a.y += dy * f / 2; b.x -= dx * f / 2; b.y -= dy * f / 2; }
      }
      // paper resists sharp folds: soft constraint across every second node keeps the strip a band, not a rope
      for (let it = 0; it < 3; it++) for (let i = 0; i < N.length - 2; i++) {
        const a = N[i], b = N[i + 2], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, r2 = (s.rest[i] + s.rest[i + 1]) * 0.96;
        if (d >= r2) continue; const f = ((d - r2) / d) * 0.35;
        if (a.pin && b.pin) continue;
        if (a.pin) { b.x -= dx * f; b.y -= dy * f; } else if (b.pin) { a.x += dx * f; a.y += dy * f; }
        else { a.x += dx * f / 2; a.y += dy * f / 2; b.x -= dx * f / 2; b.y -= dy * f / 2; }
      }
    }
    list = list.filter((s) => s.nodes.some((n) => n.pin || n.y < H + 80));
  };
  const draw = () => {
    x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H);
    for (const s of list) {
      const N = s.nodes, n = N.length; if (n < 2) continue; const L = [], R = [];
      for (let i = 0; i < n; i++) {
        const a = N[Math.max(0, i - 1)], b = N[Math.min(n - 1, i + 1)], dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
        const w = s.w[i] * Math.min(1, 0.35 + i * 0.12);
        L.push([N[i].x + nx * (w + s.jl[i]), N[i].y + ny * (w + s.jl[i])]); R.push([N[i].x - nx * (w + s.jr[i]), N[i].y - ny * (w + s.jr[i])]);
      }
      x.fillStyle = 'rgba(0,0,0,.28)'; x.beginPath(); x.moveTo(L[0][0] + 3, L[0][1] + 6);
      for (let i = 1; i < n; i++) x.lineTo(L[i][0] + 3, L[i][1] + 6);
      for (let i = n - 1; i >= 0; i--) x.lineTo(R[i][0] + 3, R[i][1] + 6);
      x.closePath(); x.fill();
      for (let i = 0; i < n - 1; i++) {
        const a = N[i], b = N[i + 1], l = Math.hypot(b.x - a.x, b.y - a.y) || 1, sy = (b.y - a.y) / l, sx = (b.x - a.x) / l, sh = 0.9 + 0.07 * sy + 0.04 * sx;
        const c = `rgb(${BACK[0] * sh | 0},${BACK[1] * sh | 0},${BACK[2] * sh | 0})`;
        x.fillStyle = c; x.strokeStyle = c; x.lineWidth = 0.6; x.beginPath();
        x.moveTo(L[i][0], L[i][1]); x.lineTo(L[i + 1][0], L[i + 1][1]); x.lineTo(R[i + 1][0], R[i + 1][1]); x.lineTo(R[i][0], R[i][1]); x.closePath(); x.fill(); x.stroke();
      }
      x.strokeStyle = 'rgba(255,251,242,.95)'; x.lineWidth = 1;
      for (const E of [L, R]) { x.beginPath(); x.moveTo(E[0][0], E[0][1]); for (let i = 1; i < n; i++) x.lineTo(E[i][0] + (i % 2 ? 0.6 : -0.6), E[i][1]); x.stroke(); }
    }
  };
  const loop = () => {
    raf = 0; if (!root.isConnected) return;
    step(1 / 120); step(1 / 120); draw();
    sheets = sheets.filter((p) => { p.vy += G / 60; p.y += p.vy / 60; p.x += p.vx / 60; p.r += p.vr / 60;
      p.el.style.transform = `translate3d(${p.x}px,${p.y}px,0) rotate(${p.r}deg)`;
      if (p.y > H + 60) { p.el.remove(); return false; } return true; });
    if (list.length || sheets.length) raf = requestAnimationFrame(loop);
  };
  const kick = () => { if (!raf) raf = requestAnimationFrame(loop); };
  const unpin = (s) => s.nodes.forEach((n) => (n.pin = false));
  return {
    local,
    start(cx, cy, w) { const p = local(cx, cy); const s = { nodes: [{ x: p.x, y: p.y, px: p.x, py: p.y, pin: false }], rest: [], w: [w], jl: [0], jr: [0] }; list.push(s);
      const hanging = list.filter((t) => t !== s && t.nodes.some((n) => n.pin)); if (hanging.length > 3) unpin(hanging[0]);
      kick(); return s; },
    push(s, cx, cy, w) { const p = local(cx, cy), N = s.nodes, last = N[N.length - 1]; last.pin = false;
      s.rest.push(Math.max(2, Math.hypot(p.x - last.x, p.y - last.y))); N.push({ x: p.x, y: p.y, px: p.x, py: p.y, pin: true });
      s.w.push(w); s.jl.push(rnd(-2, 2)); s.jr.push(rnd(-2, 2)); kick(); },
    release(s) { unpin(s); kick(); },
    dropAll() { list.forEach(unpin); kick(); },
    sheet(el, rect) { const p = local(rect.left, rect.top); el.className = ''; el.style.cssText = `position:absolute;left:0;top:0;width:${rect.width}px;height:${rect.height}px;transform-origin:50% 0;will-change:transform;filter:drop-shadow(0 8px 10px rgba(0,0,0,.45))`;
      layer.appendChild(el); sheets.push({ el, x: p.x, y: p.y, vx: rnd(-30, 30), vy: -60, r: 0, vr: rnd(-14, 14) }); kick(); },
    resize: size,
    clear() { list = []; sheets.forEach((p) => p.el.remove()); sheets = []; draw(); }
  };
}

/* ---------------- a wrapped gift ---------------- */
class Gift {
  constructor(rec, i, api, P) {
    this.rec = rec; this.i = i; this.api = api; this.open = !!rec.open;
    this.P = P || PAPERS[i % PAPERS.length];
    // spring state
    this.s = { x: 0, y: 0, z: 0, k: 0.05, r: rnd(-30, 30), o: 0 };
    this.v = { x: 0, y: 0, z: 0, k: 0, r: 0, o: 0 };
    this.t = { ...this.s };
    this.el = document.createElement('div'); this.el.className = 'g' + (this.open ? ' open' : '');
    const w = api.W[rec.id], ed = api.edOf(w);
    this.el.innerHTML = `<div class="g-in">${api.face(w, ed)}<i class="g-shine"></i></div><b class="g-tag"></b>`;
    this.inner = this.el.firstChild;
    this.el.querySelector('.g-tag').textContent = String(rec.hint || '').split(/\s*·\s*/).filter(Boolean).slice(0, 3).join('\n');
    this.cells = new Uint8Array(20 * 30); this.clearedN = 0;
    if (!this.open) this.wrap();
  }
  wrap() {
    this.cv = document.createElement('canvas'); this.cv.width = CW; this.cv.height = CH; this.cv.className = 'g-paper';
    this.ctx = this.cv.getContext('2d', { willReadFrequently: true });
    paint(this.ctx, this.P);
    this.inner.appendChild(this.cv);
    this.wireTear();
  }
  /* --- tearing: the hole follows your finger; the torn strip stays attached where the tear
         stopped and hangs under gravity; a long strip rips off and falls --- */
  wireTear() {
    const cv = this.cv, c = this.ctx; let down = false, last = null, hw = 30, lastT = 0, speed = 0, strip = null, R = null;
    const toPaper = (e) => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * CW / r.width, y: (e.clientY - r.top) * CH / r.height }; };
    const jag = () => rnd(-2.2, 2.2);
    const hasPaper = (p) => p.x >= 0 && p.y >= 0 && p.x < CW && p.y < CH && c.getImageData(p.x | 0, p.y | 0, 1, 1).data[3] > 30;
    const scr = (p) => [R.left + p.x * R.k, R.top + p.y * R.k];
    const seg = (a, b) => {
      const had = hasPaper(b);
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d;
      hw = clamp(hw + rnd(-2.4, 2.7), 26, 42);
      const ah = a.hw ?? hw; b.hw = hw;
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, mh = (ah + hw) / 2;
      const L = (px, py, h) => [px + nx * (h + jag()), py + ny * (h + jag())];
      const Rr = (px, py, h) => [px - nx * (h + jag()), py - ny * (h + jag())];
      const poly = [a.L || L(a.x, a.y, ah), L(mx, my, mh), L(b.x, b.y, hw), Rr(b.x, b.y, hw), Rr(mx, my, mh), a.R || Rr(a.x, a.y, ah)];
      b.L = poly[2]; b.R = poly[3];
      const rimW = rnd(5, 11);
      const rim = [poly[0], L(mx, my, mh + rimW), L(b.x, b.y, hw + rimW), Rr(b.x, b.y, hw + rimW), Rr(mx, my, mh + rimW), poly[5]];
      const path = (q) => { c.beginPath(); q.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); };
      c.globalCompositeOperation = 'source-atop'; c.fillStyle = RIM; path(rim); c.fill();
      c.fillStyle = 'rgba(0,0,0,.10)'; path(rim.map(([x, y]) => [x + 2, y + 3])); c.fill();
      c.globalCompositeOperation = 'destination-out'; c.fillStyle = c.strokeStyle = '#000'; c.lineWidth = 2.5; c.lineJoin = 'round'; path(poly); c.fill(); c.stroke();
      c.globalCompositeOperation = 'source-over'; c.strokeStyle = 'rgba(250,245,234,.9)'; c.lineWidth = 1.2;
      for (let k = 0; k < 4; k++) {
        const side = Math.random() < 0.5 ? 1 : -1, t = Math.random(), px = lerp(a.x, b.x, t), py = lerp(a.y, b.y, t), h = lerp(ah, hw, t) - 0.5, l = rnd(3, 9);
        c.beginPath(); c.moveTo(px + side * nx * h, py + side * ny * h); c.lineTo(px + side * nx * (h - l) + rnd(-2, 2), py + side * ny * (h - l) + rnd(-2, 2)); c.stroke();
      }
      const cx0 = Math.max(0, ((Math.min(a.x, b.x) - hw) / 30) | 0), cx1 = Math.min(19, ((Math.max(a.x, b.x) + hw) / 30) | 0);
      const cy0 = Math.max(0, ((Math.min(a.y, b.y) - hw) / 30) | 0), cy1 = Math.min(29, ((Math.max(a.y, b.y) + hw) / 30) | 0);
      for (let gy = cy0; gy <= cy1; gy++) for (let gx = cx0; gx <= cx1; gx++) {
        const idx = gy * 20 + gx; if (this.cells[idx]) continue;
        const px = gx * 30 + 15, py = gy * 30 + 15, t = clamp(((px - a.x) * dx + (py - a.y) * dy) / (d * d), 0, 1);
        if (Math.hypot(px - (a.x + dx * t), py - (a.y + dy * t)) < hw * 0.9) { this.cells[idx] = 1; this.clearedN++; }
      }
      if (had) {
        if (!strip) { const [sx, sy] = scr(a); strip = this.api.strips.start(sx, sy, hw * R.k); }
        const [sx, sy] = scr(b); this.api.strips.push(strip, sx, sy, hw * R.k);
        if (strip.nodes.length > 62) { this.api.strips.release(strip); Snd.snap(); buzz(10); strip = null; b.L = b.R = null; }
      } else if (strip) strip = null;
    };
    cv.addEventListener('pointerdown', (e) => {
      if (this.open || !this.api.canTear(this)) return;
      e.preventDefault(); e.stopPropagation(); Snd.ac();
      down = true; cv.setPointerCapture(e.pointerId); this.api.touched(this);
      const r = cv.getBoundingClientRect(); R = { left: r.left, top: r.top, k: r.width / CW };
      last = toPaper(e); last.hw = hw; lastT = performance.now(); strip = null; Snd.tearStart(); buzz(8);
    });
    cv.addEventListener('pointermove', (e) => {
      if (!down) return;
      const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
      for (const ev of evs.length ? evs : [e]) {
        const p = toPaper(ev), d = Math.hypot(p.x - last.x, p.y - last.y);
        if (d < 10) continue;
        const now = performance.now(), dt = Math.max(8, now - lastT); lastT = now;
        speed = lerp(speed, (d * R.k) / dt * 16, 0.4);
        const steps = Math.ceil(d / 14);
        for (let s = 1; s <= steps; s++) { const q = { x: lerp(last.x, p.x, s / steps), y: lerp(last.y, p.y, s / steps) }; seg(last, q); last = q; }
        Snd.tearSpeed(speed);
        if (Math.random() < 0.12) buzz(4);
      }
      if (this.cleared() > 0.5) { down = false; strip = null; Snd.tearEnd(); this.rip(); }
    });
    const up = () => {
      if (!down) return; down = false; strip = null; Snd.tearEnd();
      if (!this.open && this.cleared() > 0.5) this.rip();
    };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  }
  cleared() { return this.clearedN / this.cells.length; }
  /* what's left of the paper lets go and drops as one sheet; hanging strips fall with it */
  rip() {
    if (this.open) return; this.open = true; this.rec.open = true;
    Snd.rip(); buzz([12, 30, 18]);
    this.api.strips.dropAll();
    const cv = this.cv;
    if (cv) { const rect = cv.getBoundingClientRect(); if (RM) cv.remove(); else this.api.strips.sheet(cv, rect); }
    this.cv = null; this.ctx = null;
    this.el.classList.add('open', 'just');
    setTimeout(() => this.el.classList.remove('just'), 1200);
    this.api.opened(this);
  }
}

/* ---------------- stage ---------------- */
function mount(host, o) {
  const api = o; // { recs, W, edOf, face, esc, num, aName, summary, onChoose, onRead, onNope, onNotThese, onExit, state }
  const st = api.state || (api.state = {});
  const n = api.recs.length;
  host.innerHTML = `<section class="rv2" data-mode="intro">
    <header class="rv2-top"><button class="rv2-x" id="r2x" aria-label="رجوع">${IC.x}</button><span id="r2t">الكشف</span><button class="rv2-snd" id="r2s" aria-label="الصوت">${Snd.on ? IC.on : IC.off}</button></header>
    <div class="rv2-head"><h1>لفّيت لك ${api.num(n)} ${n === 1 ? 'كتاب' : 'كتب'}</h1><p class="rv2-sub">كل واحد عليه تلميح. اختار اللي شدّك</p></div>
    <div class="rv2-stage" id="r2st"></div>
    <div class="rv2-panel" id="r2p" aria-live="polite"></div>
  </section>`;
  const root = host.firstChild, stage = root.querySelector('#r2st'), panel = root.querySelector('#r2p');
  const strips = makeStrips(root);
  const gapi = {
    strips,
    W: api.W, edOf: api.edOf, face: api.face,
    canTear: (g) => mode === 'focus' && focus === g.i,
    touched: () => { st.touched = true; root.querySelector('.g-hint')?.remove(); },
    opened: (g) => { api.onOpen && api.onOpen(g.rec.id); renderPanel(); }
  };
  if (!st.gifts) { const deck = PAPERS.map((p) => [Math.random(), p]).sort((a, b) => a[0] - b[0]).map((x) => x[1]); st.gifts = api.recs.map((r, i) => new Gift(r, i, gapi, deck[i % deck.length])); }
  const gifts = st.gifts;
  gifts.forEach((g) => { g.api = gapi; stage.appendChild(g.el); g.el.style.zIndex = 1; });

  let mode = st.focus != null ? 'focus' : st.introDone ? 'row' : 'intro', focus = st.focus ?? null;
  let W0 = 0, H0 = 0, FW = 280, rowS = 0.4;
  const measure = () => {
    const r = stage.getBoundingClientRect(); W0 = r.width; H0 = r.height;
    FW = Math.min(W0 * 0.74, (H0 - 34) / 1.5, 330);
    gifts.forEach((g) => { g.el.style.width = FW + 'px'; g.el.style.height = FW * 1.5 + 'px'; g.el.style.marginLeft = -FW / 2 + 'px'; g.el.style.marginTop = -FW * 0.75 + 'px'; });
    const rowW = Math.min((W0 - 28) / 3, 190); rowS = rowW / FW; st.rowW = rowW;
  };
  const rowPos = (i) => { const rowW = FW * rowS, gap = Math.min(14, W0 * 0.03); return { x: (1 - i) * (rowW + gap), y: (i === 1 ? -14 : 6) - FW * rowS * 0.32, k: rowS, r: [5, 0, -5][i] ?? 0, z: 0, o: 1 }; };
  const thumbPos = (i) => { const k = 0.18, w = FW * k, idx = gifts.filter((g) => g.i !== focus).findIndex((g) => g.i === i); return { x: (idx === 0 ? 1 : -1) * Math.min(FW / 2 + w / 2 + 8, W0 / 2 - w * 0.62 - 6), y: H0 / 2 - FW * 1.5 * k / 2 - 4, k, r: idx === 0 ? 8 : -8, z: 0, o: 0.9 }; };
  const setTargets = () => {
    gifts.forEach((g) => {
      if (mode === 'row') Object.assign(g.t, rowPos(g.i));
      else if (mode === 'focus') Object.assign(g.t, g.i === focus ? { x: 0, y: -6, k: 1, r: 0, z: 0, o: 1 } : thumbPos(g.i));
      g.el.classList.toggle('is-focus', mode === 'focus' && g.i === focus);
      g.el.classList.toggle('is-thumb', mode === 'focus' && g.i !== focus);
      g.el.style.zIndex = mode === 'focus' ? (g.i === focus ? 5 : 6) : 1;
    });
    root.dataset.mode = mode;
  };

  /* spring physics loop */
  let raf = 0, orbitT0 = 0, drag = null, lastNow = 0, lastDragAt = 0;
  const K = { x: 170, y: 170, k: 190, r: 140, o: 120, z: 120 }, D = { x: 17, y: 17, k: 17, r: 15, o: 20, z: 16 };
  const tick = (now) => {
    if (!root.isConnected) { raf = 0; return; }
    const fdt = clamp((now - (lastNow || now - 16.7)) / 1000, 0.004, 0.034); lastNow = now;
    if (mode === 'intro') {
      const t = (now - orbitT0) / 1000, R = Math.min(W0 * 0.3, 150), sp = 4.2 * Math.exp(-t * 0.55) + 0.6;
      st.th = (st.th || 0) + sp * fdt;
      gifts.forEach((g, i) => {
        const a = st.th + (i * 6.283) / n, depth = (Math.cos(a) + 1) / 2;
        Object.assign(g.t, { x: Math.sin(a) * R, y: Math.cos(a) * 26 - 10 + Math.sin(t * 3 + i) * 6, k: rowS * (0.72 + depth * 0.55), r: Math.sin(a) * -12, z: depth, o: 0.55 + depth * 0.45 });
        g.el.style.zIndex = 1 + Math.round(depth * 10);
      });
      if (t > (RM ? 0.1 : 2.2)) { mode = 'row'; st.introDone = true; setTargets(); Snd.pop(660); buzz(10); renderPanel(); gifts.forEach((g) => (g.el.style.zIndex = 1)); }
    }
    let moving = mode === 'intro';
    const subs = Math.ceil(fdt / (1 / 120)), dt = fdt / subs;
    gifts.forEach((g) => {
      for (const p of ['x', 'y', 'k', 'r', 'o', 'z']) {
        if (drag && drag.g === g && (p === 'x' || p === 'r')) continue;
        for (let i = 0; i < subs; i++) { const f = -K[p] * (g.s[p] - g.t[p]) - D[p] * g.v[p]; g.v[p] += f * dt; g.s[p] += g.v[p] * dt; }
        if (Math.abs(g.v[p]) > 0.002 || Math.abs(g.s[p] - g.t[p]) > 0.002) moving = true;
      }
      g.el.style.transform = `translate3d(${g.s.x.toFixed(2)}px,${g.s.y.toFixed(2)}px,0) rotate(${g.s.r.toFixed(2)}deg) scale(${Math.max(0.01, g.s.k).toFixed(4)})`;
      g.el.style.opacity = clamp(g.s.o, 0, 1).toFixed(3);
    });
    raf = moving || drag ? requestAnimationFrame(tick) : 0;
    if (!raf) lastNow = 0;
  };
  const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };

  /* ---- panel ---- */
  const renderPanel = () => {
    if (mode === 'intro') { panel.innerHTML = ''; return; }
    if (mode === 'row') {
      const k = gifts.filter((g) => g.open).length;
      panel.innerHTML = `<p class="rv2-say">${k ? `كشفت ${api.num(k)} من ${api.num(n)}. اختار اللي بعده` : 'اضغط على الكتاب اللي شدّك تلميحه'}</p>
        <div class="rv2-acts"><button class="rv2-lnk" id="r2no">مو هذا اللي أبيه</button></div>`;
      panel.querySelector('#r2no').onclick = () => api.onNotThese();
      return;
    }
    const g = gifts[focus], w = api.W[g.rec.id], ed = api.edOf(w);
    if (!g.open) {
      const hint = String(g.rec.hint || '').split(/\s*·\s*/).filter(Boolean).slice(0, 3);
      panel.innerHTML = `${hint.length ? `<div class="rv2-clue">${hint.map(api.esc).join('<br>')}</div>` : ''}<p class="rv2-say">مزّق الورق بإصبعك من أي طرف</p>
        <div class="rv2-acts"><button class="rv2-btn ghost" id="r2rip">افتحه مرة وحدة</button><button class="rv2-btn ghost" id="r2nx">التالي</button></div>`;
      panel.querySelector('#r2rip').onclick = () => { Snd.ac(); g.rip(); };
      panel.querySelector('#r2nx').onclick = () => swipeAway(1);
      if (!st.touched && !root.querySelector('.g-hint')) { const h = document.createElement('div'); h.className = 'g-hint'; h.innerHTML = '<i></i>'; g.inner.appendChild(h); }
      return;
    }
    const lib = api.L(g.rec.id);
    panel.innerHTML = `<div class="rv2-info"><a href="#book-${g.rec.id}" class="rv2-t"${ed.lang === 'en' ? ' dir="ltr"' : ''}>${api.esc(ed.t)}</a><span class="rv2-a">${api.esc(api.aName(w, 'ar'))}</span>
      <p class="rv2-why">${api.esc(g.rec.why || w.d || '')}</p></div>
      <div class="rv2-acts"><button class="rv2-btn pri" id="r2ok">أعتمده</button><button class="rv2-btn" id="r2rd"${lib.st === 'read' ? ' disabled' : ''}>${lib.st === 'read' ? 'قرأته ✓' : 'قرأته'}</button><button class="rv2-btn" id="r2nope">مو لي</button></div>
      <p class="rv2-swipe">اسحب الكتاب يمين عشان اللي بعده →</p>`;
    panel.querySelector('#r2ok').onclick = () => choose(g);
    panel.querySelector('#r2rd').onclick = () => { api.onRead(g.rec.id); renderPanel(); };
    panel.querySelector('#r2nope').onclick = () => { api.onNope(g.rec.id); swipeAway(1); };
  };

  /* ---- interactions ---- */
  const focusOn = (i) => {
    strips.dropAll(); focus = i; st.focus = i; mode = 'focus'; setTargets(); renderPanel(); Snd.pop(480); kick();
    root.querySelector('#r2t').textContent = `${api.num(i + 1)} من ${api.num(n)}`;
  };
  const toRow = () => { strips.dropAll(); mode = 'row'; focus = null; st.focus = null; setTargets(); renderPanel(); kick(); root.querySelector('#r2t').textContent = 'الكشف'; };
  const nextIndex = (dir) => {          // prefer a book that is still wrapped
    for (let k = 1; k < n; k++) { const j = (focus + (dir > 0 ? k : n * k - k)) % n; if (!gifts[j].open) return j; }
    return (focus + (dir > 0 ? 1 : n - 1)) % n;
  };
  const swipeAway = (dir) => {
    const g = gifts[focus]; if (!g) return;
    Object.assign(g.t, { x: dir * (W0 * 0.9 + FW), r: dir * 24, o: 0 }); g.v.x = dir * 900;
    Snd.burst(0.25, 900, 2400, 0.18); kick();
    const nx = nextIndex(dir);
    setTimeout(() => { g.s.o = 0; focusOn(nx); }, 230);
  };
  const choose = (g) => {
    api.onChoose(g.rec.id);
    g.el.classList.add('chosen'); Snd.pop(760); setTimeout(() => Snd.pop(980), 90); buzz([10, 40, 10]);
    if (!RM) confetti(g.el.getBoundingClientRect(), g.P);
    setTimeout(() => api.onDone(g.rec.id), RM ? 0 : 900);
  };

  stage.addEventListener('click', (e) => {
    const el = e.target.closest('.g'); if (!el || performance.now() - lastDragAt < 250) return;
    const g = gifts.find((x) => x.el === el); if (!g) return;
    if (mode === 'row' || (mode === 'focus' && g.i !== focus)) { Snd.ac(); focusOn(g.i); }
  });
  // swipe the focused, opened book
  stage.addEventListener('pointerdown', (e) => {
    if (mode !== 'focus') return; const g = gifts[focus];
    if (!g.open || !e.target.closest('.g.is-focus')) return;
    drag = { g, x0: e.clientX, y0: e.clientY, moved: false, id: e.pointerId };
    g.el.setPointerCapture(e.pointerId); kick();
  });
  stage.addEventListener('pointermove', (e) => {
    if (!drag) return; const dx = e.clientX - drag.x0;
    if (Math.abs(dx) > 6) drag.moved = true;
    drag.g.s.x = dx; drag.g.s.r = dx * 0.06; drag.g.v.x = 0; drag.g.v.r = 0;
  });
  const endDrag = (e) => {
    if (!drag) return; const dx = e.clientX - drag.x0, g = drag.g; if (drag.moved) lastDragAt = performance.now(); drag = null;
    g.v.x = 0; g.v.r = 0; kick();
    if (Math.abs(dx) > Math.min(110, W0 * 0.25)) swipeAway(dx > 0 ? 1 : -1);
  };
  stage.addEventListener('pointerup', endDrag); stage.addEventListener('pointercancel', endDrag);

  root.querySelector('#r2x').onclick = () => (mode === 'focus' ? toRow() : api.onExit());
  root.querySelector('#r2s').onclick = (e) => { Snd.on = !Snd.on; try { localStorage.setItem('bookly-snd', Snd.on ? '1' : '0'); } catch (x) {} e.currentTarget.innerHTML = Snd.on ? IC.on : IC.off; };

  /* ---- boot ---- */
  measure();
  if (mode === 'intro') {
    gifts.forEach((g) => { Object.assign(g.s, { x: 0, y: 40, k: 0.04, r: rnd(-40, 40), o: 0 }); g.v.k = 2.2; });
    root.classList.add('burst'); Snd.whoosh(); buzz(15);
    orbitT0 = performance.now();
  } else {
    setTargets(); gifts.forEach((g) => Object.assign(g.s, g.t));
    if (mode === 'focus') root.querySelector('#r2t').textContent = `${api.num(focus + 1)} من ${api.num(n)}`;
  }
  renderPanel(); kick();
  const ro = new ResizeObserver(() => { strips.resize(); measure(); if (mode !== 'intro') setTargets(); kick(); });
  ro.observe(stage);
  return { destroy() { ro.disconnect(); Fall.clear(); strips.clear(); Snd.tearEnd(); } };
}

function confetti(rect, P) {
  const cols = [P.base, P.acc, '#f6efe0', '#ff5a36', '#f2c14e'];
  for (let i = 0; i < 26; i++) {
    const c = document.createElement('canvas'), w = rnd(6, 12), h = rnd(8, 16); c.width = w; c.height = h;
    const x = c.getContext('2d'); x.fillStyle = cols[i % cols.length]; x.fillRect(0, 0, w, h);
    c.style.width = w + 'px'; c.style.height = h + 'px';
    Fall.drop(c, rect.left + rect.width / 2 + rnd(-20, 20), rect.top + rect.height * 0.3, { vx: rnd(-7, 7), vy: rnd(-12, -6), amp: 80, g: 0.38 });
  }
}

window.BooklyReveal = { mount, sound: Snd };
})();
