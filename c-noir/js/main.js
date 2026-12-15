/* Fruit Delice, direction C "noir". Buy links and flavours live in CONFIG. */
const CONFIG = {
  buy: [
    { id: 'wb',   label: 'Wildberries',           url: '#buy', primary: true },   // PLACEHOLDER urls (brand.json → buy_links_PLACEHOLDER)
    { id: 'ozon', label: 'Ozon',                  url: '#buy', primary: true },
    { id: 'b2b',  label: 'Оптом и для магазинов', url: '#buy', primary: false }
  ],
  flavors: [
    { id: 'melon',      name: 'Дыня',    from: 'из дыни',     glow: '#FFB02E', line: 'Янтарный хруст, сладкий как июль' },
    { id: 'watermelon', name: 'Арбуз',   from: 'из арбуза',   glow: '#FF3D33', line: 'Сочное лето, сухой хруст' },
    { id: 'apricot',    name: 'Абрикос', from: 'из абрикоса', glow: '#FF7A1F', line: 'Солнечный хруст с кислинкой' },
    { id: 'plum',       name: 'Слива',   from: 'из сливы',    glow: '#B455D6', line: 'Глубокий вкус, тёмный хруст' }
  ],
  frames: 72
};

(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const html = document.documentElement;
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const MOBILE = matchMedia('(max-width: 760px)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const seg = (p, a, b) => clamp((p - a) / (b - a));
  const easeOut = t => 1 - Math.pow(1 - t, 3);
  const easeIO = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const F = Object.fromEntries(CONFIG.flavors.map(f => [f.id, f]));
  let flavor = 'melon';
  const listeners = [];
  window.FD = { get flavor() { return flavor; }, flavors: CONFIG.flavors, onFlavor: fn => listeners.push(fn) };

  /* ---------- cross-fading images ---------- */
  function xfade(box, src, alt) {
    const a = $('.xa', box), b = $('.xb', box);
    const token = (box._t = (box._t || 0) + 1);
    const im = new Image();
    im.onload = () => {
      if (box._t !== token) return;
      b.src = src; b.classList.add('on');
      setTimeout(() => {
        if (box._t !== token) return;
        a.removeAttribute('srcset'); a.src = src; if (alt) a.alt = alt;
        requestAnimationFrame(() => requestAnimationFrame(() => b.classList.remove('on')));
      }, RM ? 30 : 720);
    };
    im.src = src;
  }

  /* ---------- flavour dock, lineup, buy buttons ---------- */
  const dock = $('#dock'), lineup = $('#lineup');
  CONFIG.flavors.forEach(f => {
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.flavor = f.id; b.style.setProperty('--c', f.glow);
    b.innerHTML = `<i aria-hidden="true"></i>${f.name}`;
    b.setAttribute('aria-pressed', f.id === flavor);
    dock.append(b);
    const l = document.createElement('button');
    l.type = 'button'; l.dataset.flavor = f.id; l.setAttribute('aria-pressed', f.id === flavor);
    l.setAttribute('aria-label', f.name);
    l.innerHTML = `<img src="a/pouch/${f.id}_dark_m.webp" width="720" height="960" loading="lazy" alt="Пакет Fruit Delice ${f.from}">`;
    lineup.append(l);
  });
  const buy = $('#buyButtons');
  CONFIG.buy.forEach(b => {
    const a = document.createElement('a');
    a.className = 'btn ' + (b.primary ? 'btn--solid' : 'btn--line'); a.href = b.url; a.textContent = b.label; a.dataset.buy = b.id;
    buy.append(a);
  });
  document.addEventListener('click', e => {
    const b = e.target.closest('button[data-flavor]');
    if (b) setFlavor(b.dataset.flavor);
  });
  new IntersectionObserver(es => dock.classList.toggle('away', es[0].isIntersecting), { rootMargin: '0px 0px -60px 0px' }).observe($('.foot'));

  function setFlavor(id) {
    if (id === flavor || !F[id]) return;
    flavor = id; html.dataset.flavor = id;
    document.querySelectorAll('button[data-flavor]').forEach(b => b.setAttribute('aria-pressed', b.dataset.flavor === id));
    const f = F[id];
    xfade($('#heroPouch'), `a/pouch/${id}_dark${MOBILE ? '_m' : ''}.webp`, `Пакет фруктовых снеков Fruit Delice ${f.from}, 50 г`);
    xfade($('#macroImg'), `a/macro/${id}${MOBILE ? '_m' : ''}.webp`);
    xfade($('#holdStill'), `a/pouch/${id}_tilt.webp`);
    const line = $('#flavorLine'); line.textContent = f.line;
    turn.setFlavor(id);
    listeners.forEach(fn => fn(id));
  }

  /* ---------- smooth scroll (desktop, motion allowed) ---------- */
  let lenis = null;
  if (!RM && !MOBILE && window.Lenis) {
    lenis = new Lenis({ lerp: .11, wheelMultiplier: 1 });
    const raf = t => { lenis.raf(t); requestAnimationFrame(raf); };
    requestAnimationFrame(raf);
  }
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]'); if (!a) return;
    const t = a.getAttribute('href').length > 1 && $(a.getAttribute('href')); if (!t) return;
    e.preventDefault();
    if (lenis) lenis.scrollTo(t, { duration: 1.4 }); else t.scrollIntoView({ behavior: RM ? 'auto' : 'smooth' });
    if (a.classList.contains('skip')) { t.setAttribute('tabindex', '-1'); t.focus({ preventScroll: true }); }
  });

  /* ---------- the turntable: 360° scrub → tear → chip burst ---------- */
  const turn = (() => {
    const sec = $('#turn'), pin = $('.turn-pin'), cv = $('#turnCanvas'), ctx = cv.getContext('2d');
    const claims = [...document.querySelectorAll('.claim')].map(el => ({ el, a: +el.dataset.from, b: +el.dataset.to }));
    const line = $('#flavorLine');
    const STEP = MOBILE ? 2 : 1;                      // mobile loads every 2nd frame
    const N = CONFIG.frames, TEAR = .158;             // tear line, fraction of the frame height
    const seqs = {}, atlases = {};
    const proc = document.createElement('canvas'), pctx = proc.getContext('2d');
    const tmp = document.createElement('canvas'), tctx = tmp.getContext('2d');
    let procKey = '', W = 0, H = 0, dpr = 1, p = RM ? .97 : 0, target = 0, active = false, dirty = true, cur = flavor, fadeIn = 1;

    // deterministic chip particles
    let s = 20261215; const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
    const parts = Array.from({ length: MOBILE ? 24 : 42 }, (_, i) => {
      const z = .45 + Math.pow(rnd(), 1.5) * 1.55;
      return { a: -Math.PI * (-.06 + 1.12 * rnd()), d: .3 + rnd() * .75, z, k: i % 3, delay: rnd() * .32, r0: rnd() * 6.28, spin: (rnd() - .5) * 5,
               f0: rnd() * 6.28, fs: 1.5 + rnd() * 3, ph: rnd() * 6.28, blur: z > 1.45 || z < .62, ox: (rnd() - .5) * .22 };
    }).sort((a, b) => a.z - b.z);

    function loadSeq(id) {
      if (seqs[id]) return seqs[id];
      const q = seqs[id] = { imgs: new Array(N).fill(null), started: true };
      const order = [];
      for (let i = 0; i < N; i += 8) order.push(i);
      for (let i = 0; i < N; i += STEP) if (i % 8) order.push(i);
      let k = 0;
      const next = () => {
        if (k >= order.length) return;
        const i = order[k++], im = new Image();
        im.decoding = 'async';
        im.onload = () => { q.imgs[i] = im; if (id === cur) { procKey = ''; dirty = true; } next(); };
        im.onerror = next;
        im.src = `a/seq/${id}/${String(i + 1).padStart(4, '0')}.webp`;
      };
      for (let c = 0; c < 4; c++) next();
      const at = new Image(); at.onload = () => { atlases[id] = at; dirty = true; }; at.src = `a/chips/${id}.webp`;
      return q;
    }
    function frameFor(id, i) {
      const q = seqs[id]; if (!q) return null;
      for (let d = 0; d < N / 2; d++) {
        const a = q.imgs[(i + d) % N] ; if (a) return [a, (i + d) % N];
        const b = q.imgs[(i - d + N) % N]; if (b) return [b, (i - d + N) % N];
      }
      return null;
    }
    // frame → moody grade + rim light in the flavour colour (edge bands cut from the frame's own alpha)
    function grade(img, key, color) {
      if (key === procKey) return;
      const w = img.naturalWidth, h = img.naturalHeight;
      if (proc.width !== w) { proc.width = tmp.width = w; proc.height = tmp.height = h; }
      pctx.globalCompositeOperation = 'source-over'; pctx.clearRect(0, 0, w, h); pctx.drawImage(img, 0, 0);
      pctx.globalCompositeOperation = 'source-atop';
      const g = pctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(10,8,7,.10)'); g.addColorStop(1, 'rgba(10,8,7,.42)');
      pctx.fillStyle = g; pctx.fillRect(0, 0, w, h);
      for (const [dx, al] of [[14, .30], [-14, .30], [5, .55], [-5, .55]]) {
        tctx.globalCompositeOperation = 'source-over'; tctx.clearRect(0, 0, w, h); tctx.drawImage(img, 0, 0);
        tctx.globalCompositeOperation = 'source-in'; tctx.fillStyle = color; tctx.fillRect(0, 0, w, h);
        tctx.globalCompositeOperation = 'destination-out'; tctx.drawImage(img, dx, 0);
        pctx.globalCompositeOperation = 'lighter'; pctx.globalAlpha = al; pctx.drawImage(tmp, 0, 0); pctx.globalAlpha = 1;
      }
      // keep the rim inside the silhouette
      pctx.globalCompositeOperation = 'destination-in'; pctx.drawImage(img, 0, 0);
      procKey = key;
    }

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, MOBILE ? 1.75 : 2);
      W = pin.clientWidth; H = pin.clientHeight;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); dirty = true;
    }

    function draw(time) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      const f = F[cur], t = RM ? 0 : time / 1000;
      const rot = seg(p, 0, .62), open = seg(p, .64, .73), burst = seg(p, .66, 1), sink = easeIO(seg(p, .68, .9));
      const idx = Math.round(rot * N) % N;
      const fh = Math.min(H * (MOBILE ? .6 : .78), W * 1.3) * (1 - .1 * sink) * (1 + .035 * Math.sin(Math.PI * seg(p, .6, .7)));
      const fw = fh * .75, cx = W / 2, cy = H * (MOBILE ? .53 : .52) + sink * H * (MOBILE ? .3 : .36);
      const x0 = cx - fw / 2, y0 = cy - fh / 2;
      const mouthX = cx, mouthY = y0 + fh * (TEAR + .01);

      // turntable ring
      const ringA = (1 - seg(p, .6, .68)) * .9;
      if (ringA > 0) {
        const ry = y0 + fh * .915, rx = fw * .62, rr = rx * .16;
        ctx.save(); ctx.globalAlpha = ringA; ctx.lineWidth = 1;
        ctx.strokeStyle = 'rgba(255,246,224,.16)'; ctx.beginPath(); ctx.ellipse(cx, ry, rx, rr, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = f.glow; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(cx, ry, rx, rr, 0, Math.PI / 2, Math.PI / 2 + Math.max(.02, rot) * Math.PI * 2); ctx.stroke();
        ctx.restore();
      }

      const at = atlases[cur];
      const chip = (q) => {
        if (!at || burst <= 0) return;
        const tt = clamp((burst - q.delay) / .62); if (tt <= 0) return;
        const e = easeOut(tt), R = Math.hypot(W, H) * .52, zz = Math.pow(q.z, .7);
        const drift = RM ? 0 : 1;
        const x = mouthX + q.ox * fw * (1 - e) + Math.cos(q.a) * q.d * R * e * zz * (MOBILE ? .8 : 1) + Math.sin(t * .35 + q.ph) * 9 * q.z * drift;
        const y = mouthY + Math.sin(q.a) * q.d * R * e * zz * .78 + e * e * H * .05 - sink * H * .0 + Math.cos(t * .28 + q.ph) * 11 * q.z * drift - sink * 0;
        const size = Math.min(W, H) * (MOBILE ? .25 : .19) * (.3 + .7 * e) * q.z;
        const flip = .4 + .6 * Math.abs(Math.cos(q.f0 + e * q.fs + t * .22 * drift));
        ctx.save(); ctx.translate(x, y); ctx.rotate(q.r0 + q.spin * e + Math.sin(t * .2 + q.ph) * .18 * drift); ctx.scale(1, flip);
        ctx.globalAlpha = clamp(tt * 7) * (q.z < .62 ? .7 : 1);
        ctx.drawImage(at, q.k * 320, q.blur ? 320 : 0, 320, 320, -size / 2, -size / 2, size, size);
        ctx.restore();
      };
      for (const q of parts) if (q.z < 1) chip(q);

      const fr = frameFor(cur, idx - (idx % STEP));
      if (fr) {
        grade(fr[0], cur + fr[1], f.glow);
        const iw = proc.width, ih = proc.height, ty = TEAR;
        ctx.save(); ctx.globalAlpha = fadeIn;
        if (open <= 0) ctx.drawImage(proc, x0, y0, fw, fh);
        else {
          ctx.drawImage(proc, 0, ih * ty, iw, ih * (1 - ty), x0, y0 + fh * ty, fw, fh * (1 - ty));
          // light in the open mouth
          ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(mouthX, mouthY); ctx.scale(1, .42);
          const gr = ctx.createRadialGradient(0, 0, 0, 0, 0, fw * .42); gr.addColorStop(0, 'rgba(255,246,224,.95)'); gr.addColorStop(.25, f.glow); gr.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.globalAlpha = fadeIn * Math.min(1, open * 1.6) * (.75 - .25 * burst); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, fw * .42, 0, 6.3); ctx.fill(); ctx.restore();
          // torn-off top strip flies away
          const o = easeOut(open), o2 = seg(p, .64, .86);
          if (o2 < 1) {
            ctx.save(); ctx.globalAlpha = fadeIn * (1 - o2 * o2);
            ctx.translate(cx + fw * .27, y0 + fh * ty); ctx.rotate(.9 * easeOut(o2)); ctx.translate(fw * .1 * o2, -fh * .3 * easeOut(o2));
            ctx.drawImage(proc, 0, 0, iw, ih * ty, -fw * .77, -fh * ty, fw, fh * ty);
            ctx.restore();
          }
        }
        ctx.restore();
      }
      for (const q of parts) if (q.z >= 1) chip(q);

      // DOM layers
      pin.style.setProperty('--glow', (.55 + .45 * Math.max(Math.sin(rot * Math.PI), open)).toFixed(3));
      if (!RM) {
        for (const c of claims) { const o = Math.min(seg(p, c.a, c.a + .035), 1 - seg(p, c.b - .035, c.b)); c.el.style.setProperty('--o', o.toFixed(3)); }
        line.style.setProperty('--o', seg(p, .8, .9).toFixed(3));
      }
    }

    function tick(time) {
      if (!active) return;
      if (!RM) {
        const r = sec.getBoundingClientRect();
        target = clamp(-r.top / (r.height - innerHeight)) / .95;
        target = clamp(target);
        const d = target - p; if (Math.abs(d) > .0002) { p += d * (lenis ? .5 : .16); dirty = true; }
        if (p > .66) dirty = true;                    // chips keep drifting in slow motion
      }
      if (fadeIn < 1) { fadeIn = Math.min(1, fadeIn + .06); dirty = true; }
      if (dirty) { dirty = false; draw(time); }
      requestAnimationFrame(tick);
    }

    resize(); addEventListener('resize', resize);
    new IntersectionObserver(es => {
      const on = es[0].isIntersecting;
      if (on && !seqs[cur]) loadSeq(cur);
      if (on && !active) { active = true; requestAnimationFrame(tick); } else if (!on) active = false;
    }, { rootMargin: '60% 0px 60% 0px' }).observe(sec);
    // warm the sequence once the first screen has settled
    const warm = () => loadSeq(cur);
    if (document.readyState === 'complete') setTimeout(warm, 600); else addEventListener('load', () => setTimeout(warm, 600));

    return { setFlavor(id) { cur = id; loadSeq(id); procKey = ''; fadeIn = RM ? 1 : .25; dirty = true; } };
  })();

  // deep link: ?f=plum opens the page in that flavour
  const want = new URLSearchParams(location.search).get('f');
  if (want && F[want]) setFlavor(want);

  /* ---------- interactive pouch (desktop only, lazy) ---------- */
  const stage = $('#holdStage');
  if (!RM && !MOBILE && matchMedia('(pointer: fine)').matches) {
    const io = new IntersectionObserver(es => {
      if (!es[0].isIntersecting) return; io.disconnect();
      import('./hold.js').then(m => m.init(stage, window.FD, () => { stage.classList.add('live'); $('#holdHint').hidden = false; })).catch(() => {});
    }, { rootMargin: '40% 0px' });
    io.observe(stage);
  }
})();
