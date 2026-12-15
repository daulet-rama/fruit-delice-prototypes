/* Fruit Delice — «Лето хрустит» (direction A): one pinned picture book.
   Title page -> four spreads -> last page. One pack turns through the whole book on a canvas
   (front half of the turntable only: it goes edge-on, swaps flavour and comes back as the next one),
   each new colour floods out of the pack, the last flood returns to cream and the pack lands in the lineup. */
(() => {
  'use strict';

  /* ===== CONFIG: buy buttons (brand.json -> buy_links_PLACEHOLDER) + flavours + book timing ===== */
  const CONFIG = {
    buy: [
      { id: 'wb', label: 'Wildberries', url: '#buy', style: 'primary' },
      { id: 'ozon', label: 'Ozon', url: '#buy', style: 'primary' },
      { id: 'b2b', label: 'Оптом и для магазинов', url: '#buy', style: 'ghost' }
    ],
    cream: '#FFF6E0',
    flavors: [
      { id: 'melon', from: 'из дыни', main: '#F2A622', glow: 0.55 },
      { id: 'watermelon', from: 'из арбуза', main: '#E3342C', glow: 0.2 },
      { id: 'apricot', from: 'из абрикоса', main: '#F07423', glow: 0.45 },
      { id: 'plum', from: 'из сливы', main: '#7B3279', glow: 0.34 }
    ],
    light: { leafPaper: 0.34, leafWall: 0.52, glowPaper: 0.4 },
    // book timeline in "page units": title page turns into spread 1 at E0, every spread lasts D (edge-on to edge-on),
    // the last page takes FIN. Scroll length per unit in viewport heights:
    E0: 0.45, D: 1.5, FIN: 1.3,
    unit: { desktop: 0.74, mobile: 0.62 },
    heroDeg: 20,     // melon_hero34 render ~ turntable frame 5
    landDeg: 15      // plum pack in the lineup is toed in ~15 deg
  };

  const ASSETS = window.FD_ASSETS || { seq: {}, chips: {}, piles: [], photo: {}, lineup: null, front: [] };
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const easeOut3 = t => 1 - Math.pow(1 - t, 3);
  const easeIn3 = t => t * t * t;
  const easeOutExpo = t => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
  const easeInOut = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  const root = document.documentElement;
  const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const MOBILE = matchMedia('(max-width: 760px)').matches;
  const FINE = matchMedia('(pointer: fine)').matches;
  const N = CONFIG.flavors.length;

  /* ===== buy buttons ===== */
  const arrow = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8"/></svg>';
  $$('[data-buy-list]').forEach(box => {
    box.innerHTML = CONFIG.buy.map(b =>
      `<a class="btn btn--shop btn--${b.style}" href="${b.url}" data-shop="${b.id}">${b.label}${arrow}</a>`).join('');
  });

  /* ===== claims icon (authored leaf) ===== */
  const leafIco = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19c.5-8.5 5.5-13.5 14-14-.5 8.5-5.5 13.5-14 14Z"/><path d="M5 19 13 11"/></svg>';
  $$('.hero__claims li').forEach(li => li.insertAdjacentHTML('afterbegin', leafIco));

  /* ===== rendered contact shadow under the title-page pack (shadow-catcher pass of the same camera), if built ===== */
  if (ASSETS.heroShadow) {
    const stageEl = document.querySelector('.hero__stage'), pouchEl = document.querySelector('.hero__pouch');
    if (stageEl && pouchEl) {
      pouchEl.insertAdjacentHTML('beforebegin', '<img class="hero__shadowpass" src="a/pouch/melon_hero34_shadow.webp" alt="" aria-hidden="true" decoding="async">');
      stageEl.classList.add('has-shadow');
    }
  }

  if (ASSETS.lineupShadow) {
    const ls = document.querySelector('.close__lineup');
    if (ls) {
      ls.insertAdjacentHTML('beforebegin', '<img class="close__shadowpass" src="a/pouch/lineup_shadow.webp" alt="" aria-hidden="true" loading="lazy" decoding="async">');
      ls.parentElement.classList.add('has-shadow');
    }
  }

  /* ===== chips ===== */
  const has = (f, v) => (ASSETS.chips[f] || []).includes(v);
  const chipSrc = (f, v) => `a/chips/${f}_${v}.webp`;
  // title page: three chips lying on the paper with tight contact shadows + one in the air
  // [flavour, view, left %, top %, width % of the pack box, rotation, kind]
  const HERO_CHIPS = [
    ['plum', '2_45', -27, 85.5, 25, -8, 'lie'],
    ['watermelon', '2_45', 3, 90, 22, -4, 'lie'],
    ['apricot', '2_45', 75, 87.5, 23, 9, 'lie'],
    ['melon', '1_top', 97, 12, 21, 22, 'air']
  ];
  const heroChips = $('.hero__chips');
  if (heroChips) {
    heroChips.innerHTML = HERO_CHIPS.filter(c => has(c[0], c[1])).map(([f, v, x, y, w, r, kind]) =>
      `<img class="chip chip--${kind}" src="${chipSrc(f, v)}" alt="" decoding="async"
        style="left:${x}%;top:${y}%;width:${w}%;rotate:${r}deg" data-kind="${kind}">`).join('');
  }

  // spreads: four distinct chips per flavour. Paths are written for a text-left spread and mirrored for text-right ones;
  // they stay out of the text column. [view, x, dx, y0, dy (vw/vh), width vw desktop, width vw phone, rot, spin, front, static x, static y]
  const VIEWS = {
    melon: ['1_top', '2_45', '3_edge', '4_top'],
    watermelon: ['1_top', '2_45', '3_top', '4_45'],
    apricot: ['1_top', '2_45', '3_edge', '4_top'],
    plum: ['2_top', '1_top', '2_45', '4_edge']
  };
  // phones: the copy spans the whole width, so chips slip out from behind the photo page, below the copy
  const PATHS = MOBILE ? [
    [60, -8, 34, 78, 0, 17, 14, 150, false, 70, 62],
    [78, 6, 30, 86, 0, 21, -30, -190, false, 74, 36],
    [88, 3, 40, 70, 0, 15, 40, 90, false, 4, 52]
  ] : [
    [44, 3, -26, 150, 6.6, 0, 16, 150, true, 40, 50],
    [72, -7, -42, 176, 8.6, 0, -28, -210, true, 78, 79],
    [89, 2, -14, 132, 6.8, 0, 40, 80, false, 91, 32],
    [-9, 40, 50, 70, 7.4, 0, -12, 130, false, 31, 76]
  ];
  $$('.scene').forEach(sc => {
    const f = sc.dataset.flavor;
    const mirror = sc.classList.contains('scene--l');
    const back = $('.scene__chips', sc);
    if (!back) return;
    const front = document.createElement('div');
    front.className = 'scene__chips scene__chips--front';
    front.setAttribute('aria-hidden', 'true');
    back.after(front);
    PATHS.forEach((p, k) => {
      const v = VIEWS[f][k % 4];
      if (!has(f, v)) return;
      const [x, dx, y0, dy, wd, wm, rot, spin, isFront, sx, sy] = p;
      const w = MOBILE ? wm : wd;
      const X = mirror ? 100 - x - w : x, DX = mirror ? -dx : dx, SX = mirror ? 100 - sx - w : sx;
      const vy = MOBILE ? 'svh' : 'vh';
      const im = document.createElement('img');
      im.className = 'fall'; im.alt = ''; im.decoding = 'async'; im.loading = 'lazy';
      im.src = chipSrc(f, v);
      im.style.cssText = `--x:${X}vw;--dx:${DX}vw;--y0:${y0}${vy};--dy:${dy}${vy};--w:${w}vw;` +
        `--rot:${mirror ? -rot : rot}deg;--spin:${mirror ? -spin : spin}deg;--flip:${(k % 2) ^ mirror ? -1 : 1};` +
        `--sx:${SX}vw;--sy:${sy}${vy}`;
      (isFront ? front : back).appendChild(im);
    });
  });

  /* ===== sunlight sway with scroll (bounded) ===== */
  const drifts = $$('.sun__drift');
  const sunEl = $('.sun'), lightEl = $('.sunlight');
  let lastSway = '';
  const swaySun = y => {
    if (REDUCED) return;
    const sx = (Math.cos(y / 1300) * 34 - 34).toFixed(1) + 'px', sy = (Math.sin(y / 900) * 42).toFixed(1) + 'px';
    const key = sx + sy; if (key === lastSway) return; lastSway = key;
    drifts.forEach(d => { d.style.setProperty('--sx', sx); d.style.setProperty('--sy', sy); });
  };
  const setLight = (leafO, glowO) => {
    sunEl && sunEl.style.setProperty('--leaf-o', leafO.toFixed(3));
    lightEl && lightEl.style.setProperty('--glow-o', glowO.toFixed(3));
  };

  /* ===== shared refs ===== */
  const stage = $('.book__stage');
  const hero = $('.hero');
  const heroImg = $('.hero__pouch');
  const scenes = $$('.scene');
  const btns = $$('.switch__btn');
  const switchEl = $('.switch');
  const close = $('.close');
  const pill = $('.top__buy');
  const setPressed = i => btns.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));

  const gsapOK = !!(window.gsap && window.ScrollTrigger);
  const PINNED = !REDUCED && gsapOK && root.classList.contains('pin') && !!$('.turn__canvas');

  /* =====================================================================
     STATIC BOOK (reduced motion, no GSAP): stacked pages, buttons jump to anchors
     ===================================================================== */
  if (!PINNED) {
    root.classList.remove('pin');
    // chips rest at hand-placed spots, clear of the copy
    $$('.fall').forEach(im => { im.style.translate = 'var(--sx) var(--sy)'; im.style.rotate = 'var(--rot)'; });
    window.addEventListener('scroll', () => swaySun(scrollY), { passive: true });
    $$('[data-jump]').forEach(b => b.addEventListener('click', e => {
      const k = +b.dataset.jump; const el = scenes[k]; if (!el) return;
      e.preventDefault();
      el.scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth', block: 'start' });
      setPressed(k);
    }));
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(es => es.forEach(en => {
        if (!en.isIntersecting) return;
        const k = scenes.indexOf(en.target);
        if (k >= 0) { setPressed(k); setLight(CONFIG.light.leafWall, CONFIG.flavors[k].glow); }
        else setLight(CONFIG.light.leafPaper, CONFIG.light.glowPaper);
      }), { rootMargin: '-45% 0px -45% 0px' });
      [hero, ...scenes, close].forEach(s => s && io.observe(s));
      // the fixed pill steps aside while the last page is open or while copy scrolls under it
      let buyOpen = false; const under = new Set();
      const pillState = () => pill && pill.classList.toggle('is-hidden', buyOpen || under.size > 0);
      const buyIO = new IntersectionObserver(es => es.forEach(en => { buyOpen = en.isIntersecting; pillState(); }), { threshold: 0.12 });
      close && buyIO.observe(close);
      const topIO = new IntersectionObserver(es => {
        es.forEach(en => en.isIntersecting ? under.add(en.target) : under.delete(en.target));
        pillState();
      }, { rootMargin: '0px 0px -88% 0px' });
      $$('.hero__claims li, .scene__name, .scene__line').forEach(el => topIO.observe(el));
      // the bottom-sticky switch belongs to the spreads only: tuck it away while the title page or the last page fills the screen
      const tuck = new IntersectionObserver(es => es.forEach(en => {
        tucked[en.target === hero ? 0 : 1] = en.intersectionRatio > 0.35;
        switchEl && switchEl.classList.toggle('is-tucked', tucked[0] || tucked[1]);
      }), { threshold: [0, 0.35, 0.6, 1] });
      const tucked = [true, false];
      hero && tuck.observe(hero); close && tuck.observe(close);
    }
    setLight(CONFIG.light.leafPaper, CONFIG.light.glowPaper);
    return;
  }

  /* =====================================================================
     PINNED BOOK
     ===================================================================== */
  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ ignoreMobileResize: true });
  root.classList.add('pin-ready');
  let queued = false, shown = -1;

  let lenis = null;
  if (window.Lenis && FINE) {
    lenis = new Lenis({ lerp: 0.11, smoothWheel: true });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(t => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }

  const { E0, D, FIN } = CONFIG;
  const E = [0, 1, 2, 3, 4].map(i => E0 + i * D);     // edge-on moments: hero->melon, melon->watermelon, ..., plum->last page
  const U = E[4] + FIN;
  const sceneFront = i => E[i] + D / 2;               // the pack faces front, the copy is in

  // the light pass lives under the content in the book: it lights the walls, never washes out the pack or the photos
  if (lightEl) stage.insertBefore(lightEl, $('.book__grain'));

  const turn = $('.turn');
  const canvas = $('.turn__canvas');
  const ctx = canvas.getContext('2d');
  const floodCv = $('.flood');
  const fctx = floodCv.getContext('2d');

  /* --- which turntable frames we use (0-based, 0 = front, 18 = 90 deg, 54 = 270 deg) --- */
  const inFront = k => k <= 18 || k >= 54;
  const WANT = [];
  for (let k = 0; k < 72; k++) {
    if (!inFront(k)) continue;
    const deg = k <= 18 ? k * 5 : (k - 72) * 5;
    const ok = MOBILE ? (Math.abs(deg) <= 10 || k % 2 === 0) : (Math.abs(deg) <= 35 || k % 2 === 0);
    if (ok) WANT.push(k);
  }
  const haveSeq = CONFIG.flavors.map(f => new Set((ASSETS.seq[f.id] || []).map(n => n - 1)));
  const frames = CONFIG.flavors.map(() => new Array(72).fill(null));
  const fallback = $$('.scene__pouch');               // front stills, also the canvas fallback
  let current = 0, dirty = true;

  const jobs = [];
  CONFIG.flavors.forEach((f, fi) => {
    const pass0 = new Set([0, 18, 54, 4, 68]);
    WANT.forEach((k, n) => {
      if (!haveSeq[fi].has(k)) return;
      const pass = pass0.has(k) ? 0 : n % 3 === 0 ? 1 : 2;
      jobs.push({ f: fi, k, pass });
    });
  });
  let gate = 0, active = 0, started = false;
  const allowed = j => gate >= 1 || (j.f === 0 && j.pass <= 1);
  const pump = () => {
    while (active < 6 && jobs.length) {
      let bi = -1, bs = Infinity;
      for (let j = 0; j < jobs.length; j++) {
        if (!allowed(jobs[j])) continue;
        const d = Math.abs(jobs[j].f - current);
        const s = jobs[j].pass + d * 2.5 + (jobs[j].f < current ? 1 : 0);
        if (s < bs) { bs = s; bi = j; }
      }
      if (bi < 0) return;
      const { f, k } = jobs.splice(bi, 1)[0];
      active++;
      const im = new Image(); im.decoding = 'async';
      im.src = `a/seq/${CONFIG.flavors[f].id}/${String(k + 1).padStart(2, '0')}.webp`;
      const done = ok => { active--; if (ok) { frames[f][k] = im; dirty = true; requestRender(); } pump(); };
      (im.decode ? im.decode() : new Promise((res, rej) => { im.onload = res; im.onerror = rej; }))
        .then(() => done(true), () => done(false));
    }
  };
  const startLoading = () => { if (!started) { started = true; pump(); } };
  if (document.readyState === 'complete') setTimeout(startLoading, 60);
  else window.addEventListener('load', () => setTimeout(startLoading, 60), { once: true });

  /* --- pick the nearest loaded frame on the visible half --- */
  const pick = (f, k) => {
    const arr = frames[f];
    for (let d = 0; d <= 36; d++) {
      const a = (k + d) % 72, b = (k - d + 72) % 72;
      if (inFront(a) && arr[a]) return arr[a];
      if (inFront(b) && arr[b]) return arr[b];
    }
    const fb = fallback[f];
    return fb && fb.complete && fb.naturalWidth ? fb : null;
  };

  /* --- layout: slots where the pack stands on each page (measured, so CSS owns the composition) --- */
  const slot = { hero: null, scene: [], land: null };
  let lineupBox = null;
  let baseH = 1, cw = 0, ch = 0, fw = 0, fh = 0, fdpr = 1;
  const rel = el => {
    const s = stage.getBoundingClientRect(), r = el.getBoundingClientRect();
    return { x: r.left - s.left, y: r.top - s.top, w: r.width, h: r.height };
  };
  const measure = () => {
    const far = [...scenes, close].filter(el => el.classList.contains('is-far'));
    far.forEach(el => el.classList.remove('is-far'));
    slot.hero = rel(heroImg);
    slot.scene = fallback.map(rel);
    const cs = $('.close__stage');
    const st0 = rel(cs);
    lineupBox = st0;
    const lh = st0.w * 828 / 1800;
    const bx = (ASSETS.lineup && ASSETS.lineup[3]) || [0.735, 0.0616, 0.95, 0.942];
    const th = (bx[3] - bx[1]) * lh / 0.88;
    const cx = st0.x + (bx[0] + bx[2]) / 2 * st0.w;
    const bottom = st0.y + bx[3] * lh + 0.053 * th;
    slot.land = { x: cx - th * 0.375, y: bottom - th, w: th * 0.75, h: th };
    far.forEach(el => el.classList.add('is-far'));
    // the turn element keeps one base size (scene 1) and is scaled to every other slot
    const b = slot.scene[0];
    baseH = b.h;
    turn.style.setProperty('--tw', b.w + 'px');
    turn.style.setProperty('--th', b.h + 'px');
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.round(b.w * dpr), h = Math.round(b.h * dpr);
    if (w !== cw || h !== ch) { cw = canvas.width = w; ch = canvas.height = h; }
    fdpr = Math.min(1.5, window.devicePixelRatio || 1);
    const sw = Math.round(stage.clientWidth * fdpr), sh = Math.round(stage.clientHeight * fdpr);
    if (sw !== fw || sh !== fh) { fw = floodCv.width = sw; fh = floodCv.height = sh; }
    dirty = true; lastFlood = ''; lastFrame = '';
  };

  const lerpBox = (a, b, k) => ({ x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), w: lerp(a.w, b.w, k), h: lerp(a.h, b.h, k) });
  const MOVE = 0.28;                                   // half-width of the glide between two spreads
  const boxAt = u => {
    if (u <= E0 + 0.3) return lerpBox(slot.hero, slot.scene[0], easeInOut(clamp(u / (E0 + 0.3))));
    for (let i = 0; i < N - 1; i++) {
      const e = E[i + 1];
      if (u < e - MOVE) return slot.scene[i];
      if (u <= e + MOVE) return lerpBox(slot.scene[i], slot.scene[i + 1], easeInOut((u - e + MOVE) / (2 * MOVE)));
    }
    if (u < E[4] + 0.05) return slot.scene[N - 1];
    return lerpBox(slot.scene[N - 1], slot.land, easeInOut(clamp((u - E[4] - 0.05) / 0.55)));
  };
  // flavour + angle: monotonic turn, the back half is never shown
  const poseAt = u => {
    if (u < E0) { const k = u / E0; return { f: 0, deg: CONFIG.heroDeg + (90 - CONFIG.heroDeg) * k * k }; }
    if (u >= E[4]) return { f: N - 1, deg: -90 + (90 + CONFIG.landDeg) * easeOut3(clamp((u - E[4]) / 0.6)) };
    const i = Math.min(N - 1, Math.floor((u - E0) / D));
    const t = (u - E[i]) / D;
    return { f: i, deg: -90 + 180 * (t + 0.8 / (2 * Math.PI) * Math.sin(2 * Math.PI * t)) };
  };

  /* --- canvas pack --- */
  let lastFrame = '';
  const drawPack = (f, deg) => {
    const a = ((deg % 360) + 360) % 360;
    const k = Math.round(a / 5) % 72;
    const img = pick(f, k);
    const key = `${f}|${k}|${img ? img.src : ''}|${cw}`;
    if (key === lastFrame && !dirty) return;
    lastFrame = key; dirty = false;
    ctx.clearRect(0, 0, cw, ch);
    if (img) ctx.drawImage(img, 0, 0, cw, ch);
  };

  /* --- colour floods: an organic, slightly wobbling juice blob that grows out of the pack --- */
  const COLORS = [CONFIG.cream, ...CONFIG.flavors.map(f => f.main), CONFIG.cream];   // flood j: COLORS[j] -> COLORS[j+1]
  let lastFlood = '';
  const blobPath = (cx, cy, R, seed, t) => {
    const n = 120;
    fctx.beginPath();
    for (let i = 0; i <= n; i++) {
      const a = i / n * Math.PI * 2;
      const w = 1 + 0.05 * Math.sin(3 * a + seed + t * 2.2) + 0.03 * Math.sin(5 * a - seed * 1.7 + t * 3.1)
        + 0.016 * Math.sin(9 * a + seed * 2.3 - t * 4.3);
      const x = cx + Math.cos(a) * R * w, y = cy + Math.sin(a) * R * w;
      if (i) fctx.lineTo(x, y); else fctx.moveTo(x, y);
    }
    fctx.closePath();
  };
  const drawFlood = (j, r, cx, cy, r0) => {
    const key = `${j}|${r.toFixed(4)}|${Math.round(cx)}|${Math.round(cy)}|${fw}`;
    if (key === lastFlood) return;
    lastFlood = key;
    const base = r >= 1 ? COLORS[j + 1] : COLORS[j];
    fctx.globalAlpha = 1;
    fctx.fillStyle = base;
    fctx.fillRect(0, 0, fw, fh);
    if (r <= 0 || r >= 1) return;
    const X = cx * fdpr, Y = cy * fdpr;
    const Rmax = Math.hypot(Math.max(X, fw - X), Math.max(Y, fh - Y)) * 1.12;
    const R0 = r0 * fdpr;                                   // starts just behind the pack, so it is visible at once
    const R = R0 + (Rmax - R0) * r, seed = j * 1.9 + 0.7;
    fctx.fillStyle = COLORS[j + 1];
    // soft wet edge: a lighter outer pass, then the body
    fctx.globalAlpha = 0.4; blobPath(X, Y, R * 1.012 + 3 * fdpr, seed, r); fctx.fill();
    fctx.globalAlpha = 1; blobPath(X, Y, R, seed, r); fctx.fill();
    // a few drops ahead of the edge that the flood swallows as it grows
    const drop = 1 - clamp((r - 0.35) / 0.4);
    if (drop > 0) {
      for (let d = 0; d < 4; d++) {
        const a = seed * 3.1 + d * 1.61 + Math.sin(d * 7.3) * 0.5;
        const dist = R * (1.045 + 0.03 * ((d * 37) % 3)) + 5 * fdpr;
        const rr = Math.max(2, R * (0.012 + 0.008 * ((d * 13) % 3))) * drop;
        fctx.globalAlpha = drop;
        fctx.beginPath(); fctx.arc(X + Math.cos(a) * dist, Y + Math.sin(a) * dist, rr, 0, Math.PI * 2); fctx.fill();
      }
    }
    fctx.globalAlpha = 1;
  };
  const floodAt = u => {      // which flood is running and how far it is
    for (let j = 4; j >= 0; j--) {
      const s = E[j] - 0.07;
      if (u >= s) { const k = clamp((u - s) / 0.52); return { j, r: (1 - Math.cos(Math.PI * k)) / 2 }; }
    }
    return { j: 0, r: 0 };
  };

  /* --- tiny style cache so idle frames write nothing --- */
  const cache = new WeakMap();
  const css = (el, prop, val) => {
    let m = cache.get(el); if (!m) { m = {}; cache.set(el, m); }
    if (m[prop] === val) return;
    m[prop] = val;
    if (prop.startsWith('--')) el.style.setProperty(prop, val); else el.style[prop] = val;
  };

  const heroTitle = $('.hero__title'), heroCopy = $('.hero__copy'), heroClaims = $('.hero__claims');
  const heroShadows = $$('.hero__castwrap, .hero__contact, .hero__shadowpass');
  const heroLie = $$('.hero__chips .chip--lie'), heroAir = $$('.hero__chips .chip--air');
  const turnShadow = $('.turn__shadow');
  const sceneEls = scenes.map(sc => ({
    sc, near: null
  }));

  /* --- scroll -> book state --- */
  const unit = () => innerHeight * (MOBILE ? CONFIG.unit.mobile : CONFIG.unit.desktop);
  const st = ScrollTrigger.create({
    trigger: '.book', pin: stage, start: 'top top', end: () => '+=' + Math.round(U * unit()),
    anticipatePin: 1, invalidateOnRefresh: true,
    onUpdate: () => requestRender(),
    onRefresh: () => { measure(); requestRender(); }
  });

  function requestRender() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; render(); });
  }

  function render() {
    if (!slot.hero) measure();
    const u = clamp(st.progress) * U;
    swaySun(lenis ? lenis.scroll : scrollY);

    // budget gate: first screen = coarse melon frames only; anything else once the reader moves
    if (gate < 1 && (u > 0.02 || scrollY > 4)) { gate = 1; if (started) pump(); }

    /* title page leaves */
    const hx = clamp((u - 0.04) / 0.46);
    css(heroTitle, 'translate', `0 ${(-easeIn3(hx) * 26).toFixed(2)}vh`);
    css(heroTitle, 'opacity', (1 - easeIn3(clamp((u - 0.1) / 0.38))).toFixed(3));
    const hc = clamp(u / 0.3);
    [heroCopy, heroClaims].forEach(el => { css(el, 'translate', `0 ${(hc * 6).toFixed(2)}vh`); css(el, 'opacity', (1 - hc).toFixed(3)); });
    const hs = (1 - clamp(u / 0.12)).toFixed(3);
    heroShadows.forEach(el => css(el, 'opacity', el.classList.contains('hero__castwrap') ? (hs * 0.46).toFixed(3) : hs));
    const lk = clamp((u - 0.02) / 0.4);
    heroLie.forEach((el, n) => {
      css(el, 'translate', `${((n - 1) * 3 * easeIn3(lk)).toFixed(2)}vw ${(easeIn3(lk) * 34).toFixed(2)}vh`);
      css(el, 'opacity', (1 - easeIn3(lk)).toFixed(3));
    });
    heroAir.forEach(el => {
      css(el, 'translate', `${(lk * 9).toFixed(2)}vw ${(-easeIn3(lk) * 46).toFixed(2)}vh`);
      css(el, 'opacity', (1 - lk).toFixed(3));
    });
    css(heroImg, 'opacity', (1 - clamp((u - 0.01) / 0.05)).toFixed(3));
    css(hero, '--spot', (1 - hx).toFixed(3));
    css(hero, 'pointerEvents', u > 0.3 ? 'none' : '');
    css(hero, 'opacity', u > 0.8 ? '0' : '1');

    /* the pack */
    const box = boxAt(u);
    const pose = poseAt(u);
    if (pose.f !== current) { current = pose.f; pump(); }
    drawPack(pose.f, pose.deg);
    css(turn, 'transform', `translate3d(${box.x.toFixed(1)}px, ${box.y.toFixed(1)}px, 0) scale(${(box.h / baseH).toFixed(4)})`);
    const rad = pose.deg * Math.PI / 180;
    css(turn, '--sw', (Math.abs(Math.cos(rad)) + 0.41 * Math.abs(Math.sin(rad))).toFixed(3));
    const tf = u - E[4];
    const turnO = u < E0 ? clamp((u - 0.01) / 0.05) : 1 - clamp((tf - 0.8) / 0.1);
    css(turn, 'opacity', turnO.toFixed(3));
    css(turnShadow, 'opacity', (1 - clamp((tf - 0.1) / 0.3)).toFixed(3));

    /* flood */
    const fl = floodAt(u);
    const cBox = boxAt(E[fl.j]);
    drawFlood(fl.j, fl.r, cBox.x + cBox.w / 2, cBox.y + cBox.h * 0.5, cBox.w * 0.34);
    const wall = fl.j === 0 ? fl.r : fl.j === 4 ? 1 - fl.r : 1;
    const gFrom = fl.j === 0 ? CONFIG.light.glowPaper : CONFIG.flavors[fl.j - 1].glow;
    const gTo = fl.j === 4 ? CONFIG.light.glowPaper : CONFIG.flavors[fl.j].glow;
    setLight(lerp(CONFIG.light.leafPaper, CONFIG.light.leafWall, wall), lerp(gFrom, gTo, fl.r));

    /* spreads */
    sceneEls.forEach((s, i) => {
      const t = (u - E[i]) / D;
      const near = t > -0.9 && t < 1.5;
      if (near !== s.near) { s.near = near; s.sc.classList.toggle('is-far', !near); }
      css(s.sc, 'opacity', t > -0.06 && t < 1.22 ? '1' : '0');
      if (!near) return;
      const pIn = clamp((t - 0.1) / 0.3), pOut = clamp((t - 0.8) / 0.17);
      css(s.sc, '--pe', (pOut > 0 ? easeIn3(pOut) : 1 - easeOutExpo(pIn)).toFixed(4));
      css(s.sc, '--pp', (pOut > 0 ? easeIn3(pOut) : 1 - easeOutExpo(clamp((t - 0.14) / 0.3))).toFixed(4));
      const nIn = clamp((t - 0.18) / 0.22), nOut = clamp((t - 0.8) / 0.13);
      const tn = nOut > 0 ? -easeIn3(nOut) : 1 - easeOutExpo(nIn);
      css(s.sc, '--tn', tn.toFixed(4));
      const lIn = clamp((t - 0.25) / 0.22), lOut = clamp((t - 0.77) / 0.13);
      const tl = lOut > 0 ? -easeIn3(lOut) : 1 - easeOutExpo(lIn);
      css(s.sc, '--tl', tl.toFixed(4));
      css(s.sc, '--tno', (1 - clamp((Math.abs(tn) - 0.88) / 0.12)).toFixed(3));
      css(s.sc, '--tlo', (1 - clamp((Math.abs(tl) - 0.88) / 0.12)).toFixed(3));
      css(s.sc, '--fall', clamp((t - 0.04) / 1.16, 0, 1.15).toFixed(4));
    });

    /* last page */
    const cNear = tf > -1.6;
    if (cNear === close.classList.contains('is-far')) close.classList.toggle('is-far', !cNear);
    css(close, '--ct', (1 - easeOutExpo(clamp((tf - 0.6) / 0.3))).toFixed(4));
    css(close, '--cl', easeOut3(clamp((tf - 0.08) / 0.3)).toFixed(4));
    // the row is uncovered behind the travelling pack (wipe edge = pack centre), then completely once it has landed
    if (tf > -0.2 && lineupBox) {
      const px = (box.x + box.w / 2 - lineupBox.x) / lineupBox.w;
      css(close, '--cr', lerp(clamp(px, -0.1, 1.1), 1.3, clamp((tf - 0.62) / 0.12)).toFixed(4));
    }
    const cb = easeOut3(clamp((tf - 0.72) / 0.26));
    css(close, '--cb', cb.toFixed(4));
    close.classList.toggle('is-live', cb > 0.5);
    pill && pill.classList.toggle('is-hidden', tf > 0.3);

    /* switch */
    const sOn = u > E0 + 0.15 && tf < 0.2;
    switchEl.classList.toggle('is-on', sOn);
    const cur = clamp(Math.round((u - sceneFront(0)) / D), 0, N - 1);
    if (cur !== shown) { shown = cur; setPressed(cur); }
  }

  window.addEventListener('scroll', requestRender, { passive: true });
  window.addEventListener('resize', () => { measure(); requestRender(); });

  /* --- jumps --- */
  const yOf = u => st.start + (st.end - st.start) * (u / U);
  const jumpTo = (u, after) => {
    const y = yOf(u);
    const dist = Math.abs(y - scrollY);
    if (lenis) lenis.scrollTo(y, { duration: clamp(0.8 + dist / 2600, 0.8, 2.2), easing: easeInOut, onComplete: after });
    else { window.scrollTo({ top: y, behavior: 'smooth' }); if (after) setTimeout(after, 900); }
  };
  const focusSwitch = () => { const b = btns[shown >= 0 ? shown : 0]; b && b.focus({ preventScroll: true }); };
  $$('[data-jump]').forEach(b => b.addEventListener('click', e => {
    e.preventDefault();
    const k = +b.dataset.jump;
    jumpTo(sceneFront(k), e.detail === 0 && b.classList.contains('hero__cta') ? focusSwitch : null);
  }));
  $('.skip') && $('.skip').addEventListener('click', e => { e.preventDefault(); jumpTo(sceneFront(0), focusSwitch); });
  const firstShop = () => { const b = $('.close__buy a'); b && b.focus({ preventScroll: true }); };
  $$('a[href="#buy"]').forEach(a => a.addEventListener('click', e => {
    e.preventDefault();
    jumpTo(U, a.classList.contains('top__buy') ? firstShop : null);
  }));
  $$('a[href="#top"]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); jumpTo(0); }));
  // keyboard: focusing a control on a page that is not open opens that page
  close.addEventListener('focusin', () => { if (!close.classList.contains('is-live')) jumpTo(U); });
  hero.addEventListener('focusin', () => { if (st.progress * U > 0.3) jumpTo(0); });
  switchEl.addEventListener('focusin', () => { if (!switchEl.classList.contains('is-on')) jumpTo(sceneFront(shown >= 0 ? shown : 0)); });

  // keep layout right after fonts / images settle
  heroImg.complete || heroImg.addEventListener('load', () => ScrollTrigger.refresh(), { once: true });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => ScrollTrigger.refresh());
  window.addEventListener('load', () => ScrollTrigger.refresh(), { once: true });
  measure();
  render();
})();
