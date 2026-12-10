/* Booksle — the shelf reveal ("الرف").
   Lives inside the reading-partner chat. A wooden shelf full of real books from the catalogue; the
   three picks sit on it wrapped in kraft paper, sticking out a little. Tap one: it slides off the
   shelf, turns and stands in front of you (the page dims, no new screen). The clue is printed on a
   label taped to the wrapping. Peel the paper with your finger: the torn strip stays attached where
   the tear stopped and hangs under gravity, a long strip rips off and falls, and once most of it is
   gone the rest drops as one sheet. Put it back and it returns to its slot showing its real spine.
   Loaded on demand by app.js; exposes window.BooklyReveal.shelf(host, opts). */
(() => {
'use strict';
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const hsh = (s) => [...String(s)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
const AR = (n) => document.documentElement.lang === 'en' ? String(n) : String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]);
const fontFam = () => getComputedStyle(document.body).fontFamily;

/* book geometry: built big and scaled down on the shelf so it stays sharp when it comes forward */
const BW = 210, BH = 304, BD = 52;
const RIM = '#eadfc8', BACK = [242, 231, 208];
let KRAFT = null;
function kraft() {
  if (KRAFT) return KRAFT;
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  x.fillStyle = '#b98a52'; x.fillRect(0, 0, 256, 256);
  const im = x.getImageData(0, 0, 256, 256), p = im.data;
  for (let i = 0; i < p.length; i += 4) { const n = (Math.random() - 0.5) * 22; p[i] += n; p[i + 1] += n; p[i + 2] += n * 0.8; }
  x.putImageData(im, 0, 0);
  for (let i = 0; i < 520; i++) { x.strokeStyle = Math.random() < 0.5 ? 'rgba(70,40,15,.14)' : 'rgba(240,210,160,.13)'; x.lineWidth = 0.7; const a = rnd(0, 6.3), X = rnd(0, 256), Y = rnd(0, 256), l = rnd(3, 12); x.beginPath(); x.moveTo(X, Y); x.lineTo(X + Math.cos(a) * l, Y + Math.sin(a) * l); x.stroke(); }
  KRAFT = { c, url: c.toDataURL() };
  return KRAFT;
}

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


/* ---------------- overlay: dim page + stage + torn strips ---------------- */
const OV = {
  el: null, stage: null, cv: null, x: null, panel: null, strips: [], sheets: [], raf: 0, W: 0, H: 0, dpr: 1,
  open() {
    if (this.el) return this;
    const el = document.createElement('div'); el.className = 'sb-ov';
    el.innerHTML = `<div class="sb-dim"></div><div class="sb-stage"></div><canvas class="sb-cv"></canvas>
      <div class="sb-top"><button class="sb-ib" data-sbx aria-label="رجّعه للرف">${IC.x}</button><button class="sb-ib" data-sbs aria-label="الصوت">${Snd.on ? IC.on : IC.off}</button></div>
      <div class="sb-pan" aria-live="polite"></div>`;
    document.body.appendChild(el);
    this.el = el; this.stage = el.querySelector('.sb-stage'); this.cv = el.querySelector('.sb-cv'); this.x = this.cv.getContext('2d'); this.panel = el.querySelector('.sb-pan');
    el.querySelector('[data-sbs]').onclick = (e) => { Snd.on = !Snd.on; try { localStorage.setItem('bookly-snd', Snd.on ? '1' : '0'); } catch (x) {} e.currentTarget.innerHTML = Snd.on ? IC.on : IC.off; if (!Snd.on) Snd.tearEnd(); };
    this.size(); addEventListener('resize', this.onResize = () => this.size());
    document.documentElement.classList.add('sb-lock');
    requestAnimationFrame(() => el.classList.add('on'));
    return this;
  },
  size() { this.dpr = Math.min(2, devicePixelRatio || 1); this.W = innerWidth; this.H = innerHeight; this.cv.width = this.W * this.dpr; this.cv.height = this.H * this.dpr; },
  close() {
    if (!this.el) return; const el = this.el; this.el = null;
    removeEventListener('resize', this.onResize); document.documentElement.classList.remove('sb-lock');
    el.classList.remove('on'); setTimeout(() => el.remove(), 380);
    this.strips = []; this.sheets.forEach((s) => s.el.remove()); this.sheets = [];
  },
  dropAll() { this.strips.forEach((s) => s.n.forEach((q) => (q.pin = false))); this.kick(); },
  kick() { if (!this.raf) this.raf = requestAnimationFrame(() => this.loop()); },
  loop() {
    this.raf = 0; if (!this.el) return;
    const G = 1700, dt = 1 / 120;
    for (let it = 0; it < 2; it++) for (const s of this.strips) {
      const N = s.n;
      for (const q of N) { if (q.pin) continue; const vx = (q.x - q.px) * 0.986, vy = (q.y - q.py) * 0.986; q.px = q.x; q.py = q.y; q.x += vx; q.y += vy + G * dt * dt; }
      for (let k = 0; k < 8; k++) for (let i = 0; i < N.length - 1; i++) {
        const a = N[i], b = N[i + 1], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, f = (d - s.r[i]) / d;
        if (a.pin && b.pin) continue;
        if (a.pin) { b.x -= dx * f; b.y -= dy * f; } else if (b.pin) { a.x += dx * f; a.y += dy * f; } else { a.x += dx * f / 2; a.y += dy * f / 2; b.x -= dx * f / 2; b.y -= dy * f / 2; }
      }
      for (let k = 0; k < 3; k++) for (let i = 0; i < N.length - 2; i++) {   // paper resists sharp folds
        const a = N[i], b = N[i + 2], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, r2 = (s.r[i] + s.r[i + 1]) * 0.96;
        if (d >= r2 || (a.pin && b.pin)) continue; const f = ((d - r2) / d) * 0.35;
        if (a.pin) { b.x -= dx * f; b.y -= dy * f; } else if (b.pin) { a.x += dx * f; a.y += dy * f; } else { a.x += dx * f / 2; a.y += dy * f / 2; b.x -= dx * f / 2; b.y -= dy * f / 2; }
      }
    }
    this.strips = this.strips.filter((s) => s.n.some((q) => q.pin || q.y < this.H + 80));
    const x = this.x; x.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); x.clearRect(0, 0, this.W, this.H);
    for (const s of this.strips) {
      const N = s.n, n = N.length; if (n < 2) continue; const L = [], R = [];
      for (let i = 0; i < n; i++) {
        const a = N[Math.max(0, i - 1)], b = N[Math.min(n - 1, i + 1)], dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, w = s.w[i] * Math.min(1, 0.35 + i * 0.12);
        L.push([N[i].x + nx * (w + s.jl[i]), N[i].y + ny * (w + s.jl[i])]); R.push([N[i].x - nx * (w + s.jr[i]), N[i].y - ny * (w + s.jr[i])]);
      }
      x.fillStyle = 'rgba(0,0,0,.3)'; x.beginPath(); L.forEach((p, i) => (i ? x.lineTo(p[0] + 3, p[1] + 6) : x.moveTo(p[0] + 3, p[1] + 6))); for (let i = n - 1; i >= 0; i--) x.lineTo(R[i][0] + 3, R[i][1] + 6); x.closePath(); x.fill();
      for (let i = 0; i < n - 1; i++) {
        const a = N[i], b = N[i + 1], l = Math.hypot(b.x - a.x, b.y - a.y) || 1, sh = 0.9 + 0.07 * (b.y - a.y) / l + 0.04 * (b.x - a.x) / l, c = `rgb(${BACK[0] * sh | 0},${BACK[1] * sh | 0},${BACK[2] * sh | 0})`;
        x.fillStyle = x.strokeStyle = c; x.lineWidth = 0.6; x.beginPath(); x.moveTo(L[i][0], L[i][1]); x.lineTo(L[i + 1][0], L[i + 1][1]); x.lineTo(R[i + 1][0], R[i + 1][1]); x.lineTo(R[i][0], R[i][1]); x.closePath(); x.fill(); x.stroke();
      }
      x.strokeStyle = 'rgba(255,251,242,.95)'; x.lineWidth = 1;
      for (const E of [L, R]) { x.beginPath(); E.forEach((p, i) => (i ? x.lineTo(p[0] + (i % 2 ? 0.6 : -0.6), p[1]) : x.moveTo(p[0], p[1]))); x.stroke(); }
    }
    this.sheets = this.sheets.filter((p) => { p.vy += G / 60; p.y += p.vy / 60; p.x += p.vx / 60; p.r += p.vr / 60; p.el.style.transform = `translate3d(${p.x}px,${p.y}px,0) rotate(${p.r}deg)`; if (p.y > this.H + 60) { p.el.remove(); return false; } return true; });
    if (this.strips.length || this.sheets.length) this.kick();
  },
  sheet(canvas, rect) {
    const el = document.createElement('canvas'); el.width = canvas.width; el.height = canvas.height; el.getContext('2d').drawImage(canvas, 0, 0);
    el.className = 'sb-sheet'; el.style.width = rect.width + 'px'; el.style.height = rect.height + 'px';
    this.el.appendChild(el); this.sheets.push({ el, x: rect.left, y: rect.top, vx: rnd(-30, 30), vy: -60, r: 0, vr: rnd(-14, 14) }); this.kick();
  }
};

/* ---------------- one 3D book ---------------- */
function boxHTML(api, rec, wrapped, num) {
  const w = api.W[rec.id], ed = api.edOf(w), c = api.col(w), K = `background-image:url(${kraft().url});background-size:240px`;
  const pages = (deg) => `background:repeating-linear-gradient(${deg}deg,#efe6d2 0 1px,#d9ccb2 1px 2px)`;
  const f = (cls, wd, ht, tr, bg, dk, inner = '') => `<div class="sb-f ${cls}" style="width:${wd}px;height:${ht}px;left:${(BW - wd) / 2}px;top:${(BH - ht) / 2}px;transform:${tr};${bg}"><i style="background:rgba(20,10,0,${dk})"></i>${inner}</div>`;
  const spineOpen = `<div class="sb-spt" style="background:${c}"><span${ed.lang === 'en' ? ' dir="ltr"' : ''}>${api.esc(ed.t)}</span></div>`;
  const spineWrap = `<b class="sb-tw h"></b><div class="sb-num">${AR(num)}</div>`;
  return `<div class="sb-f sb-front" style="width:${BW}px;height:${BH}px;transform:translateZ(${BD / 2}px)">${api.face(w, ed)}</div>
    ${f('sb-back', BW, BH, `rotateY(180deg) translateZ(${BD / 2}px)`, wrapped ? K : `background:${c}`, wrapped ? 0.3 : 0.15)}
    ${f('sb-spine', BD, BH, `rotateY(-90deg) translateZ(${BW / 2}px)`, wrapped ? K : 'background:none', 0.04, wrapped ? spineWrap : spineOpen)}
    ${f('sb-edge', BD, BH, `rotateY(90deg) translateZ(${BW / 2}px)`, pages(0), 0.1)}
    ${f('sb-topf', BW, BD, `rotateX(90deg) translateZ(${BH / 2}px)`, wrapped ? K : pages(90), 0.2)}
    ${f('sb-bot', BW, BD, `rotateX(-90deg) translateZ(${BH / 2}px)`, wrapped ? K : pages(90), 0.35)}`;
}

/* the kraft front with the printed clue label — this is what you tear */
function wrapCanvas(rec, num) {
  const S = 2, cv = document.createElement('canvas'); cv.width = BW * S; cv.height = BH * S; cv.className = 'sb-wrap';
  const x = cv.getContext('2d', { willReadFrequently: true }), W = cv.width, H = cv.height, F = fontFam();
  x.fillStyle = x.createPattern(kraft().c, 'repeat'); x.fillRect(0, 0, W, H);
  x.fillStyle = 'rgba(0,0,0,.16)'; x.fillRect(0, 0, W, 4); x.fillRect(0, 0, 4, H);
  x.fillStyle = '#eadcc0'; x.fillRect(W / 2 - 5, 0, 10, H); x.fillStyle = 'rgba(80,55,25,.25)'; x.fillRect(W / 2 + 5, 0, 1.5, H);
  const lines = String(rec.hint || '').split(/\s*·\s*/).filter(Boolean).slice(0, 3);
  x.save(); x.translate(W / 2, H * 0.6); x.rotate(-0.035);
  const lw = W * 0.8, lh = 70 + lines.length * 46;
  x.shadowColor = 'rgba(0,0,0,.28)'; x.shadowBlur = 8; x.shadowOffsetY = 4; x.fillStyle = '#f6f1e6'; x.fillRect(-lw / 2, -lh / 2, lw, lh); x.shadowColor = 'transparent';
  x.fillStyle = 'rgba(225,205,165,.7)'; x.fillRect(-60, -lh / 2 - 16, 120, 32);
  x.strokeStyle = '#d4c9b2'; x.lineWidth = 1.2; for (let i = 0; i < lines.length; i++) { const y = -lh / 2 + 82 + i * 46; x.beginPath(); x.moveTo(-lw / 2 + 22, y + 12); x.lineTo(lw / 2 - 22, y + 12); x.stroke(); }
  x.textAlign = 'center'; x.direction = 'rtl';
  x.fillStyle = '#8a3220'; x.font = `30px ${F}`; x.fillText('تلميح رقم ' + AR(num), 0, -lh / 2 + 44);
  x.fillStyle = '#2b2620'; lines.forEach((l, i) => { let fs = 30; x.font = `${fs}px ${F}`; while (x.measureText(l).width > lw - 40 && fs > 18) { fs -= 2; x.font = `${fs}px ${F}`; } x.fillText(l, 0, -lh / 2 + 88 + i * 46); });
  x.restore();
  x.save(); x.translate(W * 0.76, H * 0.16); x.rotate(0.28); x.strokeStyle = 'rgba(176,52,34,.72)'; x.lineWidth = 4; x.beginPath(); x.arc(0, 0, 50, 0, 7); x.stroke(); x.lineWidth = 2; x.beginPath(); x.arc(0, 0, 41, 0, 7); x.stroke();
  x.fillStyle = 'rgba(176,52,34,.8)'; x.font = `22px ${F}`; x.textAlign = 'center'; x.fillText('Booksle', 0, 8); x.restore();
  return cv;
}

/* ---------------- the shelf inside the chat ---------------- */
function shelf(host, api) {
  const st = api.state || (api.state = {}); st.opened = st.opened || {};
  const recs = api.recs.slice(0, 3);
  host.innerHTML = `<div class="sb-card">
    <div class="sb-h">${api.chosen ? `اعتمدت «${api.esc(api.edOf(api.W[api.chosen]).t)}» <a href="#book-${api.chosen}">صفحته</a>` : `${AR(recs.length)} كتب ملفوفة على رفّك`}</div>
    <div class="sb-shelf"><div class="sb-wall"></div><div class="sb-books"></div><div class="sb-plank"></div></div>
    <div class="sb-foot">${api.chosen ? '' : '<span>اضغط على كتاب ملفوف وقشّره</span>'}<button class="sb-lnk" data-sbn>${api.chosen ? 'رشّح لي غيرها' : 'ما شدّني ولا واحد'}</button></div></div>`;
  host.querySelector('[data-sbn]').onclick = () => api.onNotThese();
  const wrapEl = host.querySelector('.sb-books'), shelfEl = host.querySelector('.sb-shelf');
  const layout = () => {
    wrapEl.innerHTML = '';
    const Wd = shelfEl.clientWidth, Hs = shelfEl.clientHeight, plank = Hs - 18, k = Math.min(0.5, (plank - 16) / BH), sp = Math.round(BD * k);
    const fill = (api.fill || []).filter((id) => api.W[id]);
    // order: fillers with the three picks spread through the middle
    const slots = []; let fi = 0; const pick = [2, 5, 8];
    for (let i = 0; slots.length < 40; i++) {
      const r = pick.indexOf(i); if (r >= 0 && r < recs.length) slots.push({ rec: recs[r], n: r + 1 }); else if (fi < fill.length) slots.push({ id: fill[fi++] }); else if (r < 0 && i > 8) break;
    }
    const widthOf = (s) => (s.rec ? sp : 16 + (hsh(s.id) % 11));
    let used = 0, keep = []; for (const s of slots) { const w = widthOf(s) + 1; if (used + w > Wd - 8 && !s.rec) continue; keep.push(s); used += w; }
    while (used > Wd - 8) { const i = keep.findIndex((s) => !s.rec); if (i < 0) break; used -= widthOf(keep[i]) + 1; keep.splice(i, 1); }
    let x0 = (Wd - used) / 2;
    for (const s of keep) {
      const w = widthOf(s);
      if (s.rec) {
        const id = s.rec.id, el = document.createElement('div'); el.className = 'sb-bk'; el.dataset.id = id;
        const wrapped = !st.opened[id];
        el.innerHTML = boxHTML(api, s.rec, wrapped, s.n);
        const cx = x0 + w / 2, cy = plank - (BH * k) / 2;
        el.style.width = BW + 'px'; el.style.height = BH + 'px'; el.style.left = cx - BW / 2 + 'px'; el.style.top = cy - BH / 2 + 'px';
        el.style.transform = `scale(${k}) rotateY(90deg)`; el._k = k;
        if (api.chosen === id) el.classList.add('chosen');
        el.onclick = () => pull(el, s.rec, s.n);
        wrapEl.appendChild(el);
        if (wrapped && !st.wiggled && !RM) setTimeout(() => { el.style.transition = 'transform .35s cubic-bezier(.3,1.6,.5,1)'; el.style.transform = `scale(${k}) rotateY(90deg) translateX(-${BW * 0.07}px)`; }, 500 + s.n * 160);
      } else {
        const wk = api.W[s.id], ed = api.edOf(wk), h = Math.round(plank * (0.72 + (hsh(s.id + 'h') % 25) / 100)), d = document.createElement('div');
        d.className = 'sb-sp'; d.style.cssText = `left:${x0}px;width:${w}px;height:${h}px;top:${plank - h}px;background:${api.col(wk)}`;
        d.innerHTML = `<span${ed.lang === 'en' ? ' dir="ltr"' : ''}>${api.esc(ed.t)}</span>`; d.title = ed.t;
        wrapEl.appendChild(d);
      }
      x0 += w + 1;
    }
    if (!st.wiggled) setTimeout(() => (st.wiggled = true), 1400);
  };
  layout();
  const ro = new ResizeObserver(() => { if (!OV.el) layout(); }); ro.observe(shelfEl);

  /* --- take a book off the shelf --- */
  function pull(el, rec, num) {
    if (OV.el) return; Snd.ac();
    const id = rec.id, k = el._k, r0 = el.getBoundingClientRect(), c0 = { x: r0.left + r0.width / 2, y: r0.top + r0.height / 2 };
    OV.open(); const stage = OV.stage;
    const tw = Math.min(innerWidth * 0.58, 250, (innerHeight - 260) / 1.45), s1 = tw / BW, c1 = { x: innerWidth / 2, y: Math.max(90 + BH * s1 / 2, innerHeight * 0.4) };
    el.style.transition = 'none'; el.onclick = null; stage.appendChild(el);
    el.style.left = c0.x - BW / 2 + 'px'; el.style.top = c0.y - BH / 2 + 'px'; el.style.transform = `scale(${k}) rotateY(90deg)`;
    stage.style.perspectiveOrigin = `${c0.x}px ${c0.y}px`;
    let cv = null;
    if (!st.opened[id]) { cv = wrapCanvas(rec, num); el.querySelector('.sb-front').appendChild(cv); }
    Snd.burst(0.35, 700, 400, 0.3);
    const T = RM ? 0 : 1;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      el.style.transition = `transform ${0.3 * T}s ease-out`; el.style.transform = `translate3d(0,0,${40}px) scale(${k}) rotateY(90deg)`;
      setTimeout(() => {
        stage.style.transition = `perspective-origin ${0.9 * T}s`; stage.style.perspectiveOrigin = `${c1.x}px ${c1.y}px`;
        el.style.transition = `transform ${0.95 * T}s cubic-bezier(.2,.85,.25,1.05)`;
        el.style.transform = `translate3d(${c1.x - c0.x}px,${c1.y - c0.y}px,0) rotateZ(-2deg) scale(${s1}) rotateY(0deg)`;
        setTimeout(() => { el.style.transition = `transform ${0.4 * T}s`; el.style.transform = `translate3d(${c1.x - c0.x}px,${c1.y - c0.y}px,0) scale(${s1}) rotateY(0deg)`; panel(); }, 950 * T);
      }, 300 * T);
    }));
    OV.el.querySelector('[data-sbx]').onclick = () => back();
    if (cv) tear(cv);

    function panel() {
      if (!OV.el) return; const p = OV.panel, w = api.W[id], ed = api.edOf(w);
      if (!st.opened[id]) {
        p.innerHTML = `<p class="sb-say">قشّر الورق بإصبعك</p><div class="sb-acts"><button class="sb-btn" data-a="all">افتحه مرة وحدة</button><button class="sb-btn" data-a="ask">اسأل عنه وهو ملفوف</button></div><button class="sb-lnk" data-a="back">رجّعه للرف</button>`;
      } else {
        const lib = api.L(id);
        p.innerHTML = `<a class="sb-t" href="#book-${id}"${ed.lang === 'en' ? ' dir="ltr"' : ''}>${api.esc(ed.t)}</a><span class="sb-a">${api.esc(api.aName(w, 'ar'))}</span>
          ${rec.why ? `<p class="sb-why">${api.esc(rec.why)}</p>` : ''}
          <div class="sb-acts"><button class="sb-btn pri" data-a="ok">${api.chosen === id ? 'اعتمدته' : 'أعتمده'}</button><button class="sb-btn" data-a="read"${lib.st === 'read' ? ' disabled' : ''}>${lib.st === 'read' ? 'قرأته من قبل' : 'قرأته'}</button><button class="sb-btn" data-a="nope">مو لي</button></div>
          <div class="sb-acts sb-2"><button class="sb-lnk" data-a="ask">اسأل شريك القراءة عنه</button><button class="sb-lnk" data-a="back">رجّعه للرف</button></div>`;
      }
      p.classList.add('on');
      p.querySelectorAll('[data-a]').forEach((b) => (b.onclick = () => {
        const a = b.dataset.a;
        if (a === 'back') back();
        else if (a === 'all') cv && cv._finish && cv._finish();
        else if (a === 'ok') { Snd.pop(760); setTimeout(() => Snd.pop(980), 90); buzz([10, 40, 10]); api.onChoose(id); api.chosen = id; back(true); }
        else if (a === 'read') { api.onRead(id); panel(); }
        else if (a === 'nope') { api.onNope(id); back(); }
        else if (a === 'ask') { const open = !!st.opened[id]; back(); api.onAsk && setTimeout(() => api.onAsk(id, num, open), 780 * T); }
      }));
    }
    function back(done) {
      if (!OV.el) return; OV.dropAll(); Snd.tearEnd(); OV.panel.classList.remove('on');
      const slot = host.querySelector(`.sb-bk[data-id="${CSS.escape(id)}"]`) ;
      el.style.transition = `transform ${0.75 * T}s cubic-bezier(.4,0,.2,1)`;
      el.style.transform = `translate3d(0,0,0) scale(${k}) rotateY(90deg)`;
      stage.style.perspectiveOrigin = `${c0.x}px ${c0.y}px`;
      Snd.burst(0.3, 500, 700, 0.25);
      setTimeout(() => { OV.close(); layout(); if (done) api.onDone && api.onDone(id); }, 760 * T + 20);
    }
    /* --- peeling --- */
    function tear(cv) {
      const c = cv.getContext('2d', { willReadFrequently: true }), cells = new Uint8Array(12 * 20);
      let down = false, last = null, R = null, strip = null, hw = 34, pe = null, lastT = 0, speed = 0;
      const has = (p) => p.x >= 0 && p.y >= 0 && p.x < cv.width && p.y < cv.height && c.getImageData(p.x | 0, p.y | 0, 1, 1).data[3] > 30;
      const at = (e) => ({ x: (e.clientX - R.l) / R.k, y: (e.clientY - R.t) / R.k });
      cv.addEventListener('pointerdown', (e) => {
        if (st.opened[id] || !OV.el) return; e.preventDefault(); e.stopPropagation(); Snd.ac();
        cv.setPointerCapture(e.pointerId); const r = cv.getBoundingClientRect(); R = { l: r.left, t: r.top, k: r.width / cv.width };
        down = true; last = at(e); pe = null; strip = null; lastT = performance.now(); Snd.tearStart(); buzz(8);
      });
      cv.addEventListener('pointermove', (e) => {
        if (!down) return;
        const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
        for (const ev of evs.length ? evs : [e]) {
          const p = at(ev), d = Math.hypot(p.x - last.x, p.y - last.y); if (d < 12) continue;
          const now = performance.now(), dt = Math.max(8, now - lastT); lastT = now; speed = lerp(speed, (d * R.k) / dt * 16, 0.4);
          const n = Math.ceil(d / 14); for (let s = 1; s <= n; s++) { const q = { x: lerp(last.x, p.x, s / n), y: lerp(last.y, p.y, s / n) }; seg(last, q); last = q; }
          Snd.tearSpeed(speed); if (Math.random() < 0.1) buzz(4);
        }
        let cl = 0; for (const v of cells) cl += v; if (cl / cells.length > 0.52) finish();
      });
      const up = () => { if (!down) return; down = false; strip = null; pe = null; Snd.tearEnd(); };
      cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
      function seg(a, b) {
        const had = has(b), dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
        hw = clamp(hw + rnd(-3, 3.4), 30, 50); const j = () => rnd(-3, 3), P = (s) => ({ x: b.x + nx * s, y: b.y + ny * s });
        const Lp = P(hw + j()), Rp = P(-hw - j()), RL = P(hw + 8 + rnd(0, 8)), RR = P(-hw - 8 - rnd(0, 8));
        if (!pe) { const Q = (s) => ({ x: a.x + nx * s, y: a.y + ny * s }); pe = { L: Q(hw), R: Q(-hw), RL: Q(hw + 10), RR: Q(-hw - 10) }; }
        const poly = (q) => { c.beginPath(); c.moveTo(q[0].x, q[0].y); for (let i = 1; i < q.length; i++) c.lineTo(q[i].x, q[i].y); c.closePath(); };
        c.globalCompositeOperation = 'source-atop'; c.fillStyle = RIM; poly([pe.RL, RL, RR, pe.RR]); c.fill();
        c.strokeStyle = 'rgba(252,247,236,.9)'; c.lineWidth = 1.2; for (const E of [RL, RR]) { c.beginPath(); c.moveTo(E.x, E.y); c.lineTo(E.x + rnd(-6, 6), E.y + rnd(-6, 6)); c.stroke(); }
        c.globalCompositeOperation = 'destination-out'; c.fillStyle = c.strokeStyle = '#000'; c.lineWidth = 3; c.lineJoin = 'round'; poly([pe.L, Lp, Rp, pe.R]); c.fill(); c.stroke();
        c.globalCompositeOperation = 'source-over'; pe = { L: Lp, R: Rp, RL, RR };
        const cw = cv.width / 12, ch = cv.height / 20;
        for (let gy = 0; gy < 20; gy++) for (let gx = 0; gx < 12; gx++) { const px = (gx + 0.5) * cw, py = (gy + 0.5) * ch, t = clamp(((px - a.x) * dx + (py - a.y) * dy) / (l * l), 0, 1); if (Math.hypot(px - (a.x + dx * t), py - (a.y + dy * t)) < hw) cells[gy * 12 + gx] = 1; }
        if (had) {
          const sp = (q) => ({ x: R.l + q.x * R.k, y: R.t + q.y * R.k }), w = hw * R.k;
          if (!strip) { const s0 = sp(a); strip = { n: [{ ...s0, px: s0.x, py: s0.y, pin: false }], r: [], w: [w], jl: [0], jr: [0] }; OV.strips.push(strip); const hanging = OV.strips.filter((t) => t !== strip && t.n.some((q) => q.pin)); if (hanging.length > 3) hanging[0].n.forEach((q) => (q.pin = false)); }
          const s1 = sp(b), N = strip.n, lt = N[N.length - 1]; lt.pin = false; strip.r.push(Math.max(2, Math.hypot(s1.x - lt.x, s1.y - lt.y))); N.push({ ...s1, px: s1.x, py: s1.y, pin: true }); strip.w.push(w); strip.jl.push(rnd(-2, 2)); strip.jr.push(rnd(-2, 2));
          if (N.length > 60) { N.forEach((q) => (q.pin = false)); Snd.snap(); buzz(10); strip = null; pe = null; }
          OV.kick();
        } else strip = null;
      }
      function finish() {
        if (st.opened[id]) return; st.opened[id] = 1; down = false; strip = null; Snd.tearEnd(); Snd.rip(); buzz([12, 30, 18]); OV.dropAll();
        const r = cv.getBoundingClientRect(); if (!RM) OV.sheet(cv, r); cv.remove();
        // the wrapping is gone: the sides show the real book
        const fresh = document.createElement('div'); fresh.innerHTML = boxHTML(api, rec, false, num);
        ['sb-back', 'sb-spine', 'sb-topf', 'sb-bot'].forEach((cls) => { const o = el.querySelector('.' + cls), n = fresh.querySelector('.' + cls); if (o && n) o.replaceWith(n); });
        api.onOpen && api.onOpen(id); setTimeout(panel, 280);
      }
      cv._finish = finish;
    }
  }
  return { destroy() { ro.disconnect(); } };
}

window.BooklyReveal = { shelf, sound: Snd };
})();
