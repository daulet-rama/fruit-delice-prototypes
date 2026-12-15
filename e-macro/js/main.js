/* Fruit Delice — «Макро-сад». Vanilla JS + one WebGL2 compositor + GSAP/ScrollTrigger + Lenis (CDN, optional). */
(() => {
  'use strict';

  /* ------------------------------------------------------------------
     CONFIG: buy links (from sites/_kit/brand.json → buy_links_PLACEHOLDER) and flavours.
     ------------------------------------------------------------------ */
  const CONFIG = {
    buy: {
      wb:   { label: 'Wildberries', url: '#buy' },
      ozon: { label: 'Ozon', url: '#buy' },
      b2b:  { label: 'Оптом и для магазинов', url: '#buy' }
    },
    defaultFlavor: 'apricot',
    flavors: {
      melon: {
        name: 'Дыня', from: 'из дыни', main: '#F2A622', deep: '#A45500',
        line: 'Янтарный хруст, сладкий как июль',
        alt: ['Сочная долька спелой дыни на тёмном сланце', 'Дыня, нарезанная тонкими ломтиками',
              'Сушёные чипсы из дыни крупным планом', 'Чипс из дыни ломается пополам, летят крошки']
      },
      watermelon: {
        name: 'Арбуз', from: 'из арбуза', main: '#E3342C', deep: '#9E0608',
        line: 'Сочное лето, сухой хруст',
        alt: ['Сочный ломоть арбуза на тёмном сланце', 'Арбуз, нарезанный тонкими ломтиками',
              'Сушёные чипсы из арбуза крупным планом', 'Чипс из арбуза ломается пополам, летят крошки']
      },
      apricot: {
        name: 'Абрикос', from: 'из абрикоса', main: '#F07423', deep: '#A82E00',
        line: 'Солнечный хруст с кислинкой',
        alt: ['Спелый абрикос и две сочные половинки на тёмном сланце', 'Абрикос, нарезанный тонкими кольцами',
              'Сушёные кольца абрикоса, хрустящие и тонкие', 'Чипс из абрикоса ломается пополам, летят крошки']
      },
      plum: {
        name: 'Слива', from: 'из сливы', main: '#7B3279', deep: '#45103F',
        line: 'Глубокий вкус, тёмный хруст',
        alt: ['Спелая слива и две половинки на тёмном сланце', 'Слива, нарезанная тонкими дольками',
              'Сушёные чипсы из сливы крупным планом', 'Чипс из сливы ломается пополам, летят крошки']
      }
    }
  };

  const F = CONFIG.flavors;
  const PLATES = window.FD_PLATES || {};
  const root = document.documentElement;
  const q = (s, c = document) => c.querySelector(s);
  const qa = (s, c = document) => Array.from(c.querySelectorAll(s));
  const MQ_M = '(max-width: 760px)';
  const MQ_M_RED = '(max-width: 760px), (prefers-reduced-motion: reduce)';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hasGSAP = !!(window.gsap && window.ScrollTrigger);
  const isMob = () => matchMedia(MQ_M).matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  /* ---------------- buy buttons from CONFIG ---------------- */
  qa('[data-buy]').forEach((a) => {
    const c = CONFIG.buy[a.dataset.buy];
    if (!c) return;
    a.href = c.url;
    const l = q('[data-label]', a);
    if (l) l.textContent = c.label;
    a.setAttribute('aria-label', a.dataset.buy === 'b2b' ? c.label : `Купить на ${c.label}`);
  });

  /* ---------------- DOM image slots (static story, hero poster, pouch) ---------------- */
  const SLOTS = {
    '1':      { d: (f) => `a/${f}_1.webp`, hdw: (f) => `a/${f}_1_hd.webp`, m: (f) => `a/${f}_1_m.webp`, mq: MQ_M, alt: (f) => F[f].alt[0] },
    '2':      { d: (f) => `a/${f}_2.webp`, m: (f) => `a/${f}_2_m.webp`, mq: MQ_M_RED, alt: (f) => F[f].alt[1] },
    '3':      { d: (f) => `a/${f}_3.webp`, m: (f) => `a/${f}_3_m.webp`, mq: MQ_M_RED, alt: (f) => F[f].alt[2] },
    'crunch': { d: (f) => `a/${f}_crunch.webp`, m: (f) => `a/${f}_crunch_m.webp`, mq: MQ_M, alt: (f) => F[f].alt[3] },
    'pouch':  { d: (f) => `a/${f}_pouch.webp`, hd: (f) => `a/${f}_pouch_hd.webp`, alt: (f) => `Пакет Fruit Delice «Фруктовые снеки ${F[f].from}», 50 г`, out: true }
  };

  function swap(box, f) {
    const s = SLOTS[box.dataset.slot];
    if (!s) return;
    const src = s.d(f);
    const pics = qa('.pic', box);
    const top = pics[pics.length - 1];
    if (top && top.dataset.src === src) return;
    const pic = document.createElement('picture');
    pic.className = 'pic';
    pic.dataset.src = src;
    if (s.m) {
      const so = document.createElement('source');
      so.media = s.mq;
      so.srcset = s.m(f);
      pic.append(so);
    }
    const img = document.createElement('img');
    img.alt = s.alt(f);
    img.decoding = 'async';
    if (s.hd) img.srcset = `${src} 1x, ${s.hd(f)} 2x`;
    if (s.hdw) { img.srcset = `${src} 1920w, ${s.hdw(f)} 2400w`; img.sizes = '100vw'; }
    pic.append(img);
    box.append(pic);
    img.src = src;
    const show = () => {
      requestAnimationFrame(() => {
        pic.classList.add('is-on');
        pics.forEach((p) => { if (s.out) { p.classList.remove('is-on'); p.classList.add('is-out'); } });
        setTimeout(() => pics.forEach((p) => p.remove()), reduced ? 0 : 1300);
      });
    };
    (img.decode ? img.decode() : Promise.resolve()).then(show, show);
  }

  /* ---------------- flavour switching ---------------- */
  const dock = q('.dock');
  const dockBtns = qa('.dock [data-flavor]');
  const chip = q('.dock__chip');
  const state = { f: CONFIG.defaultFlavor };
  let stage = null;                       // the WebGL compositor, when it runs

  function setFlavor(f) {
    if (!F[f] || f === state.f) return;
    state.f = f;
    root.style.setProperty('--fl', F[f].main);
    root.style.setProperty('--fl-deep', F[f].deep);
    dockBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.flavor === f)));
    qa('[data-fl-name]').forEach((n) => { n.textContent = F[f].name; });
    qa('[data-fl-line]').forEach((n) => { n.textContent = F[f].line; });
    if (chip) chip.style.setProperty('--c', F[f].main);
    qa('[data-slot]').forEach((box) => {
      if (stage && box.dataset.slot !== 'pouch' && !(box.dataset.slot === '1' && !root.classList.contains('is-gl'))) return;   // the frame is drawn by WebGL
      swap(box, f);
    });
    if (stage) stage.flavor(f);
    if (window.gsap && !reduced) {
      gsap.fromTo('.dry__title, .dry__line', { opacity: 0, filter: 'blur(8px)' },
        { opacity: 1, filter: 'blur(0px)', duration: 1.1, ease: 'expo.out', stagger: 0.08, clearProps: 'filter,opacity' });
    }
  }

  const preloaded = new Set();
  function preload(f) {
    if (preloaded.has(f) || !F[f]) return;
    preloaded.add(f);
    if (stage) { stage.prefetch(f); return; }
    ['1', '2', '3', 'crunch'].forEach((k) => {
      const s = SLOTS[k];
      const im = new Image();
      im.src = matchMedia(s.mq).matches ? s.m(f) : s.d(f);
    });
  }

  function closeDock() {
    if (!dock.classList.contains('is-open')) return;
    dock.classList.remove('is-open');
    if (chip) chip.setAttribute('aria-expanded', 'false');
  }
  dockBtns.forEach((b) => {
    b.addEventListener('click', () => {
      const wasOpen = dock.classList.contains('is-open');
      setFlavor(b.dataset.flavor);
      if (wasOpen) { closeDock(); if (chip) chip.focus({ preventScroll: true }); }
    });
    b.addEventListener('pointerenter', () => preload(b.dataset.flavor), { passive: true });
    b.addEventListener('focus', () => preload(b.dataset.flavor));
  });
  if (chip) {
    chip.style.setProperty('--c', F[state.f].main);
    chip.addEventListener('click', () => {
      dock.classList.add('is-open');
      chip.setAttribute('aria-expanded', 'true');
      Object.keys(F).forEach(preload);
      const cur = q(`[data-flavor="${state.f}"]`, dock);
      if (cur) requestAnimationFrame(() => cur.focus({ preventScroll: true }));
    });
  }
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && dock.classList.contains('is-open')) { closeDock(); if (chip) chip.focus({ preventScroll: true }); } });
  document.addEventListener('pointerdown', (e) => { if (!dock.contains(e.target)) closeDock(); }, { passive: true });
  root.style.setProperty('--fl', F[state.f].main);
  root.style.setProperty('--fl-deep', F[state.f].deep);

  const hashF = (location.hash || '').slice(1);
  if (F[hashF] && hashF !== state.f) window.addEventListener('load', () => setTimeout(() => setFlavor(hashF), 400), { once: true });

  /* ---------------- sticky «Где купить»: between the hero buttons and the close, never over a heading ---------------- */
  const hdrCta = q('[data-hdr-cta]');
  const closeSec = q('#buy');
  const guards = qa('.hero__title, .hero__sub, .dry__title, .dry__line, .caps, .crunch__title, .close__title');
  let hdrTick = false;
  const shown = (el) => {
    for (let n = el; n && n !== document.body; n = n.parentElement) {
      const cs = n.style;
      if (cs.visibility === 'hidden' || (cs.opacity !== '' && parseFloat(cs.opacity) < 0.05)) return false;
    }
    return true;
  };
  const hdrUpdate = () => {
    hdrTick = false;
    const past = window.scrollY > window.innerHeight * 0.6;
    const atClose = closeSec && closeSec.getBoundingClientRect().top < window.innerHeight * 0.7;
    let hit = false;
    if (past && !atClose) {
      const pr = hdrCta.getBoundingClientRect();
      const left = pr.width ? pr.left : window.innerWidth - 150;
      for (const g of guards) {
        const r = g.getBoundingClientRect();
        if (r.bottom > 0 && r.top < 80 && r.right > left - 12 && shown(g)) { hit = true; break; }
      }
    }
    hdrCta.classList.toggle('is-on', past && !atClose && !hit);
  };
  const hdrQueue = () => { if (!hdrTick) { hdrTick = true; requestAnimationFrame(hdrUpdate); } };
  window.addEventListener('scroll', hdrQueue, { passive: true });
  window.addEventListener('resize', hdrQueue, { passive: true });
  hdrUpdate();

  /* ---------------- crunch: procedural WebAudio, only after a click ---------------- */
  let actx = null;
  let noiseBuf = null;
  function audio() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!actx) {
      actx = new AC();
      const len = Math.floor(actx.sampleRate * 1.2);
      noiseBuf = actx.createBuffer(1, len, actx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        const crack = Math.random() < 0.05 ? (Math.random() * 2 - 1) : 0;
        d[i] = (Math.random() * 2 - 1) * 0.32 + crack * 0.95;
      }
    }
    if (actx.state === 'suspended') actx.resume();
    return actx;
  }

  function crunchSound() {
    const ctx = audio();
    if (!ctx) return;
    const t0 = ctx.currentTime + 0.01;
    const out = ctx.createGain();
    out.gain.value = 0.75;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.ratio.value = 5;
    out.connect(comp);
    comp.connect(ctx.destination);
    const n = 8 + Math.floor(Math.random() * 6);
    let t = t0;
    for (let i = 0; i < n; i++) {
      const main = i < 2;
      const dur = main ? 0.05 + Math.random() * 0.05 : 0.012 + Math.random() * 0.04;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = main ? 1800 + Math.random() * 1800 : 2600 + Math.random() * 5200;
      bp.Q.value = main ? 0.8 : 1.2 + Math.random() * 2.4;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = main ? 420 : 1100;
      const g = ctx.createGain();
      const peak = main ? 1 : 0.2 + Math.random() * 0.4;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(peak, t + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(bp); bp.connect(hp); hp.connect(g); g.connect(out);
      src.start(t, Math.random() * 0.9, dur + 0.05);
      t += main ? 0.016 + Math.random() * 0.02 : 0.01 + Math.random() * 0.05;
    }
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(190, t0);
    o.frequency.exponentialRampToValueAtTime(64, t0 + 0.1);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.0001, t0);
    og.gain.exponentialRampToValueAtTime(0.32, t0 + 0.004);
    og.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.14);
    o.connect(og); og.connect(out);
    o.start(t0); o.stop(t0 + 0.18);
    setTimeout(() => { try { out.disconnect(); } catch (e) { /* already gone */ } }, 1500);
  }

  /* crumbs: canvas shards in the flavour colours, bursting from the crack (skipped with reduced motion) */
  const fx = q('.dry__fx');
  const fxCtx = fx ? fx.getContext('2d') : null;
  let parts = [];
  let fxRaf = 0;
  let fxLast = 0;
  function sizeFx() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = fx.clientWidth, h = fx.clientHeight;
    if (fx.width !== Math.round(w * dpr) || fx.height !== Math.round(h * dpr)) {
      fx.width = Math.round(w * dpr);
      fx.height = Math.round(h * dpr);
    }
    fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function hexA(hex, a) {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  }
  function burst(ox, oy, power = 1) {
    if (!fxCtx || reduced || !fx.clientWidth) return;
    sizeFx();
    const fl = F[state.f];
    const cols = [fl.main, fl.deep, '#E3C98F'];
    const sc = Math.min(fx.clientWidth, fx.clientHeight) / 900;
    const count = Math.round(46 * power);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (220 + Math.random() * 560) * sc * (0.7 + 0.3 * power);
      const pts = [];
      const k = 3 + Math.floor(Math.random() * 3);
      const sz = (2 + Math.random() * (i < 8 ? 8 : 4.5)) * Math.max(0.7, sc);
      for (let j = 0; j < k; j++) {
        const aa = (j / k) * Math.PI * 2 + Math.random() * 0.8;
        const rr = sz * (0.55 + Math.random() * 0.6);
        pts.push([Math.cos(aa) * rr, Math.sin(aa) * rr]);
      }
      parts.push({
        x: ox + (Math.random() - 0.5) * 40 * sc, y: oy + (Math.random() - 0.5) * 40 * sc,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 140 * sc,
        r: Math.random() * 6, vr: (Math.random() - 0.5) * 14,
        life: 0, max: 0.9 + Math.random() * 0.9, pts, g: 1300 * sc,
        c: cols[Math.floor(Math.random() * cols.length)]
      });
    }
    if (!fxRaf) { fxLast = performance.now(); fxRaf = requestAnimationFrame(stepFx); }
  }
  function stepFx(now) {
    const dt = Math.min((now - fxLast) / 1000, 0.05);
    fxLast = now;
    fxCtx.clearRect(0, 0, fx.width, fx.height);
    parts = parts.filter((p) => p.life < p.max);
    parts.forEach((p) => {
      p.life += dt;
      p.vy += p.g * dt;
      p.vx *= 0.985;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.r += p.vr * dt;
      const t = p.life / p.max;
      const al = t < 0.6 ? 1 : 1 - (t - 0.6) / 0.4;
      fxCtx.save();
      fxCtx.translate(p.x, p.y);
      fxCtx.rotate(p.r);
      fxCtx.beginPath();
      p.pts.forEach(([x, y], i) => (i ? fxCtx.lineTo(x, y) : fxCtx.moveTo(x, y)));
      fxCtx.closePath();
      fxCtx.fillStyle = hexA(p.c, 0.92 * al);
      fxCtx.fill();
      fxCtx.restore();
    });
    if (parts.length) fxRaf = requestAnimationFrame(stepFx);
    else { fxRaf = 0; fxCtx.clearRect(0, 0, fx.width, fx.height); }
  }

  const crunchBtn = q('[data-crunch]');
  const crunchStatus = q('[data-crunch-status]');
  let soundLive = false;
  let lastCrunch = 0;
  function crunch(fromScroll) {
    const now = performance.now();
    if (now - lastCrunch < 450) return;
    lastCrunch = now;
    if (soundLive) crunchSound();
    if (stage) {
      const o = stage.crackPx();
      if (o) burst(o[0], o[1], fromScroll ? 1 : 0.8);
      if (!fromScroll) stage.kick();
    }
  }
  if (crunchBtn) {
    crunchBtn.addEventListener('click', () => {
      if (!soundLive) {
        soundLive = true;
        crunchBtn.classList.add('is-live');
        crunchBtn.setAttribute('aria-pressed', 'true');
        if (crunchStatus) crunchStatus.textContent = 'Звук хруста включён. Он прозвучит, когда чипс сломается.';
      }
      lastCrunch = 0;
      crunch(false);
    });
  }

  /* ---------------- anchors (work with or without Lenis) ---------------- */
  let lenis = null;
  qa('a[href^="#"]').forEach((a) => {
    a.addEventListener('click', (e) => {
      const id = a.getAttribute('href');
      if (id.length < 2) return;
      const el = q(id);
      if (!el) return;
      e.preventDefault();
      const done = () => {
        if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
        el.focus({ preventScroll: true });
      };
      if (lenis) lenis.scrollTo(id === '#top' ? 0 : el, { duration: 1.8, onComplete: done });
      else {
        const top = id === '#top' ? 0 : el.getBoundingClientRect().top + window.scrollY;
        window.scrollTo({ top, behavior: reduced ? 'auto' : 'smooth' });
        done();
      }
    });
  });

  /* ==================================================================
     THE FRAME: one WebGL2 compositor for the whole take.
     fresh → (gold blade cut) → slices → (drying: arrival-time map + fbm, shrink, heat shimmer) →
     chips → (rack focus) → crunch (matted halves split apart, crumbs fly) — with a cool→amber grade.
     ================================================================== */
  if (!hasGSAP || reduced) return;

  const VERT = `#version 300 es
in vec2 aPos; out vec2 vUv;
void main(){ vUv = aPos * .5 + .5; gl_Position = vec4(aPos, 0., 1.); }`;

  const FRAG = `#version 300 es
precision highp float;
in vec2 vUv; out vec4 outColor;
uniform sampler2D t1, t2, t3, tM, t4, tL, tB;
uniform vec2 uRes; uniform float uDpr;
uniform vec4 uCov, uCov4;
uniform vec2 uFp; uniform float uDolly, uDolly4, uTop, uTop4;
uniform float uCut, uDry, uShrink, uHeat, uFocus, uGrade, uExpo, uTime, uDmax, uVig, uFade;
uniform vec2 uBladeN, uCutRange, uVc;
uniform vec2 uCL, uCR, uOffL, uOffR, uCC; uniform float uRotL, uRotR, uCrumb, uAsp4;
uniform vec3 uInk;

float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), u.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), u.x), u.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++){ s += a * vnoise(p); p = p * 2.03 + 11.7; a *= .5; } return s; }

vec3 gradeC(vec3 c, float g){
  float l = dot(c, vec3(.299, .587, .114));
  if (g < 0.) {                       // dewy: cool, a little desaturated, soft
    float k = -g;
    c = mix(c, vec3(l), .13 * k);
    c *= mix(vec3(1.), vec3(.93, 1.0, 1.06), k);
  } else {                            // dried: warm amber, denser
    float k = g;
    c = mix(vec3(l), c, 1. + .14 * k);
    c *= mix(vec3(1.), vec3(1.08, .985, .83), k);
    c = mix(c, c * c * (3. - 2. * c), .2 * k);
  }
  return c;
}
vec3 layerOver(vec3 under, vec3 plate, vec3 bgAt, float a){
  vec3 pre = max(plate - (1. - a) * bgAt, 0.);
  return under * (1. - a) + pre * step(.004, a);
}
vec2 rot(vec2 d, float r, float asp){ d.x *= asp; float c = cos(r), s = sin(r); d = vec2(c * d.x - s * d.y, s * d.x + c * d.y); d.x /= asp; return d; }
float inside(vec2 q){ vec2 e = step(vec2(.002), q) * step(q, vec2(.998)); return e.x * e.y; }
vec3 crunchCol(vec2 q, float b){
  vec3 col = texture(tB, q, b).rgb;
  float sc = mix(.45, 1., uCrumb);
  vec2 qc = uCC + (q - uCC) / sc;
  float aC = texture(tL, qc, b).b * smoothstep(0., .35, uCrumb) * inside(qc);
  col = layerOver(col, texture(t4, qc, b).rgb, texture(tB, qc, b).rgb, aC);
  vec2 qL = uCL + rot(q - uCL - uOffL, -uRotL, uAsp4);
  col = layerOver(col, texture(t4, qL, b).rgb, texture(tB, qL, b).rgb, texture(tL, qL, b).r * inside(qL));
  vec2 qR = uCR + rot(q - uCR - uOffR, -uRotR, uAsp4);
  col = layerOver(col, texture(t4, qR, b).rgb, texture(tB, qR, b).rgb, texture(tL, qR, b).g * inside(qR));
  return col;
}
vec3 soft(sampler2D t, vec2 uv, float r, float b){
  vec3 c = texture(t, uv, b).rgb * .28;
  c += texture(t, uv + vec2(r, r * .6), b).rgb * .18;
  c += texture(t, uv + vec2(-r, r * .6), b).rgb * .18;
  c += texture(t, uv + vec2(r * .6, -r), b).rgb * .18;
  c += texture(t, uv + vec2(-r * .6, -r), b).rgb * .18;
  return c;
}
void main(){
  vec2 st = vec2(vUv.x, 1. - vUv.y);
  vec2 px = st * uRes;
  vec2 uv = uCov.xy + st * uCov.zw;
  uv = uFp + (uv - uFp) / uDolly;
  float edgeS = smoothstep(0., uTop, uv.y) * step(-.001, uv.x) * step(uv.x, 1.001) * step(uv.y, 1.001);
  vec3 col = vec3(0.);
  vec4 mp = texture(tM, uv);
  float mask = smoothstep(.02, .08, mp.r);
  float wide = texture(tM, uv + vec2(0., .05), 4.5).r;
  vec2 hs = vec2(0.);
  if (uHeat > .001) {
    float n1 = vnoise(uv * vec2(46., 20.) + vec2(0., uTime * 1.4));
    float n2 = vnoise(uv * vec2(38., 26.) + vec2(7.3, uTime * 1.8));
    hs = (vec2(n1, n2) - .5) * uHeat * .0065 * smoothstep(0., .22, wide);
  }
  vec2 disp = (mp.gb - .5) * 2. * uDmax * uShrink;   // only the outgoing slices shrink toward their cores
  vec2 uvA = uv + disp + hs;
  vec2 uvB = uv + hs;
  if (uFocus < .999) {
    if (uDry <= 0.) {
      /* «Режем тонко»: a thin gold blade sweeps the frame, the slices are revealed behind it */
      float s = dot(px, uBladeN);
      float pos = mix(uCutRange.x, uCutRange.y, uCut);
      float aa = 1.2 * uDpr;
      float behind = 1. - smoothstep(pos - aa, pos + aa, s);
      float dist = max(pos - s, 0.);
      vec2 settle = -uBladeN * vec2(uCov.z / uRes.x, uCov.w / uRes.y) * 9. * uDpr * exp(-dist / (60. * uDpr)) * behind * step(.001, uCut) * (1. - step(.999, uCut));
      vec3 a = texture(t1, uv).rgb;
      vec3 b = texture(t2, uv + settle).rgb;
      float on = sin(3.14159 * clamp(uCut, 0., 1.));
      float ahead = s - pos;
      a *= 1. - .42 * exp(-max(ahead, 0.) / (34. * uDpr)) * step(0., ahead) * on;
      col = mix(a, b, behind);
      float d = abs(s - pos);
      float vfall = smoothstep(0., .2, st.y) * (1. - smoothstep(.82, 1., st.y));
      float fruit = smoothstep(0., .25, wide);
      vec3 gold = vec3(1., .86, .6);
      col += gold * (exp(-d / (.8 * uDpr)) * (.45 + .55 * fruit) + exp(-d / (18. * uDpr)) * .2 * fruit) * on * vfall;
      col *= 1. - .14 * on;
    } else {
      /* «Сушим медленно»: arrival-time dissolve from the slice rims inward, with a receding moisture line */
      vec3 a = texture(t2, uvA).rgb;
      vec3 b = texture(t3, uvB).rgb;
      float nz = fbm(uv * vec2(17., 9.5) + 3.1);
      float ar = clamp(mp.r + (nz - .5) * .44 * mask, 0., 1.);
      float f = .2;
      float t = uDry * (1. + f + .06) - .03;
      float w = smoothstep(0., 1., clamp((t - ar) / f, 0., 1.));
      col = mix(a, b, w);
      float chA = max(max(a.r, a.g), a.b) - min(min(a.r, a.g), a.b);
      float chB = max(max(b.r, b.g), b.b) - min(min(b.r, b.g), b.b);
      float fruitPx = smoothstep(.1, .24, max(chA, chB)) * mask;
      float front = 4. * w * (1. - w) * fruitPx;              // the receding wet edge: a touch darker and denser
      float lf = dot(col, vec3(.299, .587, .114));
      col = mix(vec3(lf), col, 1. + .22 * front) * (1. - .1 * front);
      col += uHeat * .05 * fruitPx * vec3(1., .55, .2);
    }
  }
  if (uFocus > 0.) {
    /* «Хрустит»: rack focus from the chips on the slate to one chip in the air */
    vec2 q = uCov4.xy + st * uCov4.zw;
    q = vec2(.5) + (q - vec2(.5)) / uDolly4;
    float edgeC = smoothstep(0., uTop4, q.y) * (1. - smoothstep(1. - uTop4 * .6, 1., q.y)) * step(-.001, q.x) * step(q.x, 1.001);
    float k = uFocus;
    vec3 cA = soft(t3, uvB, .0045 * k, k * 3.5) * (1. - .72 * smoothstep(0., .55, k)) * edgeS;
    vec3 cB = crunchCol(q, (1. - k) * 3.8) * (.28 + .72 * smoothstep(.4, 1., k)) * edgeC;
    float m = smoothstep(.32, .7, k);
    col = mix(cA, cB, m);
    edgeS = 1.;
  }
  col = gradeC(col, uGrade);
  vec2 vc = (st - uVc) * vec2(uRes.x / uRes.y, 1.);
  col *= 1. - uVig * smoothstep(.3, 1.2, length(vc));
  col = mix(uInk, col, edgeS) * uExpo;
  col = mix(col, uInk, uFade * smoothstep(.3, .95, st.y));
  outColor = vec4(col, 1.);
}`;

  function createStage(canvas) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, premultipliedAlpha: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
    if (!gl) return null;
    const sh = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(s)); return null; }
      return s;
    };
    const vs = sh(gl.VERTEX_SHADER, VERT);
    const fs = sh(gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) return null;
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.bindAttribLocation(prog, 0, 'aPos');
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.warn(gl.getProgramInfoLog(prog)); return null; }
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    const L = {};
    const n = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const u = gl.getActiveUniform(prog, i); L[u.name] = gl.getUniformLocation(prog, u.name); }
    const UNITS = ['t1', 't2', 't3', 'tM', 't4', 'tL', 'tB'];
    const tex = {};
    UNITS.forEach((name, i) => {
      const t = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(name === 'tM' ? [0, 128, 128, 255] : [8, 16, 11, 255]));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.uniform1i(L[name], i);
      tex[name] = { t, unit: i, w: 1, h: 1, ok: false };
    });
    function upload(name, img, data) {
      const o = tex[name];
      gl.activeTexture(gl.TEXTURE0 + o.unit);
      gl.bindTexture(gl.TEXTURE_2D, o.t);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, data ? gl.NONE : gl.BROWSER_DEFAULT_WEBGL);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      o.w = img.naturalWidth || img.width;
      o.h = img.naturalHeight || img.height;
      o.ok = true;
    }
    function draw(U) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      for (const k in U) {
        const loc = L[k];
        if (!loc) continue;
        const v = U[k];
        if (typeof v === 'number') gl.uniform1f(loc, v);
        else if (v.length === 2) gl.uniform2f(loc, v[0], v[1]);
        else if (v.length === 3) gl.uniform3f(loc, v[0], v[1], v[2]);
        else gl.uniform4f(loc, v[0], v[1], v[2], v[3]);
      }
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    return { gl, tex, upload, draw };
  }

  /* ---------------- the stage controller ---------------- */
  const glCanvas = q('.dry__gl');
  const snap = q('.dry__snap');
  const poster = q('.layer--1 .layer__media');
  const G = glCanvas ? createStage(glCanvas) : null;
  if (!G) return;                              // no WebGL2: the static story stays

  root.classList.add('is-scrub');
  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ ignoreMobileResize: true });

  // the scroll-driven state of the take (GSAP tweens these numbers; the shader reads them)
  const S = { intro: 1.1, expo: 0.45, zoom: 0.62, dolly: 1, cut: 0, dry: 0, shrink: 0, heat: 0, focus: 0, split: 0, crumb: 0, grade: 0, vig: 0, fade: 0, dolly4: 1.06 };
  const K = { v: 0 };                         // click "kick" (spring) on the crunch
  const ctl = { f: null, mob: isMob(), dpr: 1, need: true, raf: 0, cov: [0, 0, 1, 1], cov4: [0, 0, 1, 1], inView: true, sets: {}, gen: 0 };
  const INK = [8 / 255, 16 / 255, 11 / 255];

  const asset = (f, k, mob, hd) => {
    const m = mob ? '_m' : '';
    switch (k) {
      case 't1': return `a/${f}_1${mob ? '_m' : (hd ? '_hd' : '')}.webp`;
      case 't2': return `a/${f}_2${mob ? '_m' : (hd ? '_hd' : '')}.webp`;
      case 't3': return `a/${f}_3${mob ? '_m' : (hd ? '_hd' : '')}.webp`;
      case 'tM': return `a/${f}_dry${m}.png`;
      case 't4': return `a/${f}_crunch${m}.webp`;
      case 'tL': return `a/${f}_crl${m}.png`;
      default:   return `a/${f}_crb${m}.webp`;
    }
  };
  const ORDER = ['t1', 't2', 'tM', 't3', 't4', 'tL', 'tB'];
  const useHD = () => !ctl.mob && (window.devicePixelRatio || 1) >= 1.5 && window.innerWidth >= 1200;
  // everything after the hero plate waits for the page load (or the first scroll), so the first screen stays light
  const idle = new Promise((res) => {
    const go = () => setTimeout(res, 150);
    if (document.readyState === 'complete') go(); else window.addEventListener('load', go, { once: true });
    window.addEventListener('scroll', res, { once: true, passive: true });
    window.addEventListener('pointerdown', res, { once: true, passive: true });
  });
  function loadImg(src, wait) {
    return (wait ? idle : Promise.resolve()).then(() => new Promise((res, rej) => {
      const im = new Image();
      im.decoding = 'async';
      im.onload = () => (im.decode ? im.decode().catch(() => {}) : Promise.resolve()).then(() => res(im));
      im.onerror = rej;
      im.src = src;
    }));
  }
  function getSet(f) {
    const key = `${f}|${ctl.mob}|${useHD()}`;
    if (!ctl.sets[key]) {
      const hd = useHD();
      ctl.sets[key] = {};
      ORDER.forEach((k) => { ctl.sets[key][k] = loadImg(asset(f, k, ctl.mob, hd), k !== 't1'); });
    }
    return ctl.sets[key];
  }

  function cover(cw, ch, iw, ih, px, py, zoom) {
    const ca = cw / ch, ia = iw / ih;
    let sx = 1, sy = 1;
    if (ca > ia) sy = ia / ca; else sx = ca / ia;
    sx /= zoom; sy /= zoom;
    return [(1 - sx) * px, (1 - sy) * py, sx, sy];
  }
  const P = () => PLATES[ctl.f] || {};

  function uniforms(time) {
    const cw = glCanvas.width, ch = glCanvas.height;
    const p = P();
    const mob = ctl.mob;
    const t1 = G.tex.t1, t4 = G.tex.t4;
    const iw = t1.ok ? t1.w : 1920, ih = t1.ok ? t1.h : 1072;
    const fp = (mob ? p.fpm : p.fp) || [0.65, 0.6];
    ctl.cov = mob ? cover(cw, ch, iw, ih, fp[0], 1, S.zoom) : cover(cw, ch, iw, ih, 0.7, 0.5, 1);
    const c4w = t4.ok ? t4.w : 1920, c4h = t4.ok ? t4.h : 1072;
    ctl.cov4 = mob ? cover(cw, ch, c4w, c4h, 0.5, 0.62, 0.76) : cover(cw, ch, c4w, c4h, 0.7, 0.5, 1);
    const cr = (mob ? p.crunch_m : p.crunch) || { cL: [0.45, 0.5], cR: [0.6, 0.5], off: [0, 0], u: [1, 0], cc: [0.52, 0.5] };
    // halves: closed (s=0) → as photographed (s=1) → flying apart (s=2); a click adds a springy kick
    const s = S.split;
    const apart = Math.max(0, s - 1) * (mob ? 0.02 : 0.026) + K.v * 0.016;
    const asp4 = c4w / c4h;
    const du = [cr.u[0] / asp4, cr.u[1]];
    const nu = Math.hypot(du[0], du[1]) || 1;
    const dir = [du[0] / nu, du[1] / nu];
    const close = Math.max(0, 1 - Math.min(s, 1));
    // the left half gives way less than the right one, so it never drifts into the headline
    const offL = [cr.off[0] * close - dir[0] * apart * 0.55, cr.off[1] * close - dir[1] * apart * 0.55 + Math.max(0, s - 1) * 0.01];
    const offR = [-cr.off[0] * close + dir[0] * apart, -cr.off[1] * close + dir[1] * apart + Math.max(0, s - 1) * 0.016];
    const rotA = Math.max(0, s - 1) * 0.09 + K.v * 0.05 + (1 - Math.min(s, 1)) * -0.02;
    // the blade sweeps across the subject's bounding box, projected on its normal
    const nrm = [1, 0.3];
    const nl = Math.hypot(nrm[0], nrm[1]);
    const bn = [nrm[0] / nl, nrm[1] / nl];
    const bb = (mob ? p.bbm : p.bb) || [0.36, 0.2, 0.98, 0.92];
    const toPx = (u, v) => {
      const uu = fp[0] + (u - fp[0]) * S.dolly, vv = fp[1] + (v - fp[1]) * S.dolly;
      return [((uu - ctl.cov[0]) / ctl.cov[2]) * cw, ((vv - ctl.cov[1]) / ctl.cov[3]) * ch];
    };
    const corners = [toPx(bb[0], bb[1]), toPx(bb[2], bb[1]), toPx(bb[0], bb[3]), toPx(bb[2], bb[3])].map((c) => c[0] * bn[0] + c[1] * bn[1]);
    const margin = 0.06 * cw;
    const cutRange = [Math.min(...corners) - margin, Math.max(...corners) + margin];
    const vc = [(fp[0] - ctl.cov[0]) / ctl.cov[2], (fp[1] - ctl.cov[1]) / ctl.cov[3]];
    // never show a stage whose textures are not there yet
    const T = G.tex;
    const cut = T.t2.ok ? S.cut : 0;
    const dry = (T.t3.ok && T.tM.ok && cut >= 1) ? S.dry : 0;
    const focus = (T.t4.ok && T.tL.ok && T.tB.ok && dry >= 1) ? S.focus : 0;
    return {
      uRes: [cw, ch], uDpr: ctl.dpr, uCov: ctl.cov, uCov4: ctl.cov4, uFp: fp,
      uDolly: (mob ? 1 : S.intro) * S.dolly, uDolly4: S.dolly4, uTop: mob ? 0.1 : 0.0001, uTop4: mob ? 0.12 : 0.0001,
      uCut: cut, uDry: dry, uShrink: S.shrink, uHeat: S.heat, uFocus: focus,
      uGrade: S.grade, uExpo: S.expo, uTime: time / 1000, uDmax: p.dmax || 0.012, uVig: S.vig, uFade: S.fade,
      uBladeN: bn, uCutRange: cutRange, uVc: vc,
      uCL: cr.cL, uCR: cr.cR, uOffL: offL, uOffR: offR, uCC: cr.cc, uRotL: -rotA, uRotR: rotA * 0.8,
      uCrumb: clamp(S.crumb, 0, 1), uAsp4: asp4, uInk: INK
    };
  }

  function resize() {
    ctl.mob = isMob();
    ctl.dpr = Math.min(window.devicePixelRatio || 1, ctl.mob ? 1.5 : 2);
    const w = glCanvas.clientWidth || window.innerWidth, h = glCanvas.clientHeight || window.innerHeight;
    glCanvas.width = Math.max(2, Math.round(w * ctl.dpr));
    glCanvas.height = Math.max(2, Math.round(h * ctl.dpr));
    request();
  }
  function frame(now) {
    ctl.raf = 0;
    const live = (S.heat > 0.002 || K.v > 0.002) && ctl.inView;
    if (!ctl.need && !live) return;
    ctl.need = false;
    G.draw(uniforms(now));
    mirrorPoster();
    if (live) ctl.raf = requestAnimationFrame(frame);
  }
  function request() { ctl.need = true; if (!ctl.raf) ctl.raf = requestAnimationFrame(frame); }

  // the hero poster mirrors the first light until the WebGL frame takes over
  function mirrorPoster() {
    if (!poster || root.classList.contains('is-gl')) return;
    const img = q('.pic.is-on img', poster) || q('img', poster);
    if (!img) return;
    img.style.filter = `brightness(${S.expo.toFixed(3)})`;
    if (!ctl.mob) {
      const p = P();
      const fp = p.fp || [0.65, 0.6];
      const c = ctl.cov;
      img.style.transformOrigin = `${(((fp[0] - c[0]) / c[2]) * 100).toFixed(2)}% ${(((fp[1] - c[1]) / c[3]) * 100).toFixed(2)}%`;
      img.style.transform = `scale(${S.intro.toFixed(4)})`;
    }
  }

  async function loadFlavor(f, crossfade, reset) {
    const gen = ++ctl.gen;
    const set = getSet(f);
    if (crossfade) {
      // hold the current frame until the whole new set is decoded, then dissolve into it
      const ims = await Promise.all(ORDER.map((k) => set[k].catch(() => null)));
      if (gen !== ctl.gen) return;
      snapshot();
      ctl.f = f;
      ORDER.forEach((k, i) => { if (ims[i]) G.upload(k, ims[i], k === 'tM' || k === 'tL'); });
      request();
      requestAnimationFrame(() => requestAnimationFrame(() => snap.classList.remove('is-on')));
      return;
    }
    if (reset) Object.keys(G.tex).forEach((k) => { G.tex[k].ok = false; });
    ctl.f = f;
    for (const k of ORDER) {
      let im;
      try { im = await set[k]; } catch (e) { continue; }
      if (gen !== ctl.gen) return;
      G.upload(k, im, k === 'tM' || k === 'tL');
      if (k === 't1' && !root.classList.contains('is-gl')) {
        G.draw(uniforms(performance.now()));
        requestAnimationFrame(() => root.classList.add('is-gl'));
      }
      request();
    }
  }
  function snapshot() {
    try {
      G.draw(uniforms(performance.now()));
      snap.width = glCanvas.width;
      snap.height = glCanvas.height;
      snap.getContext('2d').drawImage(glCanvas, 0, 0);
      snap.classList.add('is-on');
    } catch (e) { /* no snapshot: plain switch */ }
  }

  stage = {
    flavor: (f) => loadFlavor(f, true),
    prefetch: (f) => { getSet(f); },
    kick: () => {
      gsap.killTweensOf(K);
      gsap.fromTo(K, { v: 0 }, { v: 1, duration: 0.09, ease: 'power2.out', onUpdate: request,
        onComplete: () => gsap.to(K, { v: 0, duration: 0.9, ease: 'elastic.out(1, 0.45)', onUpdate: request }) });
    },
    crackPx: () => {
      const p = P();
      const cr = (ctl.mob ? p.crunch_m : p.crunch);
      if (!cr || S.focus < 0.5) return null;
      const c = ctl.cov4;
      const d = S.dolly4;
      const u = 0.5 + (cr.cc[0] - 0.5) * d, v = 0.5 + (cr.cc[1] - 0.5) * d;
      return [((u - c[0]) / c[2]) * glCanvas.clientWidth, ((v - c[1]) / c[3]) * glCanvas.clientHeight];
    }
  };

  glCanvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); root.classList.remove('is-gl'); }, false);
  glCanvas.addEventListener('webglcontextrestored', () => { location.reload(); }, false);

  resize();
  loadFlavor(state.f, false);
  let rsT = 0;
  window.addEventListener('resize', () => {
    clearTimeout(rsT);
    rsT = setTimeout(() => {
      const was = ctl.mob;
      resize();
      if (was !== isMob()) loadFlavor(state.f, false, true);
    }, 120);
  }, { passive: true });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((es) => { ctl.inView = es[0].isIntersecting; if (ctl.inView) request(); }).observe(q('.dry__stage'));
  }

  /* ---------------- Lenis + the timeline ---------------- */
  if (window.Lenis) {
    lenis = new window.Lenis({ lerp: 0.09, wheelMultiplier: 0.9, smoothWheel: true });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }

  // first light: eyes adjusting to the dark
  gsap.to(S, { intro: 1, expo: 1, duration: 3.4, ease: 'expo.out', onUpdate: request });
  gsap.from('.hero__title .ln', { yPercent: 55, autoAlpha: 0, filter: 'blur(12px)', duration: 2.2, ease: 'expo.out', stagger: 0.16, delay: 0.2, clearProps: 'filter' });
  gsap.from('.hero__sub, .buy--hero', { y: 18, autoAlpha: 0, duration: 1.8, ease: 'expo.out', stagger: 0.12, delay: 0.7 });

  const caps = qa('.dry .cap');
  const capIn = { autoAlpha: 1, y: 0, filter: 'blur(0px)', duration: 0.45, ease: 'power2.out' };
  const capOut = { autoAlpha: 0, y: -10, filter: 'blur(6px)', duration: 0.35, ease: 'power2.in' };
  gsap.set(caps, { autoAlpha: 0, y: 10, filter: 'blur(6px)' });
  gsap.set('.dry__copy, .crunch__copy', { autoAlpha: 0 });

  let lastSplit = 0;
  const tl = gsap.timeline({
    defaults: { ease: 'none' },
    onUpdate: () => {
      request();
      if (S.split > 0.06 && lastSplit <= 0.06) crunch(true);   // the break point
      lastSplit = S.split;
    },
    scrollTrigger: {
      trigger: '.dry', start: 'top top', end: 'bottom bottom', scrub: window.Lenis ? 0.4 : 0.6, invalidateOnRefresh: true,
      onToggle: (self) => { root.classList.toggle('is-pinned', self.isActive); if (!self.isActive) closeDock(); }
    }
  });

  tl
    // the hero leaves, the flavour arrives; one slow dolly over the whole take
    .to('.hero__copy', { autoAlpha: 0, y: -30, filter: 'blur(8px)', duration: 0.42, ease: 'power1.in' }, 0)
    .fromTo('.dry__copy', { autoAlpha: 0, y: 24, filter: 'blur(8px)' }, { autoAlpha: 1, y: 0, filter: 'blur(0px)', duration: 0.5, ease: 'power2.out' }, 0.38)
    .to(S, { dolly: 1.06, duration: 7.2 }, 0)
    .to(S, { zoom: 0.86, duration: 2.3, ease: 'power2.inOut' }, 0)

    // «Режем тонко»: the gold blade, the frame turns cool and dewy
    .to(S, { cut: 1, duration: 1.9, ease: 'power1.inOut' }, 0.55)
    .to(S, { grade: -1, duration: 1.9, ease: 'power1.inOut' }, 0.55)
    .to(caps[0], capIn, 0.7)
    .to(caps[0], capOut, 2.45)

    // «Сушим медленно»: the rims dry first, heat shimmer, the slices shrink, the grade warms to amber
    .to(S, { dry: 1, duration: 3.2, ease: 'power1.inOut' }, 2.55)
    .to(S, { shrink: 1, duration: 1.6, ease: 'power2.out' }, 2.45)
    .to(S, { heat: 1, duration: 1.3, ease: 'sine.inOut' }, 2.7)
    .to(S, { heat: 0, duration: 1.5, ease: 'sine.inOut' }, 4.2)
    .to(S, { grade: 1, duration: 3.4, ease: 'power1.inOut' }, 2.55)
    .to(S, { vig: 0.32, duration: 3.2 }, 2.55)
    .to(caps[1], capIn, 2.75)
    .to(caps[1], capOut, 5.55)

    // «Хрустит»: rack focus to one chip in the air, the copy hands over
    .to(caps[2], capIn, 5.75)
    .to(S, { focus: 1, duration: 1.15, ease: 'power2.inOut' }, 5.95)
    .to(S, { vig: 0.18, dolly4: 1, duration: 3.0, ease: 'power1.out' }, 5.95)
    .to(S, { grade: 0.4, duration: 1.2, ease: 'power1.inOut' }, 6.0)
    .to('.dry__copy', { autoAlpha: 0, y: -24, filter: 'blur(8px)', duration: 0.32, ease: 'power1.in' }, 6.6)
    .fromTo('.crunch__copy', { autoAlpha: 0, y: 24, filter: 'blur(8px)' }, { autoAlpha: 1, y: 0, filter: 'blur(0px)', duration: 0.5, ease: 'power2.out' }, 6.98)

    // the break: halves part, crumbs fly (sound fires at the break if it was switched on)
    .to(S, { split: 1, duration: 0.55, ease: 'power3.out' }, 7.45)
    .to(S, { crumb: 1, duration: 0.9, ease: 'power2.out' }, 7.45)
    .to(S, { split: 2, duration: 1.4, ease: 'power1.out' }, 8.0)

    // hand-off: the frame sinks into ink before it releases into the close
    .to('.crunch__copy', { autoAlpha: 0, y: -20, duration: 0.35, ease: 'power1.in' }, 9.45)
    .to(S, { fade: 1, expo: 0.75, duration: 0.6, ease: 'power1.in' }, 9.4)
    .to({}, { duration: 0.05 }, 9.95);

  // close: the pack slides in out of the dark, scrubbed with the scroll
  gsap.fromTo('.close__pouch', { xPercent: 22, rotate: 2, autoAlpha: 0 }, {
    xPercent: 0, rotate: isMob() ? -6 : -5, autoAlpha: 1, ease: 'power2.out',
    scrollTrigger: { trigger: '.close', start: 'top 92%', end: 'top 25%', scrub: 0.6 }
  });
  gsap.from('.close__copy > *', {
    y: 24, autoAlpha: 0, duration: 1.6, ease: 'expo.out', stagger: 0.1,
    scrollTrigger: { trigger: '.close', start: 'top 58%' }
  });

  const dryEl = q('.dry');
  if (window.scrollY < dryEl.offsetTop + dryEl.offsetHeight - window.innerHeight) root.classList.add('is-pinned');

  const refresh = () => ScrollTrigger.refresh();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(refresh);
  window.addEventListener('load', refresh, { once: true });
})();
