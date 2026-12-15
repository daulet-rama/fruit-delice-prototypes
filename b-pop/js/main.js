/* Fruit Delice / b-pop — «Чипсы без чипсов».
   Signature: the BITE. Pointer/tap (or Enter/Space on «Откуси») bites a chunk out of the headline: an SVG mask built from
   one jaw arc, 3-5 tooth scallops on the side that faces the ink and a ring of tiny fracture circles; the letter shows a
   thin, broken, porous rim (the inside of a crisp) with a 1px deep line. Irregular chip shards burst out of the removed ink
   and pile up on the ХРУСТ tape (matter-js 0.20.0). Procedural WebAudio crunch (off by default). */
(() => {
'use strict';

/* ======================= CONFIG (buy links + flavours) ======================= */
const CONFIG = {
  // labels/urls from sites/_kit/brand.json -> buy_links_PLACEHOLDER (replace urls when listings are live)
  buy: [
    { id: 'wb',   label: 'Wildberries',            url: '#buy', style: 'sticker' },
    { id: 'ozon', label: 'Ozon',                   url: '#buy', style: 'sticker' },
    { id: 'b2b',  label: 'Оптом и для магазинов',  url: '#buy', style: 'link' },
  ],
  tallyGoal: 8,           // bites until the counter turns into «Кончилось? Ещё пачку»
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
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

const hero = $('.hero');
const buyS = $('#buy');
const status = $('#status');
let flavor = root.dataset.flavor || 'melon';

/* ======================= buy links ======================= */
const buyBox = $('#buyLinks');
for (const b of CONFIG.buy) {
  const a = document.createElement('a');
  a.className = b.style === 'link' ? 'shop-b2b' : 'shop';
  a.href = b.url;
  a.textContent = b.label;
  a.dataset.shop = b.id;
  if (/^https?:/.test(b.url)) { a.target = '_blank'; a.rel = 'noopener'; }
  buyBox.append(a);
}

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
    const o = c.createOscillator(); o.type = 'sine';           // jaw thump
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

/* ======================= chip images (sprites + shard textures) ======================= */
const Chip = {
  img: {}, tex: {}, pat: {},
  load(fl) {
    if (this.img[fl]) return;
    const c = (A.chips && A.chips[fl]) || [];
    this.img[fl] = c.flatMap(ch => (ch.frags && ch.frags.length ? ch.frags.map((n, i) => [n, (ch.hulls || [])[i]]) : [[ch.crumb, null]]))
      .map(([n, hull]) => { const im = new Image(); im.decoding = 'async'; im.src = 'a/chip/' + n; im._hull = hull && hull.length > 2 ? hull : null; return im; });
    this.tex[fl] = c.map(ch => { const im = new Image(); im.decoding = 'async'; im.src = 'a/chip/' + ch.tex; return im; });
  },
  sprite(fl) { this.load(fl); const a = this.img[fl].filter(im => im.complete && im.naturalWidth); return a.length ? pick(a) : null; },
  pattern(g, fl) {
    this.load(fl);
    if (this.pat[fl]) return this.pat[fl];
    const t = this.tex[fl].find(im => im.complete && im.naturalWidth);
    if (!t) return null;
    try { this.pat[fl] = g.createPattern(t, 'repeat'); } catch (e) { this.pat[fl] = null; }
    return this.pat[fl];
  },
};

/* ======================= physics crumbs (matter-js), one stage per poster ======================= */
const M = () => window.Matter || null;
class Stage {
  constructor(section, canvas, grounds) {
    this.section = section; this.canvas = canvas; this.g = canvas.getContext('2d'); this.grounds = grounds;
    this.engine = null; this.statics = []; this.crumbs = []; this.running = false; this.w = 0; this.h = 0; this.dpr = 1; this.idle = 0;
  }
  init() {
    if (this.engine) return true;
    const Mx = M(); if (!Mx) return false;
    this.engine = Mx.Engine.create({ enableSleeping: true, positionIterations: 8, velocityIterations: 6 });
    this.engine.gravity.y = 1.05;
    this.resize(true);
    return true;
  }
  resize(force) {
    const r = this.section.getBoundingClientRect();
    const w = Math.round(r.width), h = Math.round(r.height);
    const widthChanged = Math.abs(w - this.w) > 40;
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(w * this.dpr); this.canvas.height = Math.round(h * this.dpr);
    this.w = w; this.h = h;
    if (!this.engine) return;
    if (widthChanged && !force) this.clear();
    this.buildStatics();
    this.draw();
  }
  buildStatics() {
    const { Bodies, Composite } = M();
    for (const b of this.statics) Composite.remove(this.engine.world, b);
    const sr = this.section.getBoundingClientRect();
    const opts = { isStatic: true, friction: 0.9, frictionStatic: 1, restitution: 0.04 };
    const s = [];
    for (const el of this.grounds()) {
      if (!el || !el.offsetWidth) continue;
      const r = el.getBoundingClientRect();
      const m = new DOMMatrixReadOnly(getComputedStyle(el).transform);
      const ang = Math.atan2(m.b, m.a);
      const len = el.offsetWidth, th = el.offsetHeight;
      s.push(Bodies.rectangle(r.left + r.width / 2 - sr.left, r.top + r.height / 2 - sr.top, len, th, { ...opts, angle: ang }));
    }
    s.push(Bodies.rectangle(this.w / 2, this.h + 30 - 2, this.w * 3, 60, opts));          // floor
    s.push(Bodies.rectangle(-30, this.h / 2, 60, this.h * 4, opts));                       // walls
    s.push(Bodies.rectangle(this.w + 30, this.h / 2, 60, this.h * 4, opts));
    Composite.add(this.engine.world, s);
    this.statics = s;
  }
  clear() {
    if (!this.engine) return;
    const { Composite } = M();
    for (const b of this.crumbs) Composite.remove(this.engine.world, b);
    this.crumbs = [];
    this.g.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }
  // irregular flat shard: random convex hull of 6-9 points with a random radius per vertex, squashed
  shard(x, y, r) {
    const { Bodies, Vertices } = M();
    const n = 6 + Math.floor(Math.random() * 4), pts = [];
    const sq = rnd(0.42, 0.82);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rnd(-0.32, 0.32), k = rnd(0.42, 1);
      pts.push({ x: Math.cos(a) * r * k, y: Math.sin(a) * r * k * sq });
    }
    const hull = Vertices.hull(pts);
    return Bodies.fromVertices(x, y, [hull], {
      restitution: 0.14, friction: 0.8, frictionStatic: 0.95, frictionAir: r < 3.2 ? 0.011 : 0.014, density: 0.0018, slop: 0.03,
    });
  }
  burst(points, origin, unitPx, count, fl) {
    if (reduced || !this.init()) return;
    const { Body, Composite } = M();
    const pal = CONFIG.flavors[fl].crumbs;
    const big = clamp(unitPx * 30, 7, 10);                 // radius of the biggest shards (14-20 px across)
    const add = [];
    for (let i = 0; i < count; i++) {
      const p = points[Math.floor(Math.random() * points.length)] || origin;
      const t = Math.random();
      const kind = t < 0.66 ? 0 : t < 0.9 ? 1 : 2;           // many tiny, some medium, a few big
      const r = kind === 0 ? rnd(1.5, 3) : kind === 1 ? rnd(3.4, 5.6) : rnd(big * 0.75, big);
      const b = this.shard(p.x + rnd(-2, 2), p.y + rnd(-2, 2), r);
      Body.setAngle(b, rnd(0, Math.PI * 2));
      const dx = p.x - origin.x, dy = p.y - origin.y, d = Math.hypot(dx, dy) || 1;
      const kick = kind === 0 ? 1.35 : kind === 1 ? 1 : 0.8;
      Body.setVelocity(b, { x: ((dx / d) * rnd(1.2, 6) + rnd(-2.4, 2.4)) * kick, y: ((dy / d) * rnd(1, 3.6) - rnd(2.6, 8)) * kick });
      Body.setAngularVelocity(b, rnd(-0.4, 0.4));
      b.plugin = { kind, fl, fill: pick(pal), tx: rnd(0, 96), ty: rnd(0, 96), ts: rnd(0.32, 0.5) };
      add.push(b);
    }
    // 1-2 whole chip pieces per bigger bite (the bare chip cut-out, same art as the stickers)
    const nSpr = count > 36 ? 2 : count > 14 ? 1 : 0;
    for (let i = 0; i < nSpr; i++) {
      const im = Chip.sprite(fl);
      if (!im) break;
      const sc = clamp(unitPx * rnd(120, 165), 18, 50) / Math.max(im.naturalWidth, im.naturalHeight);
      const w = im.naturalWidth * sc, h = im.naturalHeight * sc;
      const p = points[Math.floor(Math.random() * points.length)] || origin;
      const bo = { restitution: 0.1, friction: 0.85, frictionStatic: 0.95, frictionAir: 0.022, density: 0.0015 };
      let b, off = { x: 0, y: 0 };
      if (im._hull) {                                         // the fragment's real outline: it lands flat, like a broken chip
        const hv = im._hull.map(([x, y]) => ({ x: x * sc, y: y * sc }));
        off = M().Vertices.centre(hv);
        b = M().Bodies.fromVertices(p.x, p.y, [hv], bo);
      } else {
        b = M().Bodies.rectangle(p.x, p.y, w * 0.82, h * 0.62, { ...bo, chamfer: { radius: Math.min(w, h) * 0.22 } });
      }
      Body.setAngle(b, rnd(-0.6, 0.6));
      Body.setVelocity(b, { x: rnd(-4, 4), y: -rnd(4, 8.5) });
      Body.setAngularVelocity(b, rnd(-0.2, 0.2));
      b.plugin = { img: im, w, h, ox: -off.x, oy: -off.y };
      add.push(b);
    }
    Composite.add(this.engine.world, add);
    this.crumbs.push(...add);
    const MAX = 560;                                        // cap the pile: drop the oldest
    if (this.crumbs.length > MAX) {
      const old = this.crumbs.splice(0, this.crumbs.length - MAX);
      for (const b of old) Composite.remove(this.engine.world, b);
    }
    this.idle = 0;
    this.start();
  }
  start() {
    if (this.running) return;
    this.running = true;
    let last = performance.now();
    const step = (now) => {
      const dt = Math.min(33, now - last); last = now;
      M().Engine.update(this.engine, dt > 0 ? dt : 16.7);
      this.draw();
      const awake = this.crumbs.some(b => !b.isSleeping && b.speed > 0.05);
      this.idle = awake ? 0 : this.idle + 1;
      if (this.idle > 40 || document.hidden) { this.running = false; return; }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  draw() {
    const g = this.g, d = this.dpr;
    g.setTransform(d, 0, 0, d, 0, 0);
    g.clearRect(0, 0, this.w, this.h);
    g.lineJoin = 'round';
    for (const b of this.crumbs) {
      const p = b.plugin;
      if (p.img) {
        g.save(); g.translate(b.position.x, b.position.y); g.rotate(b.angle);
        g.drawImage(p.img, -p.w / 2 + (p.ox || 0), -p.h / 2 + (p.oy || 0), p.w, p.h);
        g.restore();
        continue;
      }
      const v = b.vertices;
      g.beginPath(); g.moveTo(v[0].x, v[0].y);
      for (let i = 1; i < v.length; i++) g.lineTo(v[i].x, v[i].y);
      g.closePath();
      let fill = p.fill;
      if (p.kind) {                                            // medium + big shards: the chip itself, clipped into the shard
        const pat = Chip.pattern(g, p.fl);
        if (pat && pat.setTransform) {
          pat.setTransform(new DOMMatrix().translate(b.position.x, b.position.y).rotate(b.angle * 57.2958).translate(p.tx, p.ty).scale(p.ts));
          fill = pat;
        }
      }
      g.fillStyle = fill; g.fill();
      if (p.kind === 2) { g.lineWidth = 0.7; g.strokeStyle = 'rgba(17,16,16,.28)'; g.stroke(); }
    }
  }
}

const heroStage = new Stage(hero, $('#crumbs'), () => [$('#ribbon'), $('#groundM')]);
const buyStage = new Stage(buyS, $('#crumbsC'), () => []);
const stages = [heroStage, buyStage];
let rzT;
addEventListener('resize', () => { clearTimeout(rzT); rzT = setTimeout(() => { stages.forEach(s => s.engine && s.resize()); setupTuck(); }, 180); });
mqReduce.addEventListener?.('change', e => { reduced = e.matches; if (reduced) stages.forEach(s => s.clear()); });

/* ======================= the headline you can bite ======================= */
const SVGNS = 'http://www.w3.org/2000/svg';
const FONT_STACK = '"Dela Gothic One", "Arial Black", sans-serif';
let uid = 0;
function mkMask(svg, vb) {
  const id = 'bm' + (uid++);
  const m = document.createElementNS(SVGNS, 'mask');
  m.setAttribute('id', id); m.setAttribute('maskUnits', 'userSpaceOnUse');
  const pad = 800;
  for (const [k, v] of [['x', vb.x - pad], ['y', vb.y - pad], ['width', vb.w + pad * 2], ['height', vb.h + pad * 2]]) m.setAttribute(k, v);
  const r = document.createElementNS(SVGNS, 'rect');
  for (const [k, v] of [['x', vb.x - pad], ['y', vb.y - pad], ['width', vb.w + pad * 2], ['height', vb.h + pad * 2]]) r.setAttribute(k, v);
  r.setAttribute('fill', '#fff');
  const g = document.createElementNS(SVGNS, 'g');
  m.append(r, g);
  $('defs', svg).append(m);
  return { id, g };
}
const Lines = $$('.hl-line').map(svg => {
  const vb0 = svg.viewBox.baseVal, vb = { x: vb0.x, y: vb0.y, w: vb0.width, h: vb0.height };
  const L = { svg, vb, text: $('.w', svg).textContent.trim(), s: 0.1, g: null, data: null, cw: 0, ch: 0, total: 1, bites: [],
    wrap: svg.closest('.hl'), stage: svg.closest('.buy') ? buyStage : heroStage, scope: svg.closest('.buy') ? 'buy' : 'hero' };
  const mh = mkMask(svg, vb), ml = mkMask(svg, vb), mr = mkMask(svg, vb);
  $('.l-deep', svg).setAttribute('mask', `url(#${mh.id})`);
  $('.l-rim', svg).setAttribute('mask', `url(#${ml.id})`);
  $('.l-ink', svg).setAttribute('mask', `url(#${mr.id})`);
  L.gh = mh.g; L.gl = ml.g; L.gr = mr.g;
  return L;
});
const visible = (L) => !!(L.svg.getClientRects().length && L.svg.getScreenCTM());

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
  // letter boxes (user units) for targeted bites
  L.adv = []; let x0 = 0;
  for (let i = 1; i <= L.text.length; i++) { const x1 = g.measureText(L.text.slice(0, i)).width; L.adv.push([x0, x1]); x0 = x1; }
}
function isInk(L, ux, uy) {
  const x = Math.floor((ux - L.vb.x) * L.s), y = Math.floor((uy - L.vb.y) * L.s);
  if (x < 0 || y < 0 || x >= L.cw || y >= L.ch) return false;
  return L.data[(y * L.cw + x) * 4 + 3] > 127;
}
function remaining(L) { let n = 0; for (let i = 3; i < L.data.length; i += 4) if (L.data[i] > 127) n++; return n / L.total; }

/* bite geometry: ONE jaw arc (R) + 3-5 tooth scallops only on the side that faces the ink (dir); neighbouring teeth
   overlap a little and leave sharp cusps. Jaw and teeth are star polygons with a jittered radius per vertex, so the
   cut edge is a jagged fracture, not a smooth punch. Each vertex also carries its own rim width (smooth noise, a third
   of it zero): the porous rim is thin and broken. */
const TAU = Math.PI * 2;
function smoothNoise(n, knots) {
  const k = Array.from({ length: knots }, () => rnd(-1, 1)), out = [];
  for (let i = 0; i < n; i++) {
    const t = i / n * knots, i0 = Math.floor(t), f = t - i0, w = (1 - Math.cos(f * Math.PI)) / 2;
    out.push(k[i0 % knots] * (1 - w) + k[(i0 + 1) % knots] * w);
  }
  return out;
}
function star(cx, cy, r, n, amp, rimBase, rimAmp, upx) {
  const jit = [], rim = [], nz = smoothNoise(n, Math.max(5, Math.round(n / 7)));
  for (let i = 0; i < n; i++) {
    let j = 1 + rnd(-amp, amp) * (i % 2 ? 1 : 0.55);              // alternate: a zig-zag, not beads
    if (Math.random() < 0.07) j += rnd(amp, amp * 2.6);            // the odd chipped-out flake
    jit.push(j);
    rim.push(Math.max(0, rimBase + rimAmp * nz[i]) * upx);
  }
  return { cx, cy, r, n, jit, rim };
}
function rAt(sh, ang) {
  const t = (((ang % TAU) + TAU) % TAU) / TAU * sh.n, i = Math.floor(t), f = t - i;
  return sh.r * (sh.jit[i % sh.n] * (1 - f) + sh.jit[(i + 1) % sh.n] * f);
}
function makeBite(cx, cy, R, dir, upx) {
  const d1 = 1.15 * upx;                                           // the 1px deep line
  const shapes = [star(cx, cy, R, 84, 0.022, 0.9, 1.7, upx)];     // jaw arc
  const n = 3 + (Math.random() < 0.55 ? 1 : 0) + (Math.random() < 0.2 ? 1 : 0);
  const span = rnd(1.2, 1.55) * (n === 3 ? 0.88 : n === 4 ? 1 : 1.12), step = span / (n - 1);
  for (let k = 0; k < n; k++) {
    const off = k - (n - 1) / 2, a = dir + off * step + rnd(-0.04, 0.04);
    const gap = 2 * R * 0.84 * Math.sin(step / 2);
    const rt = gap * rnd(0.56, 0.62) * (1 - 0.06 * Math.abs(off));
    const d = R * (1 + rnd(0.14, 0.2)) - rt;                       // tooth tip 14-20% beyond the jaw arc
    shapes.push(star(cx + Math.cos(a) * d, cy + Math.sin(a) * d, rt, 40, 0.03, 1.5, 1.6, upx));
  }
  return { cx, cy, R, d1, shapes, gs: [] };
}
function polyPts(sh, extra) {
  let s = '';
  for (let i = 0; i < sh.n; i++) {
    const a = i / sh.n * TAU, r = sh.r * sh.jit[i] + extra(i);
    s += (sh.cx + Math.cos(a) * r).toFixed(1) + ',' + (sh.cy + Math.sin(a) * r).toFixed(1) + ' ';
  }
  return s;
}
function cutInk(L, b, refresh = true) {
  const g = L.g;
  g.save(); g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000';
  for (const sh of b.shapes) {
    g.beginPath();
    for (let i = 0; i < sh.n; i++) { const a = i / sh.n * TAU, r = sh.r * sh.jit[i]; const x = sh.cx + Math.cos(a) * r, y = sh.cy + Math.sin(a) * r; i ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.closePath(); g.fill();
  }
  g.restore();
  if (refresh) L.data = g.getImageData(0, 0, L.cw, L.ch).data;
}
const inBite = (b, ux, uy) => b.shapes.some(sh => { const dx = ux - sh.cx, dy = uy - sh.cy; return dx * dx + dy * dy <= rAt(sh, Math.atan2(dy, dx)) ** 2; });
function measure(L, b) { // ink pixels the bite removes + sample points (user units)
  let removed = 0; const samples = [];
  const ext = b.R * 1.45;
  const minx = Math.max(0, Math.floor((b.cx - ext - L.vb.x) * L.s)), maxx = Math.min(L.cw - 1, Math.ceil((b.cx + ext - L.vb.x) * L.s));
  const miny = Math.max(0, Math.floor((b.cy - ext - L.vb.y) * L.s)), maxy = Math.min(L.ch - 1, Math.ceil((b.cy + ext - L.vb.y) * L.s));
  for (let y = miny; y <= maxy; y++) for (let x = minx; x <= maxx; x++) {
    if (L.data[(y * L.cw + x) * 4 + 3] <= 127) continue;
    const ux = (x + 0.5) / L.s + L.vb.x, uy = (y + 0.5) / L.s + L.vb.y;
    if (!inBite(b, ux, uy)) continue;
    removed++;
    if (samples.length < 90) samples.push({ x: ux, y: uy }); else if (Math.random() < 90 / removed) samples[Math.floor(Math.random() * 90)] = { x: ux, y: uy };
  }
  return { removed, samples };
}
// direction from an edge point toward the ink (centroid of nearby ink)
function inkDir(L, ex, ey, rad) {
  let sx = 0, sy = 0, n = 0;
  for (let k = 0; k < 40; k++) {
    const a = k * Math.PI / 20;
    for (const f of [0.35, 0.7, 1]) {
      const x = ex + Math.cos(a) * rad * f, y = ey + Math.sin(a) * rad * f;
      if (isInk(L, x, y)) { sx += x - ex; sy += y - ey; n++; }
    }
  }
  return n ? Math.atan2(sy, sx) : null;
}
// a bite always takes a chunk out of an EDGE of a letter: find the nearest edge to the point, bite from outside it
function snap(L, ux, uy, R) {
  const inside = isInk(L, ux, uy);
  let best = null;
  for (let k = 0; k < 24; k++) {
    const a = k * Math.PI / 12, dx = Math.cos(a), dy = Math.sin(a);
    for (let d = 8; d <= R * 1.7; d += 8) {
      if (isInk(L, ux + dx * d, uy + dy * d) !== inside) { if (!best || d < best.d) best = { d, dx, dy }; break; }
    }
  }
  if (!best) return null;
  const ex = ux + best.dx * best.d, ey = uy + best.dy * best.d;
  let dir = inkDir(L, ex, ey, R * 0.32);
  if (dir == null) dir = inside ? Math.atan2(-best.dy, -best.dx) : Math.atan2(best.dy, best.dx);
  return { x: ex - Math.cos(dir) * R * 0.42, y: ey - Math.sin(dir) * R * 0.42, dir };
}
function polyEl(pts) {
  const e = document.createElementNS(SVGNS, 'polygon');
  e.setAttribute('points', pts); e.setAttribute('fill', '#000');
  return e;
}
function setScale(b, k) {
  const t = `translate(${b.cx.toFixed(1)} ${b.cy.toFixed(1)}) scale(${k.toFixed(3)}) translate(${(-b.cx).toFixed(1)} ${(-b.cy).toFixed(1)})`;
  for (const g of b.gs) g.setAttribute('transform', t);
}
function addBiteSvg(L, b, animate) {
  const gh = document.createElementNS(SVGNS, 'g'), gl = document.createElementNS(SVGNS, 'g'), gr = document.createElementNS(SVGNS, 'g');
  for (const sh of b.shapes) {
    gh.append(polyEl(polyPts(sh, () => 0)));
    gl.append(polyEl(polyPts(sh, () => b.d1)));
    gr.append(polyEl(polyPts(sh, (i) => b.d1 + sh.rim[i])));
  }
  b.gs = [gh, gl, gr];
  L.gh.append(gh); L.gl.append(gl); L.gr.append(gr);
  if (!animate) return;
  setScale(b, 0.55);
  const t0 = performance.now(), D = 110;
  const tick = (now) => {
    const k = clamp((now - t0) / D, 0, 1), e = 1 - Math.pow(1 - k, 3);
    setScale(b, 0.55 + 0.45 * e);
    if (k < 1) requestAnimationFrame(tick); else for (const g of b.gs) g.removeAttribute('transform');
  };
  requestAnimationFrame(tick);
}
function heal(L, after) {
  const bites = L.bites;
  L.bites = [];
  const done = () => { L.gh.replaceChildren(); L.gl.replaceChildren(); L.gr.replaceChildren(); buildInk(L); after && after(); };
  if (reduced || !bites.length) { done(); return; }
  const t0 = performance.now(), D = 420;
  const tick = (now) => {
    const k = clamp((now - t0) / D, 0, 1), e = Math.pow(1 - k, 2);
    for (const b of bites) setScale(b, Math.max(0.001, e));
    if (k < 1) requestAnimationFrame(tick); else done();
  };
  requestAnimationFrame(tick);
}

/* ----- feedback, tally ----- */
const biteBtns = $$('.bite-btn');
const tally = $('#tally');
let userBites = 0;
const plural = (n) => { const a = n % 10, b = n % 100; return a === 1 && b !== 11 ? 'укус' : a >= 2 && a <= 4 && (b < 12 || b > 14) ? 'укуса' : 'укусов'; };
function countBite() {
  userBites++;
  if (!tally) return;
  tally.hidden = false;
  if (userBites < CONFIG.tallyGoal) { tally.textContent = `${userBites} ${plural(userBites)}`; return; }
  if (!tally.classList.contains('done')) {
    tally.textContent = 'Кончилось? Ещё пачку';
    tally.classList.add('done');
    buyBox.classList.add('ping'); setTimeout(() => buyBox.classList.remove('ping'), 800);
  }
}
function feedback(L, k, user) {
  if (!reduced) {
    L.wrap.classList.remove('shake'); void L.wrap.offsetWidth; L.wrap.classList.add('shake');
    setTimeout(() => L.wrap.classList.remove('shake'), 200);
  }
  for (const btn of biteBtns) if (btn.closest(L.scope === 'buy' ? '.buy' : '.hero')) { btn.classList.add('chomp'); setTimeout(() => btn.classList.remove('chomp'), 150); }
  Snd.crunch(k);
  if (user && navigator.vibrate && (!navigator.userActivation || navigator.userActivation.isActive)) { try { navigator.vibrate(10); } catch (e) { /* not allowed */ } }
}
function doBite(L, cx, cy, R, dir, opts = {}) {
  if (!L.data) return false;
  const m = L.svg.getScreenCTM();
  const upx = m ? 1 / Math.hypot(m.a, m.b) : 3;                    // user units per CSS px
  const b = makeBite(cx, cy, R, dir, upx);
  const { removed, samples } = measure(L, b);
  if (removed < 6) { Snd.click(); return false; }
  L.bites.push(b);
  addBiteSvg(L, b, !reduced);
  cutInk(L, b);
  const full = Math.PI * R * R * L.s * L.s;                       // ink pixels of a "full" bite
  feedback(L, removed / full * 1.4, opts.user);
  if (opts.user) countBite();
  if (m) {                                                         // crumbs: from the removed ink, in stage pixels
    const sr = L.stage.section.getBoundingClientRect();
    const toStage = (x, y) => ({ x: m.a * x + m.c * y + m.e - sr.left, y: m.b * x + m.d * y + m.f - sr.top });
    const pts = samples.map(p => toStage(p.x, p.y));
    const n = clamp(Math.round(115 * removed / full), opts.min || 16, 84);
    L.stage.burst(pts, toStage(cx, cy), Math.hypot(m.a, m.b), n, flavor);
  }
  if (opts.user && userBites === 1) status.textContent = 'Хрусть! Заголовок надкушен.';
  if (remaining(L) < 0.5) setTimeout(() => heal(L), 900);         // eaten too much: the letters grow back
  return true;
}
function biteAtClient(L, clientX, clientY) {
  const m = L.svg.getScreenCTM();
  if (!m || !L.data) return;
  const p = new DOMPoint(clientX, clientY).matrixTransform(m.inverse());
  const R = rnd(175, 225);
  const s = snap(L, p.x, p.y, R);
  if (!s) { Snd.click(); return; }
  doBite(L, s.x, s.y, R, s.dir, { user: true });
}
// is a point of a line hidden under the pouch / a badge / the pills, or off-screen?
function hiddenAt(L) {
  const m = L.svg.getScreenCTM();
  const blockers = [$('#pouchImg'), ...biteBtns, $('#topAct'), $('.logo'), ...$$('.chip-stk')].filter(Boolean).map(el => el.getBoundingClientRect());
  return (ux, uy) => {
    if (!m) return true;
    const sx = m.a * ux + m.c * uy + m.e, sy = m.b * ux + m.d * uy + m.f;
    if (sx < 20 || sx > innerWidth - 20 || sy < 0 || sy > innerHeight) return true;
    return blockers.some(r => sx > r.left + r.width * 0.1 && sx < r.right - r.width * 0.1 && sy > r.top + r.height * 0.06 && sy < r.bottom - r.height * 0.06);
  };
}
// bite the top (or bottom) edge of one letter: used by the intro so the first bite lands in the reading area
function letterBite(L, idx, side = 'top', opts = {}) {
  if (!L || !L.data || !L.adv[idx]) return false;
  const [x0, x1] = L.adv[idx], R = opts.R || 250;
  const hid = hiddenAt(L);
  for (let t = 0; t < 8; t++) {
    const ux = x0 + (x1 - x0) * rnd(0.32, 0.68);
    const uy = side === 'top' ? -720 - R * 0.55 : R * 0.45;
    const s = snap(L, ux, uy, R);
    if (!s || hid(s.x + Math.cos(s.dir) * R * 0.5, s.y + Math.sin(s.dir) * R * 0.5)) continue;
    if (doBite(L, s.x, s.y, R, s.dir, opts)) return true;
  }
  return false;
}
function autoBite(scope = 'hero', opts = {}) { // keyboard / button / nudge: bite the outer silhouette (top or bottom) of a visible letter
  const ready = Lines.filter(L => L.scope === scope && L.data && visible(L));
  if (!ready.length) return false;
  ready.sort((a, b) => remaining(b) * rnd(0.7, 1.3) - remaining(a) * rnd(0.7, 1.3));
  for (const L of ready) {
    const hid = hiddenAt(L);
    for (let tries = 0; tries < 160; tries++) {
      const x = Math.floor(rnd(0.02, 0.98) * L.cw), fromTop = Math.random() < 0.7;
      let y = fromTop ? 0 : L.ch - 1, hit = -1;
      for (; fromTop ? y < L.ch : y >= 0; y += fromTop ? 1 : -1) if (L.data[(y * L.cw + x) * 4 + 3] > 127) { hit = y; break; }
      if (hit < 0) continue;
      const ux = (x + 0.5) / L.s + L.vb.x, uy = (hit + 0.5) / L.s + L.vb.y;
      const R = rnd(180, 225);
      let dir = inkDir(L, ux, uy, R * 0.32);
      if (dir == null) continue;
      const cx = ux - Math.cos(dir) * R * 0.42, cy = uy - Math.sin(dir) * R * 0.42;
      if (hid(ux + Math.cos(dir) * R * 0.3, uy + Math.sin(dir) * R * 0.3)) continue;
      if (doBite(L, cx, cy, R, dir, opts)) return true;
    }
  }
  return false;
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
$('#biteBtn').addEventListener('click', () => autoBite('hero', { user: true }));
$('#biteBtnC').addEventListener('click', () => autoBite('buy', { user: true }));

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
  // 1) the poster colour wipes out of the pressed sticker over the whole screen
  const br = (btn || hero).getBoundingClientRect();
  const x = br.left + br.width / 2, y = br.top + br.height / 2;
  const R = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + 20;
  wipe.style.setProperty('--wc', F.c);
  const commit = () => { root.dataset.flavor = id; $('meta[name="theme-color"]')?.setAttribute('content', F.c); };
  if (reduced || !wipe.animate) commit();
  else {
    wipe.getAnimations().forEach(a => a.cancel());
    const an = wipe.animate([{ clipPath: `circle(0px at ${x}px ${y}px)` }, { clipPath: `circle(${R}px at ${x}px ${y}px)` }],
      { duration: 480, easing: 'cubic-bezier(.2,.9,.25,1)', fill: 'forwards' });
    an.onfinish = () => { commit(); requestAnimationFrame(() => an.cancel()); };
  }
  // 2) copy
  $('#fLine').textContent = F.line;
  $('#fFrom').textContent = F.from;
  $('#sWord').textContent = F.word; setSostavSize(F);
  const chip = (A.chips[id] || [])[0];
  const cb = $('#chipBig');
  if (chip && cb) { cb.src = 'a/chip/' + chip.big; cb.width = chip.bw; cb.height = chip.bh; cb.alt = `Чипс ${F.from} крупным планом`; }
  status.textContent = `Вкус: ${F.name}`;
  // 3) slap the new stickers
  swapPouch(id, F);
  const chips = A.chips[id] || [];
  $$('.hero .chip-stk').forEach((el, i) => { const c = chips[+el.dataset.chip || 0] || chip; if (c) swapSticker(el, 'a/chip/' + c.st, 90 + i * 70); });
  Chip.load(id);
  // 4) a fresh poster: bites heal (the crumbs stay in the pile)
  Lines.forEach(L => L.scope === 'hero' && L.bites.length && heal(L));
}
function slapIn(el, base, delay = 0) {
  if (reduced) return;
  el.animate([
    { transform: `${base} rotate(-10deg) scale(1.24)`, opacity: 0, filter: 'drop-shadow(0 46px 40px rgb(0 0 0 / .18))' },
    { opacity: 1, offset: 0.3 },
    { transform: base, opacity: 1 },
  ], { duration: 460, delay, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' });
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
    slapIn(pouchImg, b0);
  });
}
function swapSticker(el, src, delay) {
  const base = getComputedStyle(el).transform, b0 = base === 'none' ? '' : base;
  const next = new Image(); next.src = src;
  next.decode().catch(() => {}).then(() => { el.src = src; slapIn(el, b0, delay); });
}
function setSostavSize(F) { $('#sWord')?.style.setProperty('--sw', `min(20vw, calc(var(--hl-w) * .94 / ${F.adv}))`); }
flBtns.forEach(b => b.addEventListener('click', () => setFlavor(b.dataset.flavor, b)));
setSostavSize(CONFIG.flavors[flavor]);

/* ======================= header pills tuck away over giant type; mobile buy bar ======================= */
const topAct = $('#topAct'), barBuy = $('#barBuy');
let tuckIO = null;
// giant type and other stickers: the pills never sit on top of them
const giants = () => [...$$('.sostav .big > span, .flavors, .bite-btn, .lineup, .buy-row, .claims'), ...Lines.filter(L => L.scope === 'buy' || L.wrap.matches('.hl-b, .hl-m3, .hl-m4')).map(L => L.svg)];
function setupTuck() {
  tuckIO?.disconnect();
  if (!topAct) return;
  const bottom = Math.ceil(topAct.getBoundingClientRect().bottom || 64) + 2;
  const under = new Set();
  tuckIO = new IntersectionObserver((es) => {
    for (const e of es) e.isIntersecting ? under.add(e.target) : under.delete(e.target);
    topAct.classList.toggle('tuck', under.size > 0 && !topAct.contains(document.activeElement));
  }, { rootMargin: `0px 0px ${-(innerHeight - bottom)}px 0px` });
  giants().forEach(el => tuckIO.observe(el));
}
if (barBuy) {
  const seen = new Set();
  new IntersectionObserver((es) => {
    for (const e of es) e.isIntersecting ? seen.add(e.target) : seen.delete(e.target);
    barBuy.classList.toggle('tuck', seen.size > 0);
  }).observe($('.buy-row'));
}

/* ======================= boot ======================= */
async function boot() {
  try { await document.fonts.load(`400 100px ${FONT_STACK}`, 'ЧИПСЫОВХРУТНЛЕ'); } catch (e) { /* fallback font is fine */ }
  await document.fonts.ready;
  Lines.forEach(buildInk);
  stages.forEach(s => s.init());
  Chip.load(flavor);
  setupTuck();
  const q = new URLSearchParams(location.search);
  const demo = +(q.get('demo') || 0);                       // QA hook: ?demo=6 performs 6 bites after the intro
  const qf = q.get('flavor');                               // QA hook: ?flavor=plum
  if (qf && CONFIG.flavors[qf]) setFlavor(qf, $(`.fl[data-flavor="${qf}"]`));
  // the poster bites itself: the top of «П» (desktop) / «И» (mobile), inside the reading area, with a full burst
  setTimeout(() => {
    const L = Lines.find(L => L.scope === 'hero' && visible(L));
    if (L) {
      const mobile = L.text.length <= 3;
      letterBite(L, mobile ? 1 : 2, 'top', { R: mobile ? 250 : 235, min: 34 }) || autoBite('hero', { min: 30 });
    }
    for (let i = 0; i < Math.min(demo, 14); i++) setTimeout(() => autoBite(i % 4 === 3 && q.has('buy') ? 'buy' : 'hero', { user: true }), 420 + i * 260);
    // nobody bit within ~6 s: bite once more and wiggle the badge
    setTimeout(() => {
      if (userBites || document.hidden || hero.getBoundingClientRect().bottom < innerHeight * 0.5) return;
      const L2 = Lines.find(L => L.scope === 'hero' && visible(L) && L !== Lines.find(l => l.scope === 'hero' && visible(l)));
      (L2 && letterBite(L2, 0, 'top', { R: 220, min: 22 })) || autoBite('hero', { min: 22 });
      const bb = $('#biteBtn');
      if (!reduced && bb) { bb.classList.add('nudge'); setTimeout(() => bb.classList.remove('nudge'), 1900); }
    }, 6000);
  }, reduced ? 300 : 800);
}
if (document.readyState === 'complete') boot(); else addEventListener('load', boot, { once: true });
})();
