/* Fruit Delice — «Лето хрустит» prototype (direction A) */
(() => {
  'use strict';

  /* ===== CONFIG: buy buttons + flavours (from sites/_kit/brand.json) ===== */
  const CONFIG = {
    buy: [
      { id: 'wb', label: 'Wildberries', url: '#buy', style: 'primary' },
      { id: 'ozon', label: 'Ozon', url: '#buy', style: 'primary' },
      { id: 'b2b', label: 'Оптом и для магазинов', url: '#buy', style: 'ghost' }
    ],
    flavors: [
      { id: 'melon', name: 'Дыня', from: 'из дыни', main: '#F2A622', ink: '#1E4602' },
      { id: 'watermelon', name: 'Арбуз', from: 'из арбуза', main: '#E3342C', ink: '#FFF6E0' },
      { id: 'apricot', name: 'Абрикос', from: 'из абрикоса', main: '#F07423', ink: '#143404' },
      { id: 'plum', name: 'Слива', from: 'из сливы', main: '#7B3279', ink: '#FFF6E0' }
    ],
    pinLength: { desktop: 4.4, mobile: 3.0 }, // viewport heights of scroll for the 4 scenes
    landing: 0.2                               // where a flavour button lands inside its scene (0..1)
  };

  const ASSETS = window.FD_ASSETS || { chips: [], seq: {}, seq_m: {}, photo: [], front: [] };
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const easeOut3 = t => 1 - Math.pow(1 - t, 3);
  const easeOutExpo = t => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
  const easeInOut = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  // turntable: linger on the front, pass the (placeholder) back quickly
  const easeTurn = t => (t < 0.5 ? 16 * t ** 5 : 1 - Math.pow(-2 * t + 2, 5) / 2);

  const mqReduce = matchMedia('(prefers-reduced-motion: reduce)');
  const REDUCED = mqReduce.matches;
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
  const leaf = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19c.5-8.5 5.5-13.5 14-14-.5 8.5-5.5 13.5-14 14Z"/><path d="M5 19 13 11"/></svg>';
  $$('.hero__claims li').forEach(li => li.insertAdjacentHTML('afterbegin', leaf));

  /* ===== chips ===== */
  const hasChip = id => (ASSETS.chips || []).includes(id);
  const heroChips = $('.hero__chips');
  if (heroChips) {
    // [flavour, left %, top %, width % of stage, rotation, depth, float time]
    const layout = MOBILE
      ? [['watermelon', -24, 24, 30, -16, 10, 7.5], ['apricot', 90, 10, 27, 18, 14, 6.4], ['plum', 94, 62, 22, 6, 8, 8.2], ['melon', -22, 72, 30, -30, 12, 6.9]]
      : [['watermelon', -46, 26, 28, -16, 16, 7.5], ['apricot', 106, 8, 24, 18, 22, 6.4], ['plum', 100, 42, 16, 6, 12, 8.2], ['melon', -22, 76, 25, -30, 18, 6.9]];
    heroChips.innerHTML = layout.filter(c => hasChip(c[0])).map(([id, x, y, w, rot, d, t], k) =>
      `<div class="chip__float" style="position:absolute;left:${x}%;top:${y}%;width:${w}%;--t:${t}s;--delay:${-k * 1.7}s">
         <img class="chip" src="a/chips/${id}.webp" alt="" style="--w:100%;--rot:${rot}deg;--d:${d}" decoding="async">
       </div>`).join('');
  }
  // falling chips inside each scene: [left %, start y vh, travel vh, width vw(desktop)/vw(mobile), rot, spin]
  const fallLayout = [
    [8, -30, 150, 9, 20, 160],
    [44, -55, 175, 6.5, -40, -220],
    [80, -20, 135, 8, 60, 120]
  ];
  $$('.scene').forEach(sc => {
    const id = sc.dataset.flavor, box = $('.scene__chips', sc);
    if (!box || !hasChip(id)) return;
    box.innerHTML = fallLayout.map(([x, y0, dy, w, rot, spin]) =>
      `<img class="fall" src="a/chips/${id}.webp" alt="" loading="lazy" decoding="async"
        style="--x:${x}%;--y0:${y0}vh;--dy:${dy}vh;--w:${MOBILE ? w * 2.1 : w}vw;--rot:${rot}deg;--spin:${spin}deg">`).join('');
  });

  /* ===== pointer parallax in the hero (desktop, motion allowed) ===== */
  const hero = $('.hero');
  if (hero && FINE && !REDUCED) {
    let raf = 0, mx = 0, my = 0;
    hero.addEventListener('pointermove', e => {
      const r = hero.getBoundingClientRect();
      mx = (e.clientX - r.left) / r.width * 2 - 1;
      my = (e.clientY - r.top) / r.height * 2 - 1;
      if (!raf) raf = requestAnimationFrame(() => { raf = 0; hero.style.setProperty('--mx', mx.toFixed(3)); hero.style.setProperty('--my', my.toFixed(3)); });
    });
  }

  /* ===== sunlight sway with scroll (bounded) ===== */
  const drift = $('.sun__drift');
  const swaySun = y => {
    if (!drift || REDUCED) return;
    drift.style.setProperty('--sx', (Math.cos(y / 1300) * 34 - 34).toFixed(1) + 'px');
    drift.style.setProperty('--sy', (Math.sin(y / 900) * 42).toFixed(1) + 'px');
  };

  /* ===== story ===== */
  const story = $('.story');
  const pin = $('.story__pin');
  const scenes = $$('.scene');
  const btns = $$('.switch__btn');
  const turn = $('.turn');
  const canvas = $('.turn__canvas');
  const jumpers = $$('[data-jump]');

  const setPressed = i => btns.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));

  const gsapOK = !!(window.gsap && window.ScrollTrigger);
  const PINNED = !REDUCED && gsapOK && !!canvas;

  if (!PINNED) {
    // static storybook: stacked scenes, buttons jump to anchors
    window.addEventListener('scroll', () => swaySun(scrollY), { passive: true });
    jumpers.forEach(b => b.addEventListener('click', e => {
      const k = +b.dataset.jump; const el = scenes[k]; if (!el) return;
      e.preventDefault();
      el.scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth', block: 'start' });
      setPressed(k);
    }));
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(es => es.forEach(en => {
        if (en.isIntersecting) setPressed(scenes.indexOf(en.target));
      }), { rootMargin: '-45% 0px -45% 0px' });
      scenes.forEach(s => io.observe(s));
    }
    return;
  }

  /* ---------- pinned mode ---------- */
  story.classList.add('is-pinned');
  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ ignoreMobileResize: true });

  let lenis = null;
  if (window.Lenis && FINE) {
    lenis = new Lenis({ lerp: 0.11, smoothWheel: true });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(t => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }

  /* --- turntable frames: progressive, coarse-to-fine, current flavour first --- */
  const seqDir = MOBILE ? 'a/seq_m' : 'a/seq';
  const seqCount = MOBILE ? ASSETS.seq_m : ASSETS.seq;
  const frames = CONFIG.flavors.map(f => new Array(seqCount[f.id] || 0).fill(null));
  const fallback = CONFIG.flavors.map(f => {
    if (!(ASSETS.front || []).includes(f.id)) return null;
    const im = new Image(); im.decoding = 'async'; im.src = `a/pouch/${f.id}_front.webp`;
    im.onload = () => { dirty = true; };
    return im;
  });
  let current = 0, dirty = true;

  const jobs = [];
  frames.forEach((arr, f) => {
    const n = arr.length; if (!n) return;
    const steps = [12, 6, 3, 1].map(v => Math.max(1, Math.round(v * n / 72)));
    const seen = new Set();
    steps.forEach((st, pass) => { for (let k = 0; k < n; k += st) if (!seen.has(k)) { seen.add(k); jobs.push({ f, k, pass }); } });
  });
  let active = 0, started = false;
  const pump = () => {
    while (active < 6 && jobs.length) {
      let bi = 0, bs = Infinity;
      for (let j = 0; j < jobs.length; j++) {
        const d = Math.abs(jobs[j].f - current);
        const s = jobs[j].pass + d * 2 + jobs[j].k / 1000;
        if (s < bs) { bs = s; bi = j; }
      }
      const { f, k } = jobs.splice(bi, 1)[0];
      active++;
      const im = new Image(); im.decoding = 'async';
      im.src = `${seqDir}/${CONFIG.flavors[f].id}/${String(k + 1).padStart(2, '0')}.webp`;
      const done = ok => { active--; if (ok) { frames[f][k] = im; dirty = true; } pump(); };
      (im.decode ? im.decode() : new Promise((res, rej) => { im.onload = res; im.onerror = rej; }))
        .then(() => done(true), () => done(false));
    }
  };
  const startLoading = () => { if (!started) { started = true; pump(); } };
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { startLoading(); io.disconnect(); } }, { rootMargin: '150% 0px 150% 0px' });
    window.addEventListener('load', () => io.observe(story), { once: true });
  } else window.addEventListener('load', startLoading, { once: true });

  /* --- canvas --- */
  const ctx = canvas.getContext('2d');
  let cw = 0, ch = 0;
  const sizeCanvas = () => {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const r = turn.getBoundingClientRect();
    const w = Math.round(turn.offsetWidth * dpr), h = Math.round(turn.offsetHeight * dpr);
    if (w && h && (w !== cw || h !== ch)) { cw = canvas.width = w; ch = canvas.height = h; dirty = true; }
    return r;
  };
  const pick = (f, k) => {
    const arr = frames[f]; const n = arr.length;
    if (n) {
      for (let d = 0; d <= n / 2; d++) {
        const a = arr[(k + d) % n]; if (a) return a;
        const b = arr[(k - d + n) % n]; if (b) return b;
      }
    }
    return fallback[f] && fallback[f].complete && fallback[f].naturalWidth ? fallback[f] : null;
  };
  let last = '';
  const draw = (f, k, next, mix) => {
    const key = `${f}|${k}|${next}|${mix.toFixed(3)}|${cw}`;
    if (key === last && !dirty) return;
    last = key; dirty = false;
    ctx.clearRect(0, 0, cw, ch);
    const a = pick(f, k);
    if (a) { ctx.globalAlpha = 1 - mix; ctx.drawImage(a, 0, 0, cw, ch); }
    if (mix > 0 && next != null) { const b = pick(next, 0); if (b) { ctx.globalAlpha = mix; ctx.drawImage(b, 0, 0, cw, ch); } }
    ctx.globalAlpha = 1;
  };

  /* --- scroll → scene state --- */
  const total = () => innerHeight * (MOBILE ? CONFIG.pinLength.mobile : CONFIG.pinLength.desktop);
  const st = ScrollTrigger.create({
    trigger: pin, pin: true, start: 'top top', end: () => '+=' + total(),
    anticipatePin: 1, invalidateOnRefresh: true,
    onRefresh: () => { sizeCanvas(); dirty = true; }
  });

  let approach = 0;
  ScrollTrigger.create({
    trigger: story, start: 'top bottom', end: 'top top',
    onUpdate: self => { approach = self.progress; },
    onLeave: () => { approach = 1; }, onEnterBack: self => { approach = self.progress; }
  });

  let shown = 0;
  const render = () => {
    const p = clamp(st.progress);
    const x = p * N;
    let i = Math.min(N - 1, Math.floor(x));
    let s = x - i;
    if (p >= 1) { i = N - 1; s = 1; }

    if (i !== current) { current = i; pump(); }
    if (i !== shown) {
      shown = i;
      setPressed(i);
      const fl = CONFIG.flavors[i];
      turn.setAttribute('aria-label', `Пакет Fruit Delice ${fl.from}, 50 г`);
      story.style.setProperty('--focus', fl.ink === '#FFF6E0' ? '#FFF6E0' : '#1E4602');
    }

    // floods, reveals, falling chips
    const a = st.progress > 0 ? 1 : approach;
    const floodOf = k => (k < i ? 1 : k > i ? 0 : k === 0 ? easeOut3(clamp(a / 0.8)) : easeOut3(clamp(s / 0.14)));
    scenes.forEach((el, k) => {
      const fl = floodOf(k);
      const visible = k === i || (k === i - 1 && floodOf(i) < 1);
      el.style.visibility = visible ? 'visible' : 'hidden';
      if (!visible) return;
      el.style.setProperty('--flood', (fl * 96).toFixed(2) + '%');
      const r = k < i ? 1 : k === 0 ? easeOutExpo(clamp((a - 0.45) / 0.5)) : easeOutExpo(clamp((s - 0.03) / 0.2));
      const rp = k < i ? 1 : k === 0 ? easeOut3(clamp((a - 0.35) / 0.6)) : easeOut3(clamp((s - 0.05) / 0.22));
      el.style.setProperty('--r', r.toFixed(4));
      el.style.setProperty('--rp', rp.toFixed(4));
      el.style.setProperty('--fall', (k < i ? 1 : k === 0 ? 0.25 * a + 0.75 * s : s).toFixed(4));
    });

    // turntable: hold front, one full turn, cross-fade into the next flavour at the seam
    const n = frames[i].length || 1;
    const rot = easeTurn(clamp((s - 0.28) / 0.64));
    const k = Math.round(rot * (n - 1));
    const mix = i < N - 1 ? clamp((s - 0.94) / 0.06) : 0;
    draw(i, k, i < N - 1 ? i + 1 : null, mix);
    const ang = (k / n) * Math.PI * 2;
    const sw = Math.abs(Math.cos(ang)) + 0.41 * Math.abs(Math.sin(ang));
    turn.style.setProperty('--sw', sw.toFixed(3));

    // first entrance: the pouch rises as the first flood starts
    const e = i === 0 ? easeOut3(clamp((a - 0.2) / 0.8)) : 1;
    turn.style.setProperty('--lift', ((1 - e) * 14).toFixed(2));
    turn.style.setProperty('--scale', (0.92 + 0.08 * e).toFixed(4));
    turn.style.setProperty('--o', (i === 0 ? clamp((a - 0.15) / 0.3) : 1).toFixed(3));
  };

  gsap.ticker.add(() => {
    render();
    swaySun(lenis ? lenis.scroll : scrollY);
  });
  window.addEventListener('resize', () => { sizeCanvas(); dirty = true; });
  sizeCanvas();

  /* --- jumps (flavour buttons + hero CTA) --- */
  const jumpTo = k => {
    const y = st.start + (st.end - st.start) * ((k + CONFIG.landing) / N);
    if (lenis) lenis.scrollTo(y, { duration: 1.6, easing: easeInOut });
    else window.scrollTo({ top: y, behavior: 'smooth' });
  };
  jumpers.forEach(b => b.addEventListener('click', e => { e.preventDefault(); jumpTo(+b.dataset.jump); }));
  $$('a[href="#buy"], a[href="#top"]').forEach(a => a.addEventListener('click', e => {
    if (!lenis) return;
    e.preventDefault();
    const t = a.getAttribute('href') === '#top' ? 0 : $('#buy');
    lenis.scrollTo(t, { duration: 1.4, easing: easeInOut });
  }));

  // keep layout correct after fonts / images settle
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => ScrollTrigger.refresh());
  window.addEventListener('load', () => ScrollTrigger.refresh(), { once: true });
})();
