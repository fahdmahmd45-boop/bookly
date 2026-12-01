/* Bookly — the reveal ("الكشف").
   Three wrapped books burst in, orbit each other, snap into a row. Pick one: it zooms in and you
   tear real-feeling paper off it (torn strips with white fibrous edges fall away, the rest rips
   apart). Don't like it? Swipe it right and the next one comes in.
   Loaded on demand by app.js; exposes window.BooklyReveal.mount(host, opts). */
(() => {
'use strict';
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

/* ---------------- wrapping papers (procedural) ---------------- */
const PAPERS=[{k:'kraft',base:'#b4844f',acc:'#8a5f33',rib:'#efe3c9',back:'#efe5d3'},{k:'dots',base:'#1e4a3d',acc:'#d8b25c',rib:'#d8b25c',back:'#ece6d8'},{k:'stripes',base:'#7a2230',acc:'#ecd3b0',rib:'#f3e7d3',back:'#f1e9dc'},
 {k:'diamond',base:'#22304d',acc:'#c9a96e',rib:'#ff5a36',back:'#ebe5da'},{k:'kraft',base:'#a97945',acc:'#7d532a',rib:'#c23b2e',back:'#efe5d3'},{k:'dots',base:'#ff6f4d',acc:'#fff1e6',rib:'#fff1e6',back:'#f6efe6'},{k:'stripes',base:'#1f3b57',acc:'#9fc3e0',rib:'#f2c14e',back:'#eef0f2'}];
const CW=600,CH=900;
const noise=(()=>{const c=document.createElement('canvas');c.width=c.height=160;const x=c.getContext('2d'),d=x.createImageData(160,160);for(let i=0;i<d.data.length;i+=4){const v=Math.random()*255;d.data[i]=d.data[i+1]=d.data[i+2]=v;d.data[i+3]=24}x.putImageData(d,0,0);return c})();
function paint(ctx,P){ctx.save();ctx.fillStyle=P.base;ctx.fillRect(0,0,CW,CH);
  if(P.k==='kraft')for(let i=0;i<1500;i++){ctx.strokeStyle=Math.random()<.5?'rgba(70,40,15,.10)':'rgba(255,235,200,.08)';ctx.lineWidth=rnd(.6,1.6);const x=rnd(0,CW),y=rnd(0,CH),a=rnd(0,6.28),l=rnd(4,16);ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+Math.cos(a)*l,y+Math.sin(a)*l);ctx.stroke()}
  if(P.k==='dots'){ctx.fillStyle=P.acc;for(let y=20,r=0;y<CH+40;y+=56,r++)for(let x=(r%2?28:0);x<CW+40;x+=56){ctx.beginPath();ctx.arc(x,y,7,0,7);ctx.fill()}}
  if(P.k==='stripes'){ctx.translate(CW/2,CH/2);ctx.rotate(-.6);for(let x=-900;x<900;x+=70){ctx.fillStyle=P.acc;ctx.globalAlpha=.9;ctx.fillRect(x,-900,22,1800);ctx.globalAlpha=.45;ctx.fillRect(x+34,-900,4,1800)}ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1}
  if(P.k==='diamond'){ctx.strokeStyle=P.acc;ctx.lineWidth=2;ctx.globalAlpha=.7;for(let y=0;y<CH+60;y+=60)for(let x=0;x<CW+60;x+=60){ctx.beginPath();ctx.moveTo(x,y-14);ctx.lineTo(x+14,y);ctx.lineTo(x,y+14);ctx.lineTo(x-14,y);ctx.closePath();ctx.stroke()}ctx.globalAlpha=1}
  ctx.fillStyle=ctx.createPattern(noise,'repeat');ctx.fillRect(0,0,CW,CH);
  for(let i=0;i<4;i++){const x1=rnd(-50,CW+50),y1=rnd(0,CH*.2),x2=rnd(-50,CW+50),y2=rnd(CH*.8,CH);ctx.lineWidth=3;ctx.strokeStyle='rgba(255,255,255,.13)';ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();ctx.strokeStyle='rgba(0,0,0,.15)';ctx.beginPath();ctx.moveTo(x1+3,y1);ctx.lineTo(x2+3,y2);ctx.stroke()}
  const g=ctx.createRadialGradient(170,140,40,300,450,820);g.addColorStop(0,'rgba(255,248,235,.22)');g.addColorStop(.5,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,0,0,.3)');ctx.fillStyle=g;ctx.fillRect(0,0,CW,CH);
  const vx=CW*.5,hy=CH*.36;ctx.shadowColor='rgba(0,0,0,.35)';ctx.shadowBlur=10;ctx.shadowOffsetY=3;
  if(P.k==='kraft'){ctx.strokeStyle=P.rib;ctx.lineWidth=7;[[vx,0,vx,CH],[0,hy,CW,hy]].forEach(([a,b,c,d])=>{ctx.beginPath();ctx.moveTo(a,b);ctx.lineTo(c,d);ctx.stroke()});ctx.shadowBlur=0;ctx.setLineDash([5,6]);ctx.strokeStyle='rgba(90,60,30,.45)';[[vx,0,vx,CH],[0,hy,CW,hy]].forEach(([a,b,c,d])=>{ctx.beginPath();ctx.moveTo(a,b);ctx.lineTo(c,d);ctx.stroke()});ctx.setLineDash([]);
    ctx.shadowBlur=8;ctx.strokeStyle=P.rib;ctx.lineWidth=6;[-1,1].forEach(s=>{ctx.beginPath();ctx.ellipse(vx+s*34,hy-6,34,18,s*-.5,0,7);ctx.stroke()});ctx.beginPath();ctx.moveTo(vx,hy);ctx.quadraticCurveTo(vx-30,hy+40,vx-48,hy+90);ctx.moveTo(vx,hy);ctx.quadraticCurveTo(vx+26,hy+46,vx+40,hy+96);ctx.stroke()}
  else{const rw=46;ctx.fillStyle=P.rib;ctx.fillRect(vx-rw/2,0,rw,CH);ctx.fillRect(0,hy-rw/2,CW,rw);ctx.shadowBlur=0;
    const sh=(x,y,w,h,v)=>{const q=v?ctx.createLinearGradient(x,0,x+w,0):ctx.createLinearGradient(0,y,0,y+h);q.addColorStop(0,'rgba(0,0,0,.25)');q.addColorStop(.25,'rgba(255,255,255,.18)');q.addColorStop(.6,'rgba(0,0,0,0)');q.addColorStop(1,'rgba(0,0,0,.3)');ctx.fillStyle=q;ctx.fillRect(x,y,w,h)};sh(vx-rw/2,0,rw,CH,1);sh(0,hy-rw/2,CW,rw,0);
    ctx.shadowBlur=12;ctx.fillStyle=P.rib;[-1,1].forEach(s=>{ctx.beginPath();ctx.ellipse(vx+s*58,hy-8,62,32,s*-.45,0,7);ctx.fill()});ctx.shadowBlur=0;ctx.fillStyle='rgba(0,0,0,.22)';[-1,1].forEach(s=>{ctx.beginPath();ctx.ellipse(vx+s*52,hy-6,30,12,s*-.45,0,7);ctx.fill()});
    ctx.fillStyle=P.rib;ctx.beginPath();ctx.moveTo(vx-14,hy);ctx.lineTo(vx-60,hy+130);ctx.lineTo(vx-30,hy+120);ctx.lineTo(vx-6,hy+10);ctx.fill();ctx.beginPath();ctx.moveTo(vx+14,hy);ctx.lineTo(vx+58,hy+136);ctx.lineTo(vx+28,hy+124);ctx.lineTo(vx+6,hy+10);ctx.fill();ctx.shadowBlur=8;ctx.fillRect(vx-22,hy-24,44,44);ctx.shadowBlur=0;ctx.fillStyle='rgba(255,255,255,.2)';ctx.fillRect(vx-16,hy-20,32,8)}
  ctx.shadowColor='transparent';ctx.strokeStyle='rgba(0,0,0,.28)';ctx.lineWidth=8;ctx.strokeRect(0,0,CW,CH);ctx.restore()}
const RIM = '#f3eee4';            // paper core colour that shows on torn edges

/* ---------------- sound ---------------- */
const Snd = {
  on: (() => { try { return localStorage.getItem('bookly-snd') !== '0'; } catch (e) { return true; } })(),
  ac() {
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
    this.cells = new Uint8Array(20 * 30); this.clearedN = 0;
    if (!this.open) this.wrap();
  }
  wrap() {
    this.cv = document.createElement('canvas'); this.cv.width = CW; this.cv.height = CH; this.cv.className = 'g-paper';
    this.ctx = this.cv.getContext('2d');
    paint(this.ctx, this.P);
    this.src = document.createElement('canvas'); this.src.width = CW; this.src.height = CH; this.src.getContext('2d').drawImage(this.cv, 0, 0);
    this.inner.appendChild(this.cv);
    this.wireTear();
  }
  /* --- tearing --- */
  wireTear() {
    const cv = this.cv; let down = false, last = null, hw = 20, chunk = null, lastT = 0, speed = 0;
    const toPaper = (e) => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * CW / r.width, y: (e.clientY - r.top) * CH / r.height, sx: e.clientX, sy: e.clientY, r }; };
    const jag = () => rnd(-2.6, 2.6);
    const startChunk = () => {
      chunk = { polys: [], len: 0 };
      if (!this.scratch) { this.scratch = document.createElement('canvas'); this.scratch.width = CW; this.scratch.height = CH; }
      this.scratch.getContext('2d').clearRect(0, 0, CW, CH);
    };
    const seg = (a, b) => {
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d;
      hw = clamp(hw + rnd(-2.2, 2.2), 13, 27);
      const ah = a.hw ?? hw; b.hw = hw;
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, mh = (ah + hw) / 2;
      const L = (px, py, h) => [px + nx * (h + jag()), py + ny * (h + jag())];
      const R = (px, py, h) => [px - nx * (h + jag()), py - ny * (h + jag())];
      const poly = [a.L || L(a.x, a.y, ah), L(mx, my, mh), L(b.x, b.y, hw), R(b.x, b.y, hw), R(mx, my, mh), a.R || R(a.x, a.y, ah)];
      b.L = poly[2]; b.R = poly[3];
      const rimW = rnd(2.5, 5.5);
      const rim = [poly[0], L(mx, my, mh + rimW), L(b.x, b.y, hw + rimW), R(b.x, b.y, hw + rimW), R(mx, my, mh + rimW), poly[5]];
      const c = this.ctx, path = (p) => { c.beginPath(); p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); };
      // 1) remember what is being torn away (for the falling strip)
      const sc = this.scratch.getContext('2d');
      sc.save(); sc.beginPath(); poly.forEach(([x, y], i) => (i ? sc.lineTo(x, y) : sc.moveTo(x, y))); sc.closePath(); sc.clip(); sc.drawImage(cv, 0, 0); sc.restore();
      chunk.polys.push(poly); chunk.len += d;
      // 2) white fibrous rim on the paper that stays
      c.globalCompositeOperation = 'source-atop'; c.fillStyle = RIM; path(rim); c.fill();
      c.fillStyle = 'rgba(0,0,0,.10)'; path(rim.map(([x, y]) => [x + 1.5, y + 2])); c.fill();
      // 3) the hole
      c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000'; path(poly); c.fill();
      // 4) loose fibres poking into the hole
      c.globalCompositeOperation = 'source-over'; c.strokeStyle = 'rgba(246,241,232,.85)'; c.lineWidth = 0.9;
      for (let k = 0; k < 3; k++) {
        const side = Math.random() < 0.5 ? 1 : -1, t = Math.random(), px = lerp(a.x, b.x, t), py = lerp(a.y, b.y, t), h = lerp(ah, hw, t) - 0.5, l = rnd(2, 6);
        c.beginPath(); c.moveTo(px + side * nx * h, py + side * ny * h); c.lineTo(px + side * nx * (h - l) + rnd(-1.5, 1.5), py + side * ny * (h - l) + rnd(-1.5, 1.5)); c.stroke();
      }
      // coverage grid (cheap stand-in for reading pixels back)
      const cx0 = Math.max(0, ((Math.min(a.x, b.x) - hw) / 30) | 0), cx1 = Math.min(19, ((Math.max(a.x, b.x) + hw) / 30) | 0);
      const cy0 = Math.max(0, ((Math.min(a.y, b.y) - hw) / 30) | 0), cy1 = Math.min(29, ((Math.max(a.y, b.y) + hw) / 30) | 0);
      for (let gy = cy0; gy <= cy1; gy++) for (let gx = cx0; gx <= cx1; gx++) {
        const idx = gy * 20 + gx; if (this.cells[idx]) continue;
        const px = gx * 30 + 15, py = gy * 30 + 15, t = clamp(((px - a.x) * dx + (py - a.y) * dy) / (d * d), 0, 1);
        if (Math.hypot(px - (a.x + dx * t), py - (a.y + dy * t)) < hw * 0.9) { this.cells[idx] = 1; this.clearedN++; }
      }
    };
    const dropChunk = (rect, vx, vy) => {
      if (!chunk || !chunk.polys.length) return;
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      chunk.polys.forEach((p) => p.forEach(([x, y]) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }));
      x0 = Math.max(0, x0 - 6) | 0; y0 = Math.max(0, y0 - 6) | 0; x1 = Math.min(CW, x1 + 6) | 0; y1 = Math.min(CH, y1 + 6) | 0;
      const w = x1 - x0, h = y1 - y0; if (w < 4 || h < 4) { chunk = null; return; }
      const pc = document.createElement('canvas'); pc.width = w; pc.height = h; const p = pc.getContext('2d');
      p.drawImage(this.scratch, x0, y0, w, h, 0, 0, w, h);
      // torn rim on the strip itself
      p.globalCompositeOperation = 'destination-over'; p.fillStyle = RIM;
      chunk.polys.forEach((q) => { p.beginPath(); q.forEach(([x, y], i) => { const X = x - x0 + rnd(-1.6, 1.6), Y = y - y0 + rnd(-1.6, 1.6); i ? p.lineTo(X, Y) : p.moveTo(X, Y); }); p.closePath(); p.lineWidth = 5; p.strokeStyle = RIM; p.stroke(); });
      const sc = rect.width / CW;
      pc.style.width = w * sc + 'px'; pc.style.height = h * sc + 'px';
      Fall.drop(pc, rect.left + x0 * sc, rect.top + y0 * sc, { vx: clamp(vx * 0.25, -6, 6) + rnd(-1, 1), vy: clamp(vy * 0.2, -6, 2) - rnd(1, 3) });
      chunk = null;
    };
    cv.addEventListener('pointerdown', (e) => {
      if (this.open || !this.api.canTear(this)) return;
      e.preventDefault(); e.stopPropagation(); Snd.ac();
      down = true; cv.setPointerCapture(e.pointerId); this.api.touched(this);
      last = toPaper(e); last.hw = hw; lastT = performance.now(); startChunk(); Snd.tearStart(); buzz(8);
    });
    cv.addEventListener('pointermove', (e) => {
      if (!down) return;
      const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
      for (const ev of evs.length ? evs : [e]) {
        const p = toPaper(ev), d = Math.hypot(p.x - last.x, p.y - last.y);
        if (d < 7) continue;
        const now = performance.now(), dt = Math.max(8, now - lastT); lastT = now;
        speed = lerp(speed, (d * p.r.width / CW) / dt * 16, 0.4);
        const steps = Math.ceil(d / 14);
        for (let s = 1; s <= steps; s++) {
          const q = { x: lerp(last.x, p.x, s / steps), y: lerp(last.y, p.y, s / steps), sx: p.sx, sy: p.sy, r: p.r };
          seg(last, q); last = q;
        }
        Snd.tearSpeed(speed);
        if (chunk && chunk.len > rnd(90, 150)) { dropChunk(p.r, (p.sx - (last.psx ?? p.sx)), 0); startChunk(); }
        last.psx = p.sx;
        if (Math.random() < 0.12) buzz(4);
      }
      if (this.cleared() > 0.42) { down = false; Snd.tearEnd(); dropChunk(cv.getBoundingClientRect(), 0, 0); this.rip(); }
    });
    const up = () => {
      if (!down) return; down = false; Snd.tearEnd();
      dropChunk(cv.getBoundingClientRect(), 0, 0);
      if (!this.open && this.cleared() > 0.42) this.rip();
    };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  }
  cleared() { return this.clearedN / this.cells.length; }
  /* the remaining paper rips apart into a few big pieces */
  rip() {
    if (this.open) return; this.open = true; this.rec.open = true;
    const cv = this.cv, rect = cv.getBoundingClientRect(), sc = rect.width / CW;
    Snd.rip(); buzz([12, 30, 18]);
    if (!RM) {
      const cx = rnd(0.38, 0.62) * CW, cy = rnd(0.35, 0.6) * CH, K = 3 + (Math.random() < 0.5 ? 1 : 0);
      const base = rnd(0, 6.28), angs = Array.from({ length: K }, (_, i) => base + (i / K) * 6.283 + rnd(-0.35, 0.35));
      const ray = (a) => { const pts = [[cx, cy]]; for (let r = 24; r < 1300; r += 24) pts.push([cx + Math.cos(a) * r + rnd(-6, 6) * (r < 900 ? 1 : 0), cy + Math.sin(a) * r + rnd(-6, 6) * (r < 900 ? 1 : 0)]); return pts; };
      const rays = angs.map(ray);
      for (let i = 0; i < K; i++) {
        const a0 = angs[i], a1 = angs[(i + 1) % K] + (i === K - 1 ? 6.283 : 0), r0 = rays[i], r1 = rays[(i + 1) % K];
        const arc = []; for (let t = 0; t <= 8; t++) { const a = lerp(a0, a1, t / 8); arc.push([cx + Math.cos(a) * 1400, cy + Math.sin(a) * 1400]); }
        const wedge = [...r0, ...arc, ...r1.slice().reverse()];
        const pc = document.createElement('canvas'); pc.width = CW; pc.height = CH; const p = pc.getContext('2d');
        const path = () => { p.beginPath(); wedge.forEach(([x, y], j) => (j ? p.lineTo(x, y) : p.moveTo(x, y))); p.closePath(); };
        p.save(); path(); p.clip(); p.drawImage(cv, 0, 0); p.restore();
        const rc = document.createElement('canvas'); rc.width = CW; rc.height = CH; const r = rc.getContext('2d');
        r.beginPath(); wedge.forEach(([x, y], j) => (j ? r.lineTo(x, y) : r.moveTo(x, y))); r.closePath(); r.strokeStyle = RIM; r.lineWidth = 7; r.stroke();
        r.globalCompositeOperation = 'destination-in'; r.drawImage(cv, 0, 0);   // white edge only where paper existed
        p.globalCompositeOperation = 'destination-over'; p.drawImage(rc, 0, 0);
        pc.style.width = rect.width + 'px'; pc.style.height = rect.height + 'px';
        const mid = (a0 + a1) / 2;
        Fall.drop(pc, rect.left, rect.top, { vx: Math.cos(mid) * rnd(5, 8), vy: Math.sin(mid) * rnd(4, 7) - 4, vr: Math.sign(Math.cos(mid) || 1) * rnd(2, 4), amp: rnd(18, 30), g: 0.42, drag: 0.98 });
        pc.style.transformOrigin = `${((cx + Math.cos(mid) * 220) / CW) * 100}% ${((cy + Math.sin(mid) * 220) / CH) * 100}%`;
      }
    }
    cv.remove(); this.cv = null; this.scratch = null; this.src = null;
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
    <header class="rv2-top"><button class="rv2-x" id="r2x" aria-label="رجوع">×</button><span id="r2t">الكشف</span><button class="rv2-snd" id="r2s" aria-label="الصوت">${Snd.on ? '🔊' : '🔈'}</button></header>
    <div class="rv2-head"><h1>جهّزت لك ${api.num(n)} ${n === 1 ? 'كتاب' : 'كتب'}</h1>${api.summary ? `<span class="rv2-sum">${api.esc(api.summary)}</span>` : ''}</div>
    <div class="rv2-stage" id="r2st"><div class="rv2-glow"></div></div>
    <div class="rv2-panel" id="r2p" aria-live="polite"></div>
  </section>`;
  const root = host.firstChild, stage = root.querySelector('#r2st'), panel = root.querySelector('#r2p');
  const gapi = {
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
  const rowPos = (i) => { const rowW = FW * rowS, gap = Math.min(14, W0 * 0.03); return { x: (1 - i) * (rowW + gap) * (n === 3 ? 1 : 1), y: i === 1 ? -14 : 6, k: rowS, r: [5, 0, -5][i] ?? 0, z: 0, o: 1 }; };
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
      panel.innerHTML = `<p class="rv2-say">${k ? `كشفت ${api.num(k)} من ${api.num(n)}. اختار اللي بعده` : 'اختار واحد من الثلاثة، وافتحه بإيدك'}</p>
        <div class="rv2-acts"><button class="rv2-lnk" id="r2no">مو هذا اللي أبيه</button></div>`;
      panel.querySelector('#r2no').onclick = () => api.onNotThese();
      return;
    }
    const g = gifts[focus], w = api.W[g.rec.id], ed = api.edOf(w);
    if (!g.open) {
      panel.innerHTML = `<p class="rv2-say">مزّق الورق بإصبعك 👆</p>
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
    focus = i; st.focus = i; mode = 'focus'; setTargets(); renderPanel(); Snd.pop(480); kick();
    root.querySelector('#r2t').textContent = `${api.num(i + 1)} من ${api.num(n)}`;
  };
  const toRow = () => { mode = 'row'; focus = null; st.focus = null; setTargets(); renderPanel(); kick(); root.querySelector('#r2t').textContent = 'الكشف'; };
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
  root.querySelector('#r2s').onclick = (e) => { Snd.on = !Snd.on; try { localStorage.setItem('bookly-snd', Snd.on ? '1' : '0'); } catch (x) {} e.currentTarget.textContent = Snd.on ? '🔊' : '🔈'; };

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
  const ro = new ResizeObserver(() => { measure(); if (mode !== 'intro') setTargets(); kick(); });
  ro.observe(stage);
  return { destroy() { ro.disconnect(); Fall.clear(); Snd.tearEnd(); } };
}

function confetti(rect, P) {
  const cols = [P.base, P.acc, P.rib, '#ff5a36', '#f2c14e'];
  for (let i = 0; i < 26; i++) {
    const c = document.createElement('canvas'), w = rnd(6, 12), h = rnd(8, 16); c.width = w; c.height = h;
    const x = c.getContext('2d'); x.fillStyle = cols[i % cols.length]; x.fillRect(0, 0, w, h);
    c.style.width = w + 'px'; c.style.height = h + 'px';
    Fall.drop(c, rect.left + rect.width / 2 + rnd(-20, 20), rect.top + rect.height * 0.3, { vx: rnd(-7, 7), vy: rnd(-12, -6), amp: 80, g: 0.38 });
  }
}

window.BooklyReveal = { mount, sound: Snd };
})();
