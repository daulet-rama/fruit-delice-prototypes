/* Fruit Delice / b-pop — «Чипсы без чипсов».
   Signature: the BITE. Pointer/tap (or Enter/Space on «Откуси») bites a scalloped chunk out of the headline
   (SVG mask built from a cluster of circles), chip-coloured crumbs burst out and pile up on the ribbon
   (matter-js 0.20.0), procedural WebAudio crunch (off by default). */
(() => {
'use strict';

/* ======================= CONFIG (buy links + flavours) ======================= */
const CONFIG = {
  // labels/urls from sites/_kit/brand.json -> buy_links_PLACEHOLDER (replace urls when listings are live)
  buy: [
    { id: 'wb',   label: 'Wildberries',            url: '#buy', style: 'ink' },
    { id: 'ozon', label: 'Ozon',                   url: '#buy', style: 'ink' },
    { id: 'b2b',  label: 'Оптом и для магазинов',  url: '#buy', style: 'paper' },
  ],
  flavors: {
    melon:      { name: 'Дыня',    from: 'из дыни',     line: 'Янтарный хруст, сладкий как июль', word: 'дыня.',    adv: 5.146, c: '#F5A623',
                  crumbs: ['#F8C55C', '#E9A23B', '#CF8526', '#FFE4A3', '#B9701B'] },
    watermelon: { name: 'Арбуз',   from: 'из арбуза',   line: 'Сочное лето, сухой хруст',         word: 'арбуз.',   adv: 5.730, c: '#F0434A',
                  crumbs: ['#E3364C', '#B81D37', '#FF8C95', '#8E1527', '#F5BBA9'] },
    apricot:    { name: 'Абрикос', from: 'из абрикоса', line: 'Солнечный хруст с кислинкой',      word: 'абрикос.', adv: 7.682, c: '#F07423',
                  crumbs: ['#F89D3E', '#E0711B', '#FFC782', '#B5541A', '#FFDEA9'] },
    plum:       { name: 'Слива',   from: 'из сливы',    line: 'Глубокий вкус, тёмный хруст',      word: 'слива.',   adv: 5.756, c: '#B467B8',
                  crumbs: ['#6C2558', '#C8743F', '#E9A35B', '#3F1334', '#F3C27B'] },
  },
};

const A = window.FD_ASSETS || { pouch: {}, chips: {} };
const root = document.documentElement;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const mqReduce = matchMedia('(prefers-reduced-motion: reduce)');
let reduced = mqReduce.matches;
mqReduce.addEventListener?.('change', e => { reduced = e.matches; if (reduced) Phys.clear(); });
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const hero = $('.hero');
const status = $('#status');
let flavor = root.dataset.flavor || 'melon';

/* ======================= buy links ======================= */
(function buildBuy() {
  const box = $('#buyLinks');
  if (!box) return;
  for (const b of CONFIG.buy) {
    const a = document.createElement('a');
    a.className = `btn btn-lg ${b.style === 'paper' ? 'btn-paper' : 'btn-ink'}`;
    a.href = b.url;
    a.textContent = b.label;
    a.dataset.shop = b.id;
    if (/^https?:/.test(b.url)) { a.target = '_blank'; a.rel = 'noopener'; }
    box.append(a);
  }
})();

/* ======================= sound: procedural crunch ======================= */
const Snd = {
  ctx: null, on: false, noise: null,
  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      const len = Math.floor(this.ctx.sampleRate * 0.6);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noise = buf;
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return true;
  },
  crunch(k = 1) {
    if (!this.on || !this.ensure()) return;
    const c = this.ctx, t0 = c.currentTime + 0.005;
    const out = c.createGain(); out.gain.value = 0.5; out.connect(c.destination);
    const grains = Math.round(5 + clamp(k, 0.2, 1.3) * 9);
    const span = 0.09 + 0.1 * clamp(k, 0, 1);
    for (let i = 0; i < grains; i++) {
      const t = t0 + span * Math.pow(i / grains, 1.3) + rnd(0, 0.012);
      const src = c.createBufferSource(); src.buffer = this.noise;
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = rnd(1400, 6200); bp.Q.value = rnd(0.7, 2.4);
      const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 700;
      const g = c.createGain(); const dur = rnd(0.008, 0.045); const peak = rnd(0.35, 1) * (1 - i / grains * 0.5);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.0015); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(bp).connect(hp).connect(g).connect(out);
      src.start(t, rnd(0, 0.5), dur + 0.02);
    }
    // jaw thump
    const o = c.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(150, t0); o.frequency.exponentialRampToValueAtTime(52, t0 + 0.09);
    const og = c.createGain(); og.gain.setValueAtTime(0.0001, t0); og.gain.exponentialRampToValueAtTime(0.5, t0 + 0.004); og.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.12);
    o.connect(og).connect(out); o.start(t0); o.stop(t0 + 0.14);
  },
  click() { // teeth clacking on air
    if (!this.on || !this.ensure()) return;
    const c = this.ctx, t = c.currentTime + 0.005;
    const o = c.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(1800, t); o.frequency.exponentialRampToValueAtTime(900, t + 0.03);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + 0.06);
  },
};
const soundBtn = $('#sound');
soundBtn?.addEventListener('click', () => {
  Snd.on = !Snd.on;
  soundBtn.setAttribute('aria-pressed', String(Snd.on));
  if (Snd.on) { Snd.ensure(); Snd.crunch(0.5); }
});

/* ======================= physics crumbs (matter-js) ======================= */
const canvas = $('#crumbs');
const ctx2d = canvas.getContext('2d');
const Phys = {
  M: null, engine: null, statics: [], crumbs: [], running: false, w: 0, h: 0, dpr: 1, idle: 0, sprites: {},
  ok() { return !!(this.M || (window.Matter && (this.M = window.Matter))); },
  init() {
    if (this.engine || !this.ok()) return !!this.engine;
    const { Engine } = this.M;
    this.engine = Engine.create({ enableSleeping: true, positionIterations: 8, velocityIterations: 6 });
    this.engine.gravity.y = 1.05;
    this.resize(true);
    return true;
  },
  resize(force) {
    const r = hero.getBoundingClientRect();
    const w = Math.round(r.width), h = Math.round(r.height);
    const widthChanged = Math.abs(w - this.w) > 40;
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(w * this.dpr); canvas.height = Math.round(h * this.dpr);
    this.w = w; this.h = h;
    if (!this.engine) return;
    if (widthChanged && !force) this.clear();
    this.buildStatics();
    this.draw();
  },
  buildStatics() {
    const { Bodies, Composite } = this.M;
    for (const b of this.statics) Composite.remove(this.engine.world, b);
    const hr = hero.getBoundingClientRect();
    const opts = { isStatic: true, friction: 0.9, frictionStatic: 1, restitution: 0.05 };
    const s = [];
    const rb = $('#ribbon');
    if (rb) {
      const r = rb.getBoundingClientRect();
      const m = new DOMMatrixReadOnly(getComputedStyle(rb).transform);
      const ang = Math.atan2(m.b, m.a);
      const len = rb.offsetWidth, th = rb.offsetHeight;
      const cx = r.left + r.width / 2 - hr.left, cy = r.top + r.height / 2 - hr.top;
      s.push(Bodies.rectangle(cx, cy, len, th, { ...opts, angle: ang }));
    }
    s.push(Bodies.rectangle(this.w / 2, this.h + 30, this.w * 3, 60, opts));           // safety floor
    s.push(Bodies.rectangle(-30, this.h / 2, 60, this.h * 4, opts));                    // walls
    s.push(Bodies.rectangle(this.w + 30, this.h / 2, 60, this.h * 4, opts));
    Composite.add(this.engine.world, s);
    this.statics = s;
  },
  clear() {
    if (!this.engine) return;
    const { Composite } = this.M;
    for (const b of this.crumbs) Composite.remove(this.engine.world, b);
    this.crumbs = [];
    ctx2d.clearRect(0, 0, canvas.width, canvas.height);
  },
  sprite(fl) {
    const c = (A.chips && A.chips[fl]) || [];
    if (!c.length) return null;
    const key = fl;
    if (!this.sprites[key]) {
      this.sprites[key] = c.map(ch => { const im = new Image(); im.src = 'a/chip/' + ch.crumb; return im; });
    }
    const arr = this.sprites[key].filter(im => im.complete && im.naturalWidth);
    return arr.length ? arr[Math.floor(Math.random() * arr.length)] : null;
  },
  burst(points, origin, unitPx, count, fl) {
    if (reduced || !this.init()) return;
    const { Bodies, Body, Composite } = this.M;
    const pal = CONFIG.flavors[fl].crumbs;
    const big = clamp(unitPx * 70, 7, 22);
    const add = [];
    for (let i = 0; i < count; i++) {
      const p = points[Math.floor(Math.random() * points.length)] || origin;
      const r = clamp(rnd(0.35, 1) * big * (Math.random() < 0.15 ? 1.5 : 1), 3.5, 30);
      const b = Bodies.polygon(p.x, p.y, 3 + Math.floor(Math.random() * 4), r, {
        restitution: 0.18, friction: 0.75, frictionStatic: 0.95, frictionAir: 0.014, density: 0.0018, slop: 0.04,
      });
      Body.scale(b, 1, rnd(0.42, 0.85));
      Body.setAngle(b, rnd(0, Math.PI * 2));
      const dx = p.x - origin.x, dy = p.y - origin.y, d = Math.hypot(dx, dy) || 1;
      Body.setVelocity(b, { x: (dx / d) * rnd(1.5, 6.5) + rnd(-2.2, 2.2), y: (dy / d) * rnd(1, 4) - rnd(3, 8.5) });
      Body.setAngularVelocity(b, rnd(-0.35, 0.35));
      b.plugin = { fill: pal[Math.floor(Math.random() * pal.length)], lw: clamp(r * 0.16, 1.1, 2.4) };
      add.push(b);
    }
    // 1-2 real chip sprites per bite (bare cut-out of the flavour's chip)
    const nSpr = count > 14 ? 2 : count > 6 ? 1 : 0;
    for (let i = 0; i < nSpr; i++) {
      const im = this.sprite(fl);
      if (!im) break;
      const w = clamp(unitPx * rnd(150, 210), 18, 64), h = w * im.naturalHeight / im.naturalWidth;
      const p = points[Math.floor(Math.random() * points.length)] || origin;
      const b = Bodies.rectangle(p.x, p.y, w, h * 0.55, { restitution: 0.12, friction: 0.8, frictionAir: 0.02, density: 0.0015, chamfer: { radius: Math.min(w, h * 0.55) * 0.3 } });
      Body.setAngle(b, rnd(-0.6, 0.6));
      Body.setVelocity(b, { x: rnd(-4, 4), y: -rnd(4, 9) });
      Body.setAngularVelocity(b, rnd(-0.2, 0.2));
      b.plugin = { img: im, w, h };
      add.push(b);
    }
    Composite.add(this.engine.world, add);
    this.crumbs.push(...add);
    // cap the pile: drop the oldest
    const MAX = 460;
    if (this.crumbs.length > MAX) {
      const old = this.crumbs.splice(0, this.crumbs.length - MAX);
      for (const b of old) Composite.remove(this.engine.world, b);
    }
    this.idle = 0;
    this.start();
  },
  start() {
    if (this.running) return;
    this.running = true;
    let last = performance.now();
    const step = (now) => {
      const dt = Math.min(33, now - last); last = now;
      this.M.Engine.update(this.engine, dt > 0 ? dt : 16.7);
      this.draw();
      const awake = this.crumbs.some(b => !b.isSleeping && b.speed > 0.05);
      this.idle = awake ? 0 : this.idle + 1;
      if (this.idle > 40 || document.hidden) { this.running = false; return; }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  },
  draw() {
    const g = ctx2d, d = this.dpr;
    g.setTransform(d, 0, 0, d, 0, 0);
    g.clearRect(0, 0, this.w, this.h);
    g.lineJoin = 'round';
    for (const b of this.crumbs) {
      const p = b.plugin;
      if (p.img) {
        g.save(); g.translate(b.position.x, b.position.y); g.rotate(b.angle);
        g.drawImage(p.img, -p.w / 2, -p.h / 2, p.w, p.h);
        g.restore();
        continue;
      }
      const v = b.vertices;
      g.beginPath(); g.moveTo(v[0].x, v[0].y);
      for (let i = 1; i < v.length; i++) g.lineTo(v[i].x, v[i].y);
      g.closePath();
      g.fillStyle = p.fill; g.fill();
      g.lineWidth = p.lw; g.strokeStyle = '#111010'; g.stroke();
    }
  },
};
let rzT;
addEventListener('resize', () => { clearTimeout(rzT); rzT = setTimeout(() => Phys.resize(), 180); });

/* ======================= the headline you can bite ======================= */
const SVGNS = 'http://www.w3.org/2000/svg';
const Lines = $$('.hl-line').map(svg => {
  const vb = svg.viewBox.baseVal;
  return { svg, vb: { x: vb.x, y: vb.y, w: vb.width, h: vb.height }, text: $('.t-ink', svg).textContent.trim(),
    bh: $('.bh', svg), br: $('.br', svg), s: 0.1, g: null, data: null, cw: 0, ch: 0, total: 1, bites: [], wrap: svg.closest('.hl') };
});
const FONT_STACK = '"Dela Gothic One", "Arial Black", sans-serif';

function buildInk(L) {
  const c = document.createElement('canvas');
  c.width = Math.ceil(L.vb.w * L.s); c.height = Math.ceil(L.vb.h * L.s);
  const g = c.getContext('2d', { willReadFrequently: true });
  g.setTransform(L.s, 0, 0, L.s, -L.vb.x * L.s, -L.vb.y * L.s);
  g.font = `1000px ${FONT_STACK}`; g.textBaseline = 'alphabetic'; g.fillStyle = '#000';
  g.fillText(L.text, 0, 0);
  L.g = g; L.cw = c.width; L.ch = c.height;
  for (const b of L.bites) cutInk(L, b, false);
  L.data = g.getImageData(0, 0, c.width, c.height).data;
  if (!L.bites.length) { let n = 0; for (let i = 3; i < L.data.length; i += 4) if (L.data[i] > 127) n++; L.total = n || 1; }
}
function isInk(L, ux, uy) {
  const x = Math.floor((ux - L.vb.x) * L.s), y = Math.floor((uy - L.vb.y) * L.s);
  if (x < 0 || y < 0 || x >= L.cw || y >= L.ch) return false;
  return L.data[(y * L.cw + x) * 4 + 3] > 127;
}
function remaining(L) { let n = 0; for (let i = 3; i < L.data.length; i += 4) if (L.data[i] > 127) n++; return n / L.total; }

function makeBite(cx, cy, R) {
  const circles = [{ x: cx, y: cy, r: R }];
  const n = 9 + Math.floor(Math.random() * 3), a0 = rnd(0, Math.PI * 2);
  for (let k = 0; k < n; k++) {
    const a = a0 + k * 2 * Math.PI / n + rnd(-0.14, 0.14), d = R * rnd(0.84, 0.94);
    circles.push({ x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d, r: R * rnd(0.22, 0.31) });
  }
  return { cx, cy, R, circles, rim: R * 0.11, els: [] };
}
function cutInk(L, b, refresh = true) {
  const g = L.g;
  g.save(); g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000';
  for (const c of b.circles) { g.beginPath(); g.arc(c.x, c.y, c.r, 0, Math.PI * 2); g.fill(); }
  g.restore();
  if (refresh) L.data = g.getImageData(0, 0, L.cw, L.ch).data;
}
function measure(L, b) { // ink pixels the bite would remove + sample points (user units)
  let removed = 0; const samples = [];
  const minx = Math.max(0, Math.floor((b.cx - b.R * 1.25 - L.vb.x) * L.s)), maxx = Math.min(L.cw - 1, Math.ceil((b.cx + b.R * 1.25 - L.vb.x) * L.s));
  const miny = Math.max(0, Math.floor((b.cy - b.R * 1.25 - L.vb.y) * L.s)), maxy = Math.min(L.ch - 1, Math.ceil((b.cy + b.R * 1.25 - L.vb.y) * L.s));
  for (let y = miny; y <= maxy; y++) for (let x = minx; x <= maxx; x++) {
    if (L.data[(y * L.cw + x) * 4 + 3] <= 127) continue;
    const ux = (x + 0.5) / L.s + L.vb.x, uy = (y + 0.5) / L.s + L.vb.y;
    if (!b.circles.some(c => (ux - c.x) ** 2 + (uy - c.y) ** 2 <= c.r * c.r)) continue;
    removed++;
    if (samples.length < 80) samples.push({ x: ux, y: uy }); else if (Math.random() < 80 / removed) samples[Math.floor(Math.random() * 80)] = { x: ux, y: uy };
  }
  return { removed, samples };
}
// a bite always takes a chunk out of an EDGE of a letter: snap the bite centre to just outside the nearest edge
function snap(L, ux, uy, R) {
  const inside = isInk(L, ux, uy);
  let best = null;
  for (let k = 0; k < 24; k++) {
    const a = k * Math.PI / 12, dx = Math.cos(a), dy = Math.sin(a);
    for (let d = 10; d <= R * 1.7; d += 10) {
      if (isInk(L, ux + dx * d, uy + dy * d) !== inside) { if (!best || d < best.d) best = { d, dx, dy }; break; }
    }
  }
  if (!best) return inside ? { x: ux, y: uy } : null;
  const ex = ux + best.dx * best.d, ey = uy + best.dy * best.d;
  const out = inside ? 1 : -1; // direction from the ink toward empty space
  return { x: ex + best.dx * out * R * 0.36, y: ey + best.dy * out * R * 0.36 };
}
function circleEl(c, r) {
  const e = document.createElementNS(SVGNS, 'circle');
  e.setAttribute('cx', c.x.toFixed(1)); e.setAttribute('cy', c.y.toFixed(1)); e.setAttribute('r', r.toFixed(1)); e.setAttribute('fill', '#000');
  return e;
}
function addBiteSvg(L, b, animate) {
  const hole = [], rim = [];
  for (const c of b.circles) {
    const h = circleEl(c, animate ? 0 : c.r), r = circleEl(c, animate ? 0 : c.r + b.rim);
    L.bh.append(h); L.br.append(r); hole.push([h, c.r]); rim.push([r, c.r + b.rim]);
  }
  b.els = [...hole, ...rim];
  if (!animate) return;
  const t0 = performance.now(), D = 110;
  const tick = (now) => {
    const k = clamp((now - t0) / D, 0, 1), e = 1 - Math.pow(1 - k, 3);
    for (const [el, r] of b.els) el.setAttribute('r', (r * e).toFixed(1));
    if (k < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
function heal(L, after) {
  const els = L.bites.flatMap(b => b.els);
  L.bites = [];
  const done = () => { L.bh.replaceChildren(); L.br.replaceChildren(); buildInk(L); after && after(); };
  if (reduced || !els.length) { done(); return; }
  const t0 = performance.now(), D = 420;
  const r0 = els.map(([el]) => +el.getAttribute('r'));
  const tick = (now) => {
    const k = clamp((now - t0) / D, 0, 1), e = Math.pow(1 - k, 2);
    els.forEach(([el], i) => el.setAttribute('r', (r0[i] * e).toFixed(1)));
    if (k < 1) requestAnimationFrame(tick); else done();
  };
  requestAnimationFrame(tick);
}

const biteBtn = $('#biteBtn');
let bitesCount = 0, fontsReady = false;
function feedback(L, k) {
  if (!reduced) {
    L.wrap.classList.remove('shake'); void L.wrap.offsetWidth; L.wrap.classList.add('shake');
    setTimeout(() => L.wrap.classList.remove('shake'), 200);
  }
  biteBtn.classList.add('chomp'); setTimeout(() => biteBtn.classList.remove('chomp'), 140);
  Snd.crunch(k);
}
function doBite(L, cx, cy, R) {
  if (!L.data) return false;
  const b = makeBite(cx, cy, R);
  const { removed, samples } = measure(L, b);
  if (removed < 6) { Snd.click(); return false; }
  L.bites.push(b);
  addBiteSvg(L, b, !reduced);
  cutInk(L, b);
  bitesCount++;
  const full = Math.PI * R * R * L.s * L.s;               // ink pixels of a "full" bite
  feedback(L, removed / full);
  // crumbs: from the removed ink, in hero pixels
  const m = L.svg.getScreenCTM(), hr = hero.getBoundingClientRect();
  if (m) {
    const toHero = (x, y) => ({ x: m.a * x + m.c * y + m.e - hr.left, y: m.b * x + m.d * y + m.f - hr.top });
    const pts = samples.map(p => toHero(p.x, p.y));
    const n = clamp(Math.round(34 * removed / full), 5, 40);
    Phys.burst(pts, toHero(cx, cy), m.a, n, flavor);
  }
  if (bitesCount === 1) status.textContent = 'Хрусть! Заголовок надкушен.';
  // eaten too much: the letters grow back so the headline stays readable
  if (remaining(L) < 0.5) setTimeout(() => heal(L), 900);
  return true;
}
function biteAtClient(L, clientX, clientY) {
  const m = L.svg.getScreenCTM();
  if (!m || !L.data) return;
  const p = new DOMPoint(clientX, clientY).matrixTransform(m.inverse());
  const R = rnd(185, 245);
  const s = snap(L, p.x, p.y, R);
  if (!s) { Snd.click(); return; }
  doBite(L, s.x, s.y, R);
}
function autoBite() { // keyboard / button / intro: pick a random edge point on the line with the most ink left
  const ready = Lines.filter(L => L.data);
  if (!ready.length) return;
  const L = ready.map(L => [L, remaining(L) * (0.7 + Math.random() * 0.6)]).sort((a, b) => b[1] - a[1])[0][0];
  // never bite where nobody can see it: under the pouch sticker / the badge, or off-screen in the bleed
  const m = L.svg.getScreenCTM();
  const blockers = [$('#pouchImg'), biteBtn].map(el => el.getBoundingClientRect());
  const hidden = (ux, uy) => {
    if (!m) return false;
    const sx = m.a * ux + m.c * uy + m.e, sy = m.b * ux + m.d * uy + m.f;
    if (sx < 24 || sx > innerWidth - 24) return true;
    return blockers.some(r => sx > r.left + r.width * 0.12 && sx < r.right - r.width * 0.12 && sy > r.top + r.height * 0.08 && sy < r.bottom - r.height * 0.08);
  };
  for (let tries = 0; tries < 600; tries++) {
    const x = Math.floor(Math.random() * L.cw), y = Math.floor(Math.random() * L.ch);
    const i = (y * L.cw + x) * 4 + 3;
    if (L.data[i] <= 127) continue;
    if (hidden((x + 0.5) / L.s + L.vb.x, (y + 0.5) / L.s + L.vb.y)) continue;
    // edge pixel: an empty neighbour within 3px
    let edge = null;
    for (const [dx, dy] of [[3, 0], [-3, 0], [0, 3], [0, -3]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= L.cw || ny >= L.ch || L.data[(ny * L.cw + nx) * 4 + 3] <= 127) { edge = [dx, dy]; break; }
    }
    if (!edge) continue;
    const R = rnd(190, 240), ux = (x + 0.5) / L.s + L.vb.x, uy = (y + 0.5) / L.s + L.vb.y;
    const d = Math.hypot(edge[0], edge[1]);
    if (doBite(L, ux + edge[0] / d * R * 0.4, uy + edge[1] / d * R * 0.4, R)) return;
  }
}

for (const L of Lines) {
  let down = null;
  L.svg.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') { if (e.button === 0) { e.preventDefault(); biteAtClient(L, e.clientX, e.clientY); } return; }
    down = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId };
  });
  L.svg.addEventListener('pointerup', (e) => {
    if (!down || e.pointerId !== down.id) return;
    if (Math.hypot(e.clientX - down.x, e.clientY - down.y) < 12 && performance.now() - down.t < 650) biteAtClient(L, e.clientX, e.clientY);
    down = null;
  });
  L.svg.addEventListener('pointercancel', () => { down = null; });
}
biteBtn.addEventListener('click', () => autoBite());

/* ======================= flavour switch ======================= */
const wipe = $('#wipe');
const pouchImg = $('#pouchImg');
const flBtns = $$('.fl');
let swapToken = 0;
function setFlavor(id, btn) {
  if (id === flavor || !CONFIG.flavors[id]) return;
  const F = CONFIG.flavors[id];
  flavor = id;
  flBtns.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.flavor === id)));
  // 1) the poster colour wipes out of the pressed button
  const hr = hero.getBoundingClientRect(), br = (btn || hero).getBoundingClientRect();
  const x = br.left + br.width / 2 - hr.left, y = br.top + br.height / 2 - hr.top;
  const R = Math.hypot(Math.max(x, hr.width - x), Math.max(y, hr.height - y)) + 20;
  wipe.style.setProperty('--wc', F.c);
  const commit = () => { root.dataset.flavor = id; $('meta[name="theme-color"]')?.setAttribute('content', F.c); };
  if (reduced || !wipe.animate) commit();
  else {
    wipe.getAnimations().forEach(a => a.cancel());
    const an = wipe.animate([{ clipPath: `circle(0px at ${x}px ${y}px)` }, { clipPath: `circle(${R}px at ${x}px ${y}px)` }],
      { duration: 520, easing: 'cubic-bezier(.2,.9,.25,1)', fill: 'forwards' });
    an.onfinish = () => { commit(); requestAnimationFrame(() => an.cancel()); };
  }
  // 2) copy
  $('#fLine').textContent = F.line;
  $('#fFrom').textContent = F.from;
  const sw = $('#sWord'); sw.textContent = F.word; setSostavSize(F);
  const chip = (A.chips[id] || [])[0];
  const cb = $('#chipBig');
  if (chip && cb) { cb.src = 'a/chip/' + chip.st; cb.width = chip.w; cb.height = chip.h; cb.alt = `Чипс ${F.from} крупным планом`; }
  status.textContent = `Вкус: ${F.name}`;
  // 3) slap the new sticker
  swapPouch(id, F);
  // 4) a fresh poster: bites heal (the crumbs stay in the pile)
  Lines.forEach(L => L.bites.length && heal(L));
}
function swapPouch(id, F) {
  const P = A.pouch && A.pouch[id];
  if (!P || !P.l) return;
  const tok = ++swapToken;
  const base = getComputedStyle(pouchImg).transform;
  const b0 = base === 'none' ? '' : base;
  const next = new Image();
  next.sizes = pouchImg.sizes;
  next.srcset = `a/stk/${P.m[0]} ${P.m[1]}w, a/stk/${P.l[0]} ${P.l[1]}w`;
  next.src = 'a/stk/' + P.l[0];
  const out = reduced ? null : pouchImg.animate([{ transform: b0, opacity: 1 }, { transform: `${b0} rotate(12deg) scale(.84)`, opacity: 0 }],
    { duration: 170, easing: 'cubic-bezier(.5,0,.75,0)', fill: 'forwards' });
  Promise.all([next.decode().catch(() => {}), out ? out.finished.catch(() => {}) : null]).then(() => {
    if (tok !== swapToken) return;
    pouchImg.srcset = next.srcset; pouchImg.src = next.src;
    pouchImg.alt = `Пачка Fruit Delice «Фруктовые снеки ${F.from}», 50 г`;
    out && out.cancel();
    if (!reduced) pouchImg.animate([
      { transform: `${b0} rotate(-10deg) scale(1.24)`, opacity: 0, filter: 'drop-shadow(0 46px 40px rgb(0 0 0 / .18))' },
      { opacity: 1, offset: 0.3 },
      { transform: b0, opacity: 1, filter: 'drop-shadow(0 22px 22px rgb(0 0 0 / .28)) drop-shadow(0 3px 3px rgb(0 0 0 / .18))' },
    ], { duration: 460, easing: 'cubic-bezier(.16,1,.3,1)' });
  });
}
function setSostavSize(F) {
  const el = $('#sWord');
  if (el) el.style.setProperty('--sw', `min(20vw, calc(var(--hl-w) * .94 / ${F.adv}))`);
}
flBtns.forEach(b => b.addEventListener('click', () => setFlavor(b.dataset.flavor, b)));
setSostavSize(CONFIG.flavors[flavor]);

/* ======================= boot ======================= */
async function boot() {
  try { await document.fonts.load(`400 100px ${FONT_STACK}`, 'ЧИПСЫОВ'); } catch (e) { /* fallback font is fine */ }
  await document.fonts.ready;
  fontsReady = true;
  Lines.forEach(buildInk);
  Phys.init();
  Phys.sprite(flavor);
  const q = new URLSearchParams(location.search);
  const demo = +(q.get('demo') || 0);                       // QA hook: ?demo=6 performs 6 bites after the intro
  const qf = q.get('flavor');                               // QA hook: ?flavor=plum
  if (qf && CONFIG.flavors[qf]) setFlavor(qf, $(`.fl[data-flavor="${qf}"]`));
  // the poster bites itself once: the top-right corner of «Ы» (shows the mechanic before anyone touches it)
  setTimeout(() => {
    const L = Lines[0];
    if (L && L.data) doBite(L, 4655, -800, 290);
    for (let i = 0; i < Math.min(demo, 12); i++) setTimeout(autoBite, 380 + i * 260);
  }, reduced ? 200 : 650);
}
if (document.readyState === 'complete') boot(); else addEventListener('load', boot, { once: true });
})();
