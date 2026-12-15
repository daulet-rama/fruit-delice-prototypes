/* Fruit Delice, direction C "noir". Buy links and flavours live in CONFIG. */
const CONFIG = {
  buy: [
    { id: 'wb',   label: 'Wildberries',           url: '#buy', primary: true },   // PLACEHOLDER urls (brand.json → buy_links_PLACEHOLDER)
    { id: 'ozon', label: 'Ozon',                  url: '#buy', primary: true },
    { id: 'b2b',  label: 'Оптом и для магазинов', url: '#buy', primary: false }
  ],
  flavors: [
    { id: 'melon',      name: 'Дыня',    from: 'из дыни',     glow: '#FFB02E', chip: '#FFD27A', line: 'Янтарный хруст, сладкий как июль' },
    { id: 'watermelon', name: 'Арбуз',   from: 'из арбуза',   glow: '#FF3D33', chip: '#FF7A6B', line: 'Сочное лето, сухой хруст' },
    { id: 'apricot',    name: 'Абрикос', from: 'из абрикоса', glow: '#FF7A1F', chip: '#FFB060', line: 'Солнечный хруст с кислинкой' },
    { id: 'plum',       name: 'Слива',   from: 'из сливы',    glow: '#B455D6', chip: '#F59A52', line: 'Глубокий вкус, тёмный хруст' }
  ],
  frames: 72
};

(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const html = document.documentElement;
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const COMPACT_Q = '(max-width: 760px), (max-width: 1024px) and (orientation: portrait)';   // stacked layout: phones + portrait tablets
  const MOBILE = matchMedia(COMPACT_Q).matches;
  const SMALL = matchMedia('(max-width: 760px)').matches;        // phones: lighter images, every 2nd turntable frame
  const FINE = matchMedia('(pointer: fine)').matches;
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
  // the dock steps aside for the closing band (the lineup there is the switcher) and, on touch layouts, while reading down
  let atBuy = false, downHide = false;
  const dockSync = () => dock.classList.toggle('away', atBuy || downHide);
  new IntersectionObserver(es => { atBuy = es[0].isIntersecting; dockSync(); }, { rootMargin: '0px 0px -12% 0px' }).observe($('#buy'));
  if (MOBILE) {
    let ly = scrollY, acc = 0;
    addEventListener('scroll', () => {
      const y = scrollY, d = y - ly; ly = y;
      acc = (d > 0) === (acc > 0) ? acc + d : d;
      if (y < innerHeight * .5) downHide = false; else if (acc > 24) downHide = true; else if (acc < -24) downHide = false;
      dockSync();
    }, { passive: true });
  }

  function setFlavor(id) {
    if (id === flavor || !F[id]) return;
    flavor = id; html.dataset.flavor = id;
    document.querySelectorAll('button[data-flavor]').forEach(b => b.setAttribute('aria-pressed', b.dataset.flavor === id));
    const f = F[id];
    xfade($('#heroPouch'), `a/pouch/${id}_dark${SMALL ? '_m' : ''}.webp`, `Пакет фруктовых снеков Fruit Delice ${f.from}, 50 г`);
    xfade($('#macroImg'), `a/macro/${id}${SMALL ? '_m' : ''}.webp`);
    xfade($('#holdStill'), `a/pouch/${id}_tilt.webp`);
    const line = $('#flavorLine'); line.textContent = f.line;
    turn.setFlavor(id);
    listeners.forEach(fn => fn(id));
  }

  /* ---------- smooth scroll (desktop, motion allowed) ---------- */
  let lenis = null;
  if (!RM && !MOBILE && FINE && window.Lenis) {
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
    const STEP = SMALL ? 2 : 1, DIR = SMALL ? 'seqm' : 'seq';   // phones: 540x720, every 2nd frame; otherwise 810x1080
    const N = CONFIG.frames, TEAR = .162;                       // tear line, fraction of the frame height
    const CELL = 256, COLS = 6;                                 // chip atlas: 4 chips x 3 view angles, sharp rows then blurred rows
    const seqs = {}, atlases = {};
    let W = 0, H = 0, dpr = 1, p = RM ? .97 : 0, target = 0, active = false, dirty = true, cur = flavor, fadeIn = 1;

    let s = 20261215; const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
    // chips
    const parts = Array.from({ length: SMALL ? 24 : 42 }, (_, i) => {
      const z = .45 + Math.pow(rnd(), 1.5) * 1.55;
      return { a: -Math.PI * (-.06 + 1.12 * rnd()), d: .3 + rnd() * .75, z, k: i % 4, v: [0, 1, 1, 2, 0, 1, 2, 1, 0, 1, 2][i % 11], delay: rnd() * .32, r0: rnd() * 6.28, spin: (rnd() - .5) * 5,
               f0: rnd() * 6.28, fs: 2 + rnd() * 4, ph: rnd() * 6.28, blur: z > 1.45 || z < .62, ox: (rnd() - .5) * .22 };
    }).sort((a, b) => a.z - b.z);
    // one torn edge shared by the strip and the body (unit frame coords; the pouch spans x .19 to .81)
    const jag = [];
    for (let i = 0, n = 34; i <= n; i++) {
      const u = .13 + .74 * (i + (i && i < n ? (rnd() - .5) * .7 : 0)) / n;
      jag.push([u, TEAR + (i % 2 ? 1 : -1) * (.0022 + rnd() * .0042) + (u - .5) * -.016 + Math.sin(u * 9) * .003]);
    }
    // crumbs knocked loose by the tear
    const crumbs = Array.from({ length: SMALL ? 22 : 40 }, () => ({ a: -Math.PI * (.12 + .76 * rnd()), v: .1 + rnd() * .42, s: .8 + rnd() * 2.4, d: rnd() * .3, ox: (rnd() - .5) * .5, r: rnd() * 3 }));

    function loadSeq(id) {
      if (seqs[id]) return seqs[id];
      const q = seqs[id] = { imgs: new Array(N).fill(null) };
      const order = [];
      for (let i = 0; i < N; i += 8) order.push(i);
      for (let i = 0; i < N; i += STEP) if (i % 8) order.push(i);
      if (RM) order.length = 1;                     // reduced motion shows one composed still: only the front frame is needed
      let k = 0;
      const next = () => {
        if (k >= order.length) return;
        const i = order[k++], im = new Image();
        im.decoding = 'async';
        im.onload = () => { q.imgs[i] = im; if (id === cur) dirty = true; next(); };
        im.onerror = next;
        im.src = `a/${DIR}/${id}/${String(i + 1).padStart(4, '0')}.webp`;
      };
      for (let c = 0; c < 4; c++) next();
      const at = new Image(); at.onload = () => { atlases[id] = at; dirty = true; }; at.src = `a/chips/${id}.webp`;
      return q;
    }
    function frameFor(id, i) {
      const q = seqs[id]; if (!q) return null;
      i = ((i % N) + N) % N;
      for (let d = 0; d < N / 2; d++) {
        const a = q.imgs[(i + d) % N]; if (a) return [a, (i + d) % N];
        const b = q.imgs[(i - d + N) % N]; if (b) return [b, (i - d + N) % N];
      }
      return null;
    }

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, SMALL ? 1.75 : 2);
      W = pin.clientWidth; H = pin.clientHeight;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); dirty = true;
    }
    // clip to the strip above (top = true) or the body below the torn edge
    function tearClip(x0, y0, fw, fh, top) {
      ctx.beginPath();
      const ye = top ? y0 - 2 : y0 + fh + 2;
      ctx.moveTo(x0, ye); ctx.lineTo(x0, y0 + fh * jag[0][1]);
      for (const [u, v] of jag) ctx.lineTo(x0 + fw * u, y0 + fh * v);
      ctx.lineTo(x0 + fw, y0 + fh * jag[jag.length - 1][1]); ctx.lineTo(x0 + fw, ye); ctx.closePath(); ctx.clip();
    }
    function light(x, y, r, sy, a, col) {
      if (a <= 0) return;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(x, y); ctx.scale(1, sy);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, 'rgba(255,246,224,.95)'); g.addColorStop(.28, col); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = Math.min(1, a); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.3); ctx.fill(); ctx.restore();
    }

    function draw(time) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      const f = F[cur], t = RM ? 0 : time / 1000, drift = RM ? 0 : 1;
      const rot = seg(p, 0, .62), open = seg(p, .64, .73), burst = seg(p, .66, 1), sink = easeIO(seg(p, .68, .9));
      const idx = Math.round(rot * N) % N;
      const fh = Math.min(H * (MOBILE ? .6 : .78), W * 1.3) * (1 - .1 * sink) * (1 + .035 * Math.sin(Math.PI * seg(p, .6, .7)));
      const fw = fh * .75, cx = W / 2, cy = H * (MOBILE ? .53 : .52) + sink * H * .3;
      const x0 = cx - fw / 2, y0 = cy - fh / 2;
      const mouthX = cx, mouthY = y0 + fh * (TEAR + .012);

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
      const sprite = (q, i, size) => ctx.drawImage(at, (i % COLS) * CELL, (Math.floor(i / COLS) + (q.blur ? 2 : 0)) * CELL, CELL, CELL, -size / 2, -size / 2, size, size);
      const chip = (q) => {
        if (!at || burst <= 0) return;
        const tt = clamp((burst - q.delay) / .62); if (tt <= 0) return;
        const e = easeOut(tt), R = Math.hypot(W, H) * .52, zz = Math.pow(q.z, .7);
        const x = mouthX + q.ox * fw * (1 - e) + Math.cos(q.a) * q.d * R * e * zz * (MOBILE ? .8 : 1) + Math.sin(t * .35 + q.ph) * 9 * q.z * drift;
        const y = mouthY + Math.sin(q.a) * q.d * R * e * zz * .78 + e * e * H * .05 + Math.cos(t * .28 + q.ph) * 11 * q.z * drift;
        const size = Math.min(W, H) * (SMALL ? .28 : .2) * (.3 + .7 * e) * q.z;   // cell incl. its 20 px margin
        // tumble: every particle is one of 12 rendered sprites (4 chips x top / 45° / edge-on view); it rocks around that view
        // with foreshortening on both axes and a little shear, so it never reads as a flat card
        const phi = q.f0 + e * q.fs + t * .2 * drift;
        const sy = q.v === 2 ? 1 + .12 * Math.sin(phi) : q.v === 1 ? .98 + .2 * Math.sin(phi) : .74 + .26 * Math.cos(phi);
        const sx = 1 - .1 * (.5 + .5 * Math.sin(phi * .7 + q.ph));
        ctx.save(); ctx.translate(x, y); ctx.rotate(q.r0 + q.spin * e + Math.sin(t * .2 + q.ph) * .18 * drift);
        ctx.transform(sx, 0, Math.sin(phi * .6 + q.ph) * .16, sy, 0, 0);
        ctx.globalAlpha = clamp(tt * 7) * (q.z < .62 ? .7 : 1);
        sprite(q, q.k * 3 + q.v, size);
        ctx.restore();
      };
      for (const q of parts) if (q.z < 1) chip(q);

      const fr = frameFor(cur, idx - (idx % STEP));
      if (fr) {
        const img = fr[0];
        if (open <= 0) { ctx.globalAlpha = fadeIn; ctx.drawImage(img, x0, y0, fw, fh); ctx.globalAlpha = 1; }
        else {
          const flash = Math.sin(Math.PI * seg(open, 0, .6));
          light(mouthX, mouthY, fw * .8, .6, fadeIn * (flash * .8 + Math.min(1, open * 1.6) * .25), f.glow);            // light escaping behind the pack
          // body: squash on the rip, then settle
          const sq = 1 - .03 * Math.sin(Math.PI * seg(open, 0, .3)) + .012 * Math.sin(Math.PI * 2 * seg(open, .3, .9)) * (1 - seg(open, .3, .9));
          const by = y0 + fh * .93;
          ctx.save(); ctx.globalAlpha = fadeIn; ctx.translate(cx, by); ctx.scale(2 - sq, sq); ctx.translate(-cx, -by);
          ctx.save(); tearClip(x0, y0, fw, fh, false); ctx.drawImage(img, x0, y0, fw, fh); ctx.restore();
          // torn film edge catches the light
          ctx.beginPath(); jag.forEach(([u, v], i) => { if (u > .225 && u < .775) ctx[i && jag[i - 1][0] > .225 ? 'lineTo' : 'moveTo'](x0 + fw * u, y0 + fh * v); });
          ctx.strokeStyle = 'rgba(255,246,224,.55)'; ctx.lineWidth = Math.max(1, fh * .0016); ctx.lineJoin = 'round'; ctx.stroke();
          ctx.restore();
          light(mouthX, mouthY, fw * .42, .42, fadeIn * (Math.min(1, open * 1.6) * (.7 - .25 * burst) + flash * .3), f.glow);  // glow in the open mouth
          // the strip peels from the right (hinged at the left seal), then lets go
          const o2 = seg(p, .69, .83);
          if (o2 < 1) {
            const h = easeOut(seg(open, 0, .65)), oe = easeOut(o2), hx = x0 + fw * .2, hy = y0 + fh * TEAR;
            ctx.save(); ctx.globalAlpha = fadeIn * (1 - o2 * o2);
            ctx.translate(hx - fw * .34 * oe, hy - fh * .36 * oe); ctx.rotate(-.4 * h - 1.3 * oe); ctx.translate(-hx, -hy);
            tearClip(x0, y0, fw, fh, true); ctx.drawImage(img, x0, y0, fw, fh);
            ctx.restore();
          }
          // crumbs
          const tc = seg(p, .65, .82);
          if (tc > 0 && tc < 1) {
            ctx.fillStyle = f.chip;
            for (const c of crumbs) {
              const k = clamp((tc - c.d) / (1 - c.d)); if (k <= 0 || k >= 1) continue;
              const e = easeOut(k);
              ctx.globalAlpha = (1 - k) * Math.min(1, k * 10) * .9;
              ctx.save(); ctx.translate(mouthX + c.ox * fw * .55 + Math.cos(c.a) * c.v * fh * e, mouthY + Math.sin(c.a) * c.v * fh * e + k * k * fh * .2); ctx.rotate(c.r + k * 5);
              const sz = c.s * (MOBILE ? 1 : 1.3); ctx.fillRect(-sz, -sz * .6, sz * 2, sz * 1.2); ctx.restore();
            }
            ctx.globalAlpha = 1;
          }
        }
      }
      for (const q of parts) if (q.z >= 1) chip(q);

      // DOM layers
      pin.style.setProperty('--glow', (.5 + .5 * Math.max(Math.sin(rot * Math.PI), open)).toFixed(3));
      if (!RM) {
        for (const c of claims) { const o = Math.min(seg(p, c.a, c.a + .035), 1 - seg(p, c.b - .035, c.b)); c.el.style.setProperty('--o', o.toFixed(3)); }
        line.style.setProperty('--o', seg(p, .8, .9).toFixed(3));
      }
    }

    function tick(time) {
      if (!active) return;
      const r = sec.getBoundingClientRect(), onScreen = r.bottom > 0 && r.top < innerHeight;
      if (!RM) {
        target = clamp(clamp(-r.top / (r.height - innerHeight)) / .95);
        const d = target - p; if (Math.abs(d) > .0002) { p += d * (lenis ? .5 : .16); dirty = true; }
        if (p > .66 && onScreen) dirty = true;        // chips keep drifting in slow motion, only while the pin is on screen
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

    return { N, STEP, frame: frameFor, load: () => loadSeq(cur), setFlavor(id) { cur = id; loadSeq(id); fadeIn = RM ? 1 : .25; dirty = true; } };
  })();

  // deep link: ?f=plum opens the page in that flavour
  const want = new URLSearchParams(location.search).get('f');
  if (want && F[want]) setFlavor(want);

  /* ---------- «Возьмите в руки»: three.js pouch (mouse), turntable frames under the finger (touch), still (reduced motion) ---------- */
  const stage = $('#holdStage'), hint = $('#holdHint');
  const whenNear = fn => { const io = new IntersectionObserver(es => { if (es[0].isIntersecting) { io.disconnect(); fn(); } }, { rootMargin: '40% 0px' }); io.observe(stage); };
  if (!RM && !MOBILE && FINE) {
    whenNear(() => import('./hold.js').then(m => m.init(stage, window.FD, () => { stage.classList.add('live'); hint.hidden = false; })).catch(() => {}));
  } else if (!RM) {
    whenNear(() => {
      turn.load();
      const cv = document.createElement('canvas'), ctx = cv.getContext('2d');
      cv.className = 'scrub'; cv.setAttribute('aria-hidden', 'true'); stage.append(cv);
      const N = turn.N;
      let ang = N - 4, vel = 0, drag = false, lx = 0, idle = 1, vis = false, run = false, key = '', last = 0;
      const size = () => { const d = Math.min(devicePixelRatio || 1, 2); cv.width = Math.round(stage.clientWidth * d); cv.height = Math.round(stage.clientHeight * d); key = ''; };
      size(); new ResizeObserver(size).observe(stage);
      cv.addEventListener('pointerdown', e => { drag = true; lx = e.clientX; vel = 0; idle = 0; cv.setPointerCapture(e.pointerId); });
      cv.addEventListener('pointermove', e => { if (!drag) return; const d = (e.clientX - lx) * N / (stage.clientWidth * 1.5); lx = e.clientX; vel = d; ang += d; });
      const up = () => { drag = false; };
      cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
      function loop(t) {
        if (!vis) { run = false; return; }
        const dt = Math.min(.05, (t - last) / 1000 || .016); last = t;
        if (!drag) { ang += vel; vel *= .93; idle = Math.min(1, idle + dt * .3); ang += dt * 4 * idle * idle; }
        const i = ((Math.round(ang) % N) + N) % N, fr = turn.frame(window.FD.flavor, i - (i % turn.STEP));
        if (fr) {
          const k = window.FD.flavor + fr[1] + '/' + cv.width;
          if (k !== key) { key = k; ctx.clearRect(0, 0, cv.width, cv.height); ctx.drawImage(fr[0], 0, 0, cv.width, cv.height); if (!stage.classList.contains('live')) { stage.classList.add('live'); hint.hidden = false; } }
        }
        requestAnimationFrame(loop);
      }
      new IntersectionObserver(es => { vis = es[0].isIntersecting; if (vis && !run) { run = true; requestAnimationFrame(loop); } }).observe(stage);
    });
  }
})();
