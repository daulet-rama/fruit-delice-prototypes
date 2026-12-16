/* Fruit Delice — «Лето хрустит» (a-leto-pro) — ENGINE: the pinned picture book.
   One sun, one pack, one book: the wall canvas (plate, margin, gutter, pools, flood), the leaf light (two depths + flecks),
   the turning pack with its cast shadow, snap, time-based cuts, intro, idle, lean, crunch.
   The DOM choreography of names, lines, prints, heaps and the finale lives in js/pages.js and listens to window.FDBook. */
(() => {
  'use strict';

  /* ===== CONFIG: book constants (the judge kit reads them here). Buy links live in js/config.js (window.FD_CONFIG). ===== */
  const CONFIG = {
    // timeline in page units: the title page turns into spread 1 at E0, every spread lasts D (edge-on to edge-on), the last page FIN
    E0: 0.40, D: 1.40, FIN: 1.00,
    E: [0.40, 1.80, 3.20, 4.60, 6.00],                 // edge-on moments = flood emitters
    REST: [0, 1.10, 2.50, 3.90, 5.30, 6.85],           // title, Дыня, Арбуз, Абрикос, Слива, last page
    U: 7.00,
    FLOOD: { lead: 0.04, len: 0.35 },                  // flood i runs E[i]-lead .. E[i]-lead+len
    unit: { desktop: 0.74, phone: 0.62 },              // scroll length of one unit, in viewport heights
    flavors: ['melon', 'watermelon', 'apricot', 'plum'],
    cream: '#FFF6E0',
    // one sun for every shadow: screen_vector = where shadows fall (+x right, +y down); pack offset/blur in pack heights
    sun: { vector: [0.80, 0.60], packOffset: [0.09, 0.05], packBlur: 0.012, heroDeg: 20, landDeg: 15,
           h: { lie: 4, heap: 6, print: 9, pack: 0.12, air: 36 } },
    // light per page: wall, shade (multiply ink), group opacity, fleck colour + strength, near-map species, text pool, ink, deep
    // `sun` = how much of the leaf shade a sun pool lifts (default 1). Green type never sits on a leaf shadow (R4b): the pools
    // are near-full everywhere, and they keep the page's 22-38 % of shade by being cut close to the lines of type (holesOf)
    light: [
      { id: 'paper',      wall: '#FFF6E0', shade: '#A28C9F', o: 0.74, fleck: '#FFFFFF', fo: 0.85, near: 'near_paper',      pool: 'sun',   ink: '#1E4602', deep: '#5E5670', lift: 0.0, sun: 0.94, sunM: 0.94 },
      { id: 'melon',      wall: '#F2A622', shade: '#A45500', o: 0.80, fleck: '#FFF2C9', fo: 0.80, near: 'near_melon',      pool: 'sun',   ink: '#1E4602', deep: '#A45500', lift: 0.10 },
      { id: 'watermelon', wall: '#E3342C', shade: '#9E0608', o: 0.82, fleck: '#FFF4E6', fo: 0.70, foM: 0.82, near: 'near_watermelon', pool: 'shade', ink: '#FFF6E0', deep: '#9E0608', lift: 0.0, far: 0.55 },
      { id: 'apricot',    wall: '#F07423', shade: '#A82E00', o: 0.80, fleck: '#FFD9A0', fo: 0.85, near: 'near_apricot',    pool: 'sun',   ink: '#143404', deep: '#A82E00', lift: 0.22, far: 0.76, pose: [0, 0, 0, 0, 1.16], poseM: [0, 0, 0, 0, 1.08] },
      { id: 'plum',       wall: '#7B3279', shade: '#45103F', o: 0.84, fleck: '#FFD3B0', fo: 0.62, foM: 0.76, near: 'near_plum',       pool: 'shade', ink: '#FFF6E0', deep: '#45103F', lift: 0.0, poolA: 0.14, far: 0.08, pose: [3, 0, 0, 0, 1] },
      { id: 'paper',      wall: '#FFF6E0', shade: '#A28C9F', o: 0.74, fleck: '#FFFFFF', fo: 0.85, near: 'near_paper',      pool: 'sun',   ink: '#1E4602', deep: '#5E5670', lift: 0.0, sun: 0.94, sunM: 0.94 , pose: [-4, 7, 0, 0, 1.3], poseM: [0, 3, 0, 0, 1.45] }
    ],
    // `pose` / `poseM` (optional, per page; M = phones): [dx %, dy %, flipX, flipY, scale about the sun corner] of the species branch, to keep its shade on the open wall and inside 22-38 %
    farOpacity: 0.55,                                  // the soft canopy; the two dark plates carry a lighter one (`far`), so shade stays under 38 % of the page
    shadePool: 0.52,                                   // alpha of the deep pool behind cream type
    spine: ['l', 'l', 'r', 'l', 'r', 'r'],             // recto pages have the spine on the left, verso on the right
    gutter: { w: 0.07, a: 0.12 },
    cutMs: 850, snap: { idle: 90, min: 0.35, max: 0.7, back: 0.12 },
    introMs: 1500
  };

  const A = window.FD_ASSETS || {};
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const sstep = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const easeOut3 = t => 1 - Math.pow(1 - t, 3);
  const easeIn3 = t => t * t * t;
  const easeIn2 = t => t * t;
  const easeInOut = t => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  const backOut = (t, s = 1.4) => 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2);
  const hex = h => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const mix = (a, b, k) => { const x = hex(a), y = hex(b); return [0, 1, 2].map(i => Math.round(lerp(x[i], y[i], k))); };
  const rgb = (c, a) => a == null ? `rgb(${c[0]},${c[1]},${c[2]})` : `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  const toHex = c => '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');

  const root = document.documentElement;
  const Q = new URLSearchParams(location.search);
  const DEBUG = {
    u: Q.has('u') && isFinite(parseFloat(Q.get('u'))) ? parseFloat(Q.get('u')) : null,
    nosnap: Q.has('nosnap'),
    static: Q.has('static'),
    intro: Q.has('intro') ? parseFloat(Q.get('intro')) : null     // 0 = skip, 1 = force, 0<x<1 = freeze the intro at x
  };
  const FROZEN = DEBUG.u != null;
  const { E0, D, FIN, E, REST, U } = CONFIG;
  const N = 4;
  const L = CONFIG.light;

  /* ---- the measured sun (assets may refine it) ---- */
  const SUN = (() => {
    const s = A.sun || A.SUN || {};
    const v = s.screen_vector || s.vector || CONFIG.sun.vector;
    const len = Math.hypot(v[0], v[1]) || 1;
    const ps = s.pack_shadow || {};
    const hero = (A.hero && typeof A.hero === 'object' ? A.hero : null) || s.hero || {};
    const land = s.land || {};
    return {
      x: v[0] / len, y: v[1] / len,
      packOffset: ps.offset || CONFIG.sun.packOffset, packBlur: ps.blur || CONFIG.sun.packBlur,
      heroDeg: Math.round((isFinite(hero.deg) ? hero.deg : CONFIG.sun.heroDeg) / 5) * 5,   // a rest pose is always one whole frame: no ghosting on the label
      landDeg: Math.round((isFinite(land.deg) ? land.deg : CONFIG.sun.landDeg) / 5) * 5,
      h: CONFIG.sun.h
    };
  })();
  // shadow of an object `height` px above the page: offset along the sun vector, blur ~0.6 x distance
  const shadowFor = height => ({ x: SUN.x * height, y: SUN.y * height, blur: height * 0.6 });
  root.style.setProperty('--sun-x', SUN.x.toFixed(3));
  root.style.setProperty('--sun-y', SUN.y.toFixed(3));

  /* ---- layout families ---- */
  const mqPhone = matchMedia('(max-width: 760px), (orientation: portrait) and (max-width: 1024px)');
  const mqLand = matchMedia('(orientation: landscape) and (max-height: 520px)');
  const mqReduced = matchMedia('(prefers-reduced-motion: reduce)');
  const mqFine = matchMedia('(pointer: fine)');
  const conn = navigator.connection || {};
  const SLOW = !!conn.saveData || /(^|-)(2g|3g)$/.test(conn.effectiveType || '');
  const family = () => {
    if (DEBUG.static || mqReduced.matches || mqLand.matches || !window.gsap || (window.FD_BOOT && window.FD_BOOT.failed)) return 'static';
    return mqPhone.matches ? 'pinned-phone' : 'pinned-desktop';
  };

  /* ---- shared book state + the public contract ---- */
  const subs = new Set();
  const book = { u: FROZEN ? clamp(DEBUG.u, 0, U) : 0, page: 0, mode: 'static', cut: null, intro: 1 };
  const pageOf = u => { let p = 0; for (let i = 0; i < 5; i++) if (u >= E[i]) p = i + 1; return p; };
  const flavorOf = p => (p >= 1 && p <= 4 ? CONFIG.flavors[p - 1] : null);
  const stateAt = (u, page = pageOf(u)) => {
    const spread = page >= 1 && page <= 4 ? page - 1 : -1;
    return { page, flavor: flavorOf(page), spread, t: spread >= 0 ? (u - E[spread]) / D : (u < E0 ? u / E0 - 1 : 1 + (u - E[4]) / FIN),
             tf: u - E[4], cut: !!book.cut, swap: !!(book.cut && book.cut.em), intro: book.intro };      // swap: a cut that is past its edge-on swap
  };
  let readyDone;
  const impl = { jumpTo: () => Promise.resolve(), slotRect: () => null, refresh: () => {} };
  const FDBook = {
    get u() { return book.u; },
    get page() { return book.page; },
    get flavor() { return flavorOf(book.page); },
    get mode() { return book.mode; },
    E, D, FIN, REST, U, E0, CONFIG, SUN, shadowFor,
    onUpdate(fn) {
      subs.add(fn);
      try { fn(book.pu != null ? book.pu : book.u, stateAt(book.pu != null ? book.pu : book.u, book.page)); } catch (e) { console.error(e); }
      return () => subs.delete(fn);
    },
    jumpTo: t => impl.jumpTo(t),
    prefetch: t => { if (impl.prefetch) impl.prefetch(t); },
    slotRect: p => impl.slotRect(p),
    refresh: () => impl.refresh(),
    ready: new Promise(r => { readyDone = r; })
  };
  window.FDBook = FDBook;
  const emit = (u, page) => { book.pu = u; const s = stateAt(u, page); subs.forEach(fn => { try { fn(u, s); } catch (e) { console.error(e); } }); };
  const themeMeta = () => $('meta[name="theme-color"]');
  let stableTimer = 0;
  const setPage = p => {
    if (p === book.page && root.dataset.page === String(p)) return;
    book.page = p;
    // the page the reader has settled on (a resize may scroll the book for a frame or two before the family changes)
    clearTimeout(stableTimer); stableTimer = setTimeout(() => { book.stable = p; }, 600);
    root.dataset.page = String(p);
    root.dataset.flavor = flavorOf(p) || '';
    const tm = themeMeta(); if (tm) tm.setAttribute('content', L[p].wall);
    document.dispatchEvent(new CustomEvent('fd:page', { detail: { page: p, flavor: flavorOf(p) } }));
  };
  const setMode = m => {
    book.mode = m;
    root.dataset.mode = m;
    root.classList.toggle('is-pinned', m !== 'static');
    root.classList.toggle('is-static', m === 'static');
    root.classList.toggle('pin', m !== 'static');           // legacy hooks of the first-paint script
    root.classList.toggle('pin-ready', m !== 'static');
    document.dispatchEvent(new CustomEvent('fd:mode', { detail: { mode: m } }));
  };

  /* ===== page elements (PAGES markup; the old prototype names are accepted as a fallback) ===== */
  const kidsOf = el => (el ? [...el.children] : []);
  const els = () => {
    const stage = $('[data-book-stage]') || $('.book__stage') || $('.book');
    const plates = [1, 2, 3, 4].map(i => $(`.plate[data-page="${i}"]`) || $$('.scene')[i - 1] || null);
    const title = $('.title') || $('.hero');
    const finale = $('.finale') || $('.close');
    return {
      stage, title, finale, plates,
      sections: [title, ...plates, finale],
      slots: [
        $('.title__slot') || $('.hero__pouch'),
        ...plates.map(p => p && ($('.plate__slot', p) || $('.scene__pouch', p))),
        $('.finale__slot[data-f="plum"]')
      ],
      text: [
        title && ($('h1', title)),
        ...plates.map(p => p && ($('.plate__text', p) || [$('.plate__name', p) || $('.scene__name', p), $('.plate__line', p) || $('.scene__line', p)].filter(Boolean))),
        finale && ($('h2', finale))
      ],
      // sun pools are cut to the type itself (R1c + R4b): one soft box per word / line / small block, never the whole text column
      holes: [
        title ? [...new Set([...$$('.title__w > span', title), ...kidsOf($('.title__copy', title)), ...kidsOf($('.title__claims', title)), ...$$('.stamp, .note', title)])] : [],
        ...plates.map(p => (p ? [$('.plate__name', p), $('.plate__line', p)].filter(Boolean) : [])),
        finale ? [$('h2', finale), ...kidsOf($('.finale__under', finale))].filter(Boolean) : []
      ],
      extra: [
        title ? [$('.title__copy', title), $('.title__claims', title)] : [],
        [], [], [], [],
        finale ? [$('.finale__under', finale)] : []
      ]
    };
  };

  /* =====================================================================
     REMOTE CANVAS (PLAN-info 12.4). In the stepped book the wall (plate, flood, leaf light) is painted by the SAME code as
     before, but its canvas calls are recorded here and replayed in a worker on an OffscreenCanvas: the rasterising of a flood
     frame (a dozen full-screen passes, 15-25 ms on a CPU-drawn canvas) leaves the main thread, which keeps the pack, the
     type and the reader's input on time. One batch per painted frame; the main thread paints the next wall frame only when
     the last one has been taken (no queue builds up, a slow device simply gets fewer wall frames, never late ones).
     Anything missing (Worker, OffscreenCanvas), an error or a stall: the wall is painted on the main thread as before.
     ===================================================================== */
  const remoteWorker = () => {
    const cvs = new Map(), ctxs = new Map(), imgs = new Map();
    const raf = self.requestAnimationFrame ? f => self.requestAnimationFrame(f) : f => setTimeout(f, 17);
    // (an image can arrive as its file and is decoded here. A batch waits for the images IT draws and for no others: the
    //  leaf branch of the page after next, decoding while this page floods, does not hold a frame of the flood back.
    //  Batches keep their order; canvases and ready bitmaps are taken at once, they are always posted before their first use.)
    let chain = Promise.resolve();
    const pend = new Map();
    self.onmessage = ev => {
      const m = ev.data;
      if (m.t === 'imgf') {
        const p = (m.opt ? self.createImageBitmap(m.file, m.opt).catch(() => self.createImageBitmap(m.file)) : self.createImageBitmap(m.file))
          .then(bm => { imgs.set(m.id, bm); }, () => {}).then(() => { pend.delete(m.id); });
        pend.set(m.id, p); return;
      }
      if (m.t !== 'run') { handle(m); return; }
      let need = null;
      if (pend.size) for (let i = 0; i < m.q.length; i++) { const op = m.q[i]; if (op[1] === 'drawImage' && op[2][0] && op[2][0].i != null && pend.has(op[2][0].i)) (need || (need = [])).push(pend.get(op[2][0].i)); }
      chain = chain.then(() => (need ? Promise.all(need) : 0)).then(() => handle(m));
    };
    const handle = m => {
      if (m.t === 'img') { imgs.set(m.id, m.bm); return; }
      if (m.t === 'cv') { const cv = m.off || new OffscreenCanvas(m.w || 1, m.h || 1); cvs.set(m.id, cv); ctxs.set(m.id, cv.getContext('2d', m.opt || undefined)); return; }
      if (m.t !== 'run') return;
      const t0 = performance.now(); let err = '';
      try {
        const paths = new Map(), q = m.q;
        const pathOf = d => {
          let p = paths.get(d[0]);
          if (!p) { p = new Path2D(); const l = d[1] || []; for (let i = 0; i < l.length; i++) p[l[i][0]].apply(p, l[i][1]); paths.set(d[0], p); }
          return p;
        };
        for (let i = 0; i < q.length; i++) {
          const op = q[i], id = op[0], k = op[1], a = op[2];
          if (k === 'free') { const b = imgs.get(a[0]); if (b && b.close) b.close(); imgs.delete(a[0]); continue; }
          if (k === 'size') { const cv = cvs.get(id); if (cv.width !== a[0]) cv.width = a[0]; if (cv.height !== a[1]) cv.height = a[1]; continue; }
          const c = ctxs.get(id);
          if (k === '=') {
            let v = a[1];
            if (v && v.g) { const g = v.g[0] === 'r' ? c.createRadialGradient.apply(c, v.g[1]) : c.createLinearGradient.apply(c, v.g[1]); for (let j = 0; j < v.s.length; j++) g.addColorStop(v.s[j][0], v.s[j][1]); v = g; }
            c[a[0]] = v; continue;
          }
          if (k === 'drawImage') { const src = a[0].c != null ? cvs.get(a[0].c) : imgs.get(a[0].i); if (!src || !src.width || !src.height) continue; a[0] = src; c.drawImage.apply(c, a); continue; }
          if ((k === 'fill' || k === 'stroke' || k === 'clip') && a.length && a[0] && a[0].p) a[0] = pathOf(a[0].p);
          c[k].apply(c, a);
        }
      } catch (e) { err = String((e && e.message) || e); }
      const ack = () => self.postMessage({ t: 'ack', n: m.n, ms: performance.now() - t0, err, sync: !!m.sync });
      // (sync: answered only once the frame this batch painted has gone to the screen: two animation frames on)
      if (m.sync && !err) raf(() => raf(ack)); else ack();
    };
  };
  /* DECODER: createImageBitmap(file, { resize }) decodes off the main thread but scales ON it (5 ms for a desktop pack frame,
     20 ms for a phone's at 3x). In a worker both happen there, and the finished bitmap is handed over, not copied. */
  const decodeWorker = () => {
    self.onmessage = ev => {
      const m = ev.data, one = o => (o ? self.createImageBitmap(m.file, o).catch(() => self.createImageBitmap(m.file)) : self.createImageBitmap(m.file));
      // (fit = [w, h]: the image covers that box and is never held larger; its own size is read from a first decode)
      const big = !m.fit ? one(m.opt).then(bm => [bm, m.opt || null]) : self.createImageBitmap(m.file).then(b0 => {
        const k = Math.min(1, Math.max(m.fit[0] / b0.width, m.fit[1] / b0.height));
        if (k >= 0.92) return [b0, null];
        const o = { resizeWidth: Math.round(b0.width * k), resizeHeight: Math.round(b0.height * k), resizeQuality: 'high' };
        b0.close();
        return one(o).then(bm => [bm, o]);
      });
      Promise.all([big, m.small ? self.createImageBitmap(m.file, m.small).catch(() => null) : null])
        .then(r => self.postMessage({ id: m.id, bm: r[0][0], opt: r[0][1], sm: r[1] }, r[1] ? [r[0][0], r[1]] : [r[0][0]]), () => self.postMessage({ id: m.id }));
    };
  };
  const DEC = { w: null, dead: false, n: 0, wait: new Map() };
  // -> Promise<{ bm, sm }>; decoded here (as before) when there is no worker
  const decodeOff = (file, opt, small, fit) => {
    const here = () => {
      const plain = () => createImageBitmap(file);
      const sm = small ? createImageBitmap(file, small).catch(() => null) : Promise.resolve(null);
      const big = !fit ? (opt ? createImageBitmap(file, opt).catch(plain) : plain()).then(bm => [bm, opt || null]) : plain().then(b0 => {
        const k = Math.min(1, Math.max(fit[0] / b0.width, fit[1] / b0.height));
        if (k >= 0.92) return [b0, null];
        const o = { resizeWidth: Math.round(b0.width * k), resizeHeight: Math.round(b0.height * k), resizeQuality: 'high' };
        b0.close();
        return createImageBitmap(file, o).catch(plain).then(bm => [bm, o]);
      });
      return big.then(r => sm.then(s2 => ({ bm: r[0], opt: r[1], sm: s2 })), err => sm.then(s2 => { if (s2 && s2.close) s2.close(); throw err; }));
    };
    if (DEC.dead || !(window.Worker && window.Blob && window.URL)) return here();
    if (!DEC.w) {
      try {
        const url = URL.createObjectURL(new Blob(['(' + decodeWorker.toString() + ')()'], { type: 'text/javascript' }));
        DEC.w = new Worker(url);
        const fail = () => { DEC.dead = true; const l = [...DEC.wait.values()]; DEC.wait.clear(); l.forEach(q => q.rej(new Error('decoder'))); try { DEC.w.terminate(); } catch (e) {} };
        DEC.w.onmessage = ev => { const q = DEC.wait.get(ev.data.id); if (!q) return; DEC.wait.delete(ev.data.id); if (ev.data.bm) q.res({ bm: ev.data.bm, opt: ev.data.opt || null, sm: ev.data.sm || null }); else q.rej(new Error('decode')); };
        DEC.w.onerror = ev => { if (ev && ev.preventDefault) ev.preventDefault(); fail(); };
      } catch (e) { DEC.dead = true; return here(); }
    }
    return new Promise((res, rej) => { const id = ++DEC.n; DEC.wait.set(id, { res, rej }); try { DEC.w.postMessage({ id, file, opt, small, fit }); } catch (e) { DEC.wait.delete(id); rej(e); } }).catch(here);
  };
  // the file behind a URL, as a Blob. The loader (js/loader.js) fetches its critical set the same way and shares the
  // answers (FDLoader.files): every file is requested once, by one kind of request.
  const fileOf = url => {
    let shared = null;
    try { const fl = window.FDLoader && window.FDLoader.files; shared = fl && fl[new URL(url, document.baseURI).href]; } catch (e) {}
    const own = () => fetch(url).then(r => { if (!r.ok) throw new Error(r.status); return r.blob(); });
    return shared ? shared.catch(own) : own();
  };
  let RCUR = null;
  const pathFor = c => (c && c.newPath ? c.newPath() : new Path2D());
  const makeRemote = onDead => {
    if (!(window.Worker && window.OffscreenCanvas && window.Blob && window.createImageBitmap && window.WeakMap && window.URL
      && HTMLCanvasElement.prototype.transferControlToOffscreen && OffscreenCanvas.prototype.transferToImageBitmap)) return null;
    let w = null, url = '';
    try { url = URL.createObjectURL(new Blob(['(' + remoteWorker.toString() + ')()'], { type: 'text/javascript' })); w = new Worker(url); } catch (e) { return null; }
    const R = { on: true, pend: 0, n: 0, acks: 0, ms: 0, sentAt: 0, onAck: null };
    let q = [], ids = 0, batch = 0;
    const imgs = new WeakMap();
    const fr = window.FinalizationRegistry ? new FinalizationRegistry(id => { if (R.on) q.push([0, 'free', [id]]); }) : null;
    const kill = why => {
      if (!R.on) return;
      R.on = false; q = []; R.pend = 0;
      try { w.terminate(); } catch (e) {}
      try { URL.revokeObjectURL(url); } catch (e) {}
      if (why) { try { console.warn('[fd] wall worker off: ' + why); } catch (e) {} if (onDead) onDead(why); }
    };
    w.onmessage = ev => {
      const m = ev.data;
      if (!m || m.t !== 'ack' || !R.on) return;
      R.pend = Math.max(0, R.pend - 1); R.acks++; R.ms += (m.ms - R.ms) * 0.2;
      if (m.err) kill(m.err); else if (R.onAck) R.onAck(m);
    };
    w.onerror = ev => { if (ev && ev.preventDefault) ev.preventDefault(); kill('error ' + ((ev && ev.message) || '')); };
    function RPath() { this.id = ++ids; this.d = []; this.b = -1; }
    ['moveTo', 'lineTo', 'closePath', 'rect', 'arc', 'ellipse', 'bezierCurveTo', 'quadraticCurveTo'].concat(Path2D.prototype.roundRect ? ['roundRect'] : [])
      .forEach(k => { RPath.prototype[k] = function (...a) { this.d.push([k, a]); }; });
    function RGrad(k, a) { this.k = k; this.a = a; this.s = []; }
    RGrad.prototype.addColorStop = function (o, c) { this.s.push([o, c]); };
    const imgId = src => {
      let id = imgs.get(src);
      if (id) return id;
      id = ++ids; imgs.set(src, id);
      try {
        if (window.ImageBitmap && src instanceof ImageBitmap) w.postMessage({ t: 'img', id, bm: src });      // (a copy: the page keeps its own)
        else {
          const oc = new OffscreenCanvas(src.naturalWidth || src.width, src.naturalHeight || src.height);
          oc.getContext('2d').drawImage(src, 0, 0);
          const bm = oc.transferToImageBitmap();
          w.postMessage({ t: 'img', id, bm }, [bm]);
        }
        if (fr) fr.register(src, id, src);
      } catch (e) { kill('image ' + ((e && e.message) || e)); }
      return id;
    };
    function RCanvas(id, cw, ch) { this.id = id; this._w = cw; this._h = ch; this._c = new RCtx(this); }
    Object.defineProperty(RCanvas.prototype, 'width', { get() { return this._w; }, set(v) { v |= 0; if (v !== this._w) { this._w = v; q.push([this.id, 'size', [this._w, this._h]]); } } });
    Object.defineProperty(RCanvas.prototype, 'height', { get() { return this._h; }, set(v) { v |= 0; if (v !== this._h) { this._h = v; q.push([this.id, 'size', [this._w, this._h]]); } } });
    RCanvas.prototype.getContext = function () { return this._c; };
    function RCtx(cv) { this.canvas = cv; this._id = cv.id; this._v = {}; }
    const P = RCtx.prototype;
    P.newPath = () => new RPath();
    P.createRadialGradient = (...a) => new RGrad('r', a);
    P.createLinearGradient = (...a) => new RGrad('l', a);
    P.drawImage = function (src, ...a) { q.push([this._id, 'drawImage', [src instanceof RCanvas ? { c: src.id } : { i: imgId(src) }].concat(a)]); };
    ['setTransform', 'translate', 'scale', 'rotate', 'save', 'restore', 'clearRect', 'fillRect', 'strokeRect', 'beginPath', 'closePath', 'moveTo', 'lineTo', 'rect', 'arc', 'ellipse', 'roundRect']
      .forEach(k => { P[k] = function (...a) { q.push([this._id, k, a]); }; });
    ['fill', 'stroke', 'clip'].forEach(k => {
      P[k] = function (...a) {
        // (a path travels with the first call of a batch that uses it)
        if (a[0] instanceof RPath) { const pt = a[0]; a[0] = { p: pt.b === batch ? [pt.id] : [pt.id, pt.d] }; pt.b = batch; }
        q.push([this._id, k, a]);
      };
    });
    ['globalAlpha', 'globalCompositeOperation', 'fillStyle', 'strokeStyle', 'lineWidth', 'lineJoin', 'lineCap', 'shadowColor', 'shadowBlur', 'shadowOffsetX', 'shadowOffsetY', 'filter', 'imageSmoothingEnabled', 'imageSmoothingQuality']
      .forEach(k => Object.defineProperty(P, k, { get() { return this._v[k]; }, set(v) { this._v[k] = v; q.push([this._id, '=', [k, v instanceof RGrad ? { g: [v.k, v.a], s: v.s.slice() } : v]]); } }));
    R.canvas = (cw = 1, ch = 1, opt) => { const id = ++ids; try { w.postMessage({ t: 'cv', id, w: cw, h: ch, opt }); } catch (e) { kill('canvas'); } return new RCanvas(id, cw, ch); };
    R.adopt = (el, opt) => { const cw = el.width, ch = el.height, off = el.transferControlToOffscreen(), id = ++ids; w.postMessage({ t: 'cv', id, off, opt }, [off]); return new RCanvas(id, cw, ch); };
    R.flush = sync => {
      if (!R.on || !q.length) return false;
      const m = { t: 'run', n: ++R.n, q, sync: !!sync };
      q = []; batch++; R.pend++; R.sentAt = performance.now();
      try { w.postMessage(m); } catch (e) { kill('post ' + ((e && e.message) || e)); return false; }
      return true;
    };
    R.busy = () => R.pend >= 1;
    // an image the page also holds, handed over as its file: decoded in the worker, no copy made on the main thread
    R.imgFile = (src, file, opt) => {
      if (!R.on || !src || imgs.get(src)) return;
      const id = ++ids; imgs.set(src, id);
      try { w.postMessage({ t: 'imgf', id, file, opt }); if (fr) fr.register(src, id, src); } catch (e) { imgs.delete(src); }
    };
    R.free = src => { const id = src && imgs.get(src); if (id && R.on) { imgs.delete(src); if (fr) fr.unregister(src); q.push([0, 'free', [id]]); } };
    R.kill = kill;
    R.destroy = () => { onDead = null; kill(''); };
    return R;
  };

  /* =====================================================================
     LIGHT: one multiply group with two depths (near = crisp species branch, far = soft canopy) + sunflecks.
     Used by the pinned stage (drifting) and by every page of the static book (still).
     ===================================================================== */
  const PHONE_ASSET = () => mqPhone.matches;
  const maskCache = {};
  // light maps: RGBA webp, alpha = density. Until the build ships them, derive all three from the old leaf photo.
  const lightSrc = name => {
    const m = PHONE_ASSET();
    const Lt = A.light;
    if (Lt) {
      const nm = name.replace(/^near_/, '');
      const v = (name.startsWith('near_') && Lt.near && Lt.near[nm]) || Lt[name] || (Lt.maps && Lt.maps[name]);
      if (typeof v === 'string') return v;
      if (v && typeof v === 'object') return (m && (v.src_m || v.m || v.phone)) || v.src || v.d || v.desktop || null;
      const names = Array.isArray(Lt) ? Lt : Lt.names;
      if (Array.isArray(names) && names.includes(name)) return `${Lt.dir || 'a/light'}/${name}${m ? '_m' : ''}.webp`;
    }
    return null;
  };
  const loadImg = src => new Promise((res, rej) => { const im = new Image(); im.decoding = 'async'; im.onload = () => res(im); im.onerror = rej; im.src = src; });
  const canvasURL = cv => new Promise(res => cv.toBlob(b => res(b ? URL.createObjectURL(b) : cv.toDataURL()), 'image/png'));
  const fallbackMask = kind => {
    if (maskCache[kind]) return maskCache[kind];
    const W0 = PHONE_ASSET() ? 900 : 1600, H0 = PHONE_ASSET() ? 1600 : 900;
    const cv = document.createElement('canvas'); cv.width = W0; cv.height = H0;
    const c = cv.getContext('2d');
    if (kind === 'fleck') {
      // pinhole ellipses along the sun azimuth, gathered toward the edges (the centre stays open for type)
      let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
      const ang = Math.atan2(SUN.y, SUN.x);
      for (let i = 0; i < 34; i++) {
        let x, y, tries = 0;
        do { x = rnd(); y = rnd(); tries++; } while (tries < 20 && Math.abs(x - 0.5) < 0.27 && Math.abs(y - 0.5) < 0.27);
        const r = (10 + rnd() * 30) * W0 / 1600 * (PHONE_ASSET() ? 1.6 : 1);
        c.save(); c.translate(x * W0, y * H0); c.rotate(ang); c.scale(1.4, 1);
        const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
        g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.55, 'rgba(0,0,0,.95)'); g.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); c.restore();
      }
      return (maskCache[kind] = canvasURL(cv));
    }
    const far = kind === 'far';
    return (maskCache[kind] = loadImg(PHONE_ASSET() ? 'a/leaf_m.webp' : 'a/leaf.webp').then(im => {
      const k = far ? 1.7 : 1.0;
      c.save();
      if (far) { c.translate(W0, H0); c.scale(-1, -1); try { c.filter = `blur(${Math.round(W0 / 110)}px)`; } catch (e) {} }
      const sc = Math.max(W0 / im.width, H0 / im.height) * k;
      c.drawImage(im, (W0 - im.width * sc) / 2, (H0 - im.height * sc) / 2, im.width * sc, im.height * sc);
      c.restore();
      const d = c.getImageData(0, 0, W0, H0), p = d.data;
      for (let i = 0; i < p.length; i += 4) {
        const l = (p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11) / 255;
        const a = clamp((0.93 - l) / (far ? 0.30 : 0.36));
        p[i] = p[i + 1] = p[i + 2] = 0; p[i + 3] = Math.round(255 * (far ? a : a * a * (3 - 2 * a)));
      }
      c.putImageData(d, 0, 0);
      return canvasURL(cv);
    }).catch(() => ''));
  };
  // The build's fallback fleck map is a dense blob field (11 %): keep only the cores and open the centre for the type.
  // Simulated gobo maps (light.source = 'C5') are used untouched.
  const FALLBACK_LIGHT = !!(A.light && A.light.source === 'fallback');
  const thinned = src => {
    if (maskCache[src]) return maskCache[src];
    return (maskCache[src] = loadImg(src).then(im => {
      const k = Math.min(1, 1500 / Math.max(im.width, im.height));
      const W0 = Math.round(im.width * k), H0 = Math.round(im.height * k);
      const cv = document.createElement('canvas'); cv.width = W0; cv.height = H0;
      const c = cv.getContext('2d', { willReadFrequently: true });
      c.drawImage(im, 0, 0, W0, H0);
      const d = c.getImageData(0, 0, W0, H0), px = d.data;
      for (let y = 0, i = 3; y < H0; y++) {
        const ey = Math.abs(y / H0 - 0.5);
        for (let x = 0; x < W0; x++, i += 4) {
          const open = sstep(0.14, 0.4, Math.max(Math.abs(x / W0 - 0.5), ey));
          px[i] = Math.round(sstep(0.74, 0.96, px[i] / 255) * (0.1 + 0.9 * open) * 255);
        }
      }
      c.putImageData(d, 0, 0);
      return canvasURL(cv);
    }).catch(() => src));
  };
  const maskURL = name => {
    const src = lightSrc(name);
    if (src && FALLBACK_LIGHT && name === 'fleck') return thinned(src);
    if (src) return Promise.resolve(src);
    return fallbackMask(name === 'far' ? 'far' : name === 'fleck' ? 'fleck' : 'near');
  };
  const setMask = (el, name) => {
    if (el._mask === name) return; el._mask = name;
    maskURL(name).then(u => { if (el._mask !== name || !u) return; el.style.setProperty('--m', `url("${new URL(u, document.baseURI).href}")`); });
  };
  const div = (cls, parent) => { const d = document.createElement('div'); d.className = cls; d.setAttribute('aria-hidden', 'true'); parent && parent.appendChild(d); return d; };

  // phones show less wall around the type and the pack: the soft canopy is a little lighter there, so shade stays under 38 %
  const poseOf = p => (PHONE_ASSET() && L[p].poseM) || L[p].pose || null;
  const sunOf = p => { const v = PHONE_ASSET() && L[p].sunM != null ? L[p].sunM : L[p].sun; return v != null ? v : 1; };   // phones: less wall, fuller pools
  const foOf = p => (PHONE_ASSET() && L[p].foM != null ? L[p].foM : L[p].fo);      // phones: the few flecks left on the dark plates burn brighter
  const farOf = p => (L[p].far != null ? L[p].far : CONFIG.farOpacity) * (PHONE_ASSET() ? 0.85 : 1);
  const makeLight = (host, { withWall = false } = {}) => {
    const box = div('fd-light' + (FALLBACK_LIGHT ? ' fd-light--fallback' : ''));
    host.insertBefore(box, host.firstChild);
    let wall = null;
    if (withWall) { wall = document.createElement('canvas'); wall.className = 'fd-wall'; wall.setAttribute('aria-hidden', 'true'); box.appendChild(wall); }
    const shade = div('fd-shade', box);
    const far = div('fd-layer fd-far', shade);
    const nearA = div('fd-layer fd-near', shade), nearB = div('fd-layer fd-near', shade);
    const flecks = div('fd-flecks', box);
    const fleck = div('fd-layer fd-fleck', flecks);
    const kindle = div('fd-kindle', box);
    const kfleck = div('fd-layer fd-fleck', kindle);
    const frame = withWall ? div('fd-frame', box) : null;
    setMask(far, 'far'); setMask(fleck, 'fleck'); setMask(kfleck, 'fleck');
    far.style.opacity = CONFIG.farOpacity;
    nearB.style.opacity = 0;
    let cur = nearA, other = nearB, species = null;
    const api = {
      box, wall, shade, kindle,
      species(name, instant, pose) {
        if (name === species) { cur._pose = pose || null; return; }
        species = name;
        if (!cur._mask) { cur._pose = pose || null; setMask(cur, name); return; }
        [cur, other] = [other, cur];
        cur._pose = pose || null;
        setMask(cur, name);
        const tr = instant ? 'none' : 'opacity .3s linear';
        cur.style.transition = tr; other.style.transition = tr;
        cur.style.opacity = 1; other.style.opacity = 0;
      },
      // the cream margin over the leaf light. Between a paper page and a colour plate it follows the colour front
      // (a radial mask from the emitter), so the leaf shadows are never sliced along a straight line mid-flood.
      frame(wa, wb, x, y, R) {
        if (!frame) return;
        if (!isFinite(x) || !isFinite(y) || !isFinite(R)) wb = wa;
        const k = wa === wb ? String(wa) : `${wa}|${wb}|${x | 0}|${y | 0}|${R | 0}`;
        if (k === api._f) return; api._f = k;
        if (wa === wb) { frame.style.opacity = wa; frame.style.webkitMaskImage = frame.style.maskImage = 'none'; return; }
        const m = `radial-gradient(circle at ${x.toFixed(0)}px ${y.toFixed(0)}px, rgb(0 0 0 / ${wb}) 0, rgb(0 0 0 / ${wb}) ${(R * 0.70).toFixed(0)}px, rgb(0 0 0 / ${wa}) ${(R * 0.90).toFixed(0)}px)`;
        frame.style.opacity = 1; frame.style.webkitMaskImage = m; frame.style.maskImage = m;
      },
      colors(shadeRGB, o, fleckRGB, fo, farO = CONFIG.farOpacity) {
        const k = rgb(shadeRGB) + '|' + o.toFixed(3) + '|' + rgb(fleckRGB) + '|' + fo.toFixed(3) + '|' + farO.toFixed(3);
        if (k === api._k) return; api._k = k;
        far.style.opacity = farO.toFixed(3);
        box.style.setProperty('--fd-shade', rgb(shadeRGB));
        shade.style.opacity = o.toFixed(3);
        fleck.style.backgroundColor = rgb(fleckRGB);
        fleck.style.opacity = fo.toFixed(3);
      },
      // p: {x, y, rx, ry} in px of the host = the ellipse of a shade pool (quiets the flecks behind cream type);
      // holes: URL of the sun-pool mask (soft boxes around the page's green type); sun / dark = strengths 0..1
      pool(p, sun, dark, holes) {
        holes = holes || '';
        const k = (p ? `${p.x | 0}|${p.y | 0}|${p.rx | 0}|${p.ry | 0}` : '-') + `|${sun.toFixed(2)}|${dark.toFixed(2)}`;
        if (k === api._p && holes === api._h) return; api._p = k;
        if (holes !== api._h) { api._h = holes; box.style.setProperty('--holes', holes ? `url("${holes}")` : 'linear-gradient(#000, #000)'); }
        box.style.setProperty('--pk', holes ? (1 - sun).toFixed(3) : '1');
        if (!p) { box.style.setProperty('--fk', '1'); return; }
        box.style.setProperty('--px', p.x.toFixed(0) + 'px'); box.style.setProperty('--py', p.y.toFixed(0) + 'px');
        box.style.setProperty('--prx', p.rx.toFixed(0) + 'px'); box.style.setProperty('--pry', p.ry.toFixed(0) + 'px');
        box.style.setProperty('--fk', (1 - dark).toFixed(3));
      },
      // the one drift function: near and far move in opposite phase; flecks ride with the far canopy, so they stay in its gaps
      drift(T, y, lean, gust) {
        const g = 1 + 1.2 * gust;
        // the fallback maps fill ~45 % of the frame each: slide the branch up-left and the canopy down-right to open the page
        const sp = FALLBACK_LIGHT ? 1 : 0;
        const nx = -5 * sp + (Math.sin(T * 0.33 + 1) * 2.5 * g + Math.cos(y / 1300) * 0.9), ny = -4 * sp + (Math.cos(T * 0.27) * 1.6 * g + Math.sin(y / 900) * 1.1);
        const nr = Math.sin(T * 0.41 + 0.6) * 0.8 * g;
        const dx = -(Math.sin(T * 0.33 + 1) * 3.5 * g * 0.6 + Math.cos(y / 1300) * 0.5), dy = -(Math.cos(T * 0.27) * 2.0 * g * 0.6 + Math.sin(y / 900) * 0.6);
        const fx = 5 * sp + dx, fy = 4 * sp + dy;
        const nt = `translate3d(calc(${nx.toFixed(3)}% + ${(-lean * 12).toFixed(1)}px), ${ny.toFixed(3)}%, 0) rotate(${nr.toFixed(3)}deg)`;
        // a page's own pose of its branch: offset in % of the layer, flips about the layer's centre (origin is 6 % 4 %)
        const posed = n => { const q = n._pose; return q ? `translate3d(${q[0] || 0}%, ${q[1] || 0}%, 0) ${nt}${q[2] ? ' translate(88%, 0) scaleX(-1)' : ''}${q[3] ? ' translate(0, 92%) scaleY(-1)' : ''}${q[4] && q[4] !== 1 ? ` scale(${q[4]})` : ''}` : nt; };
        const pk = (nearA._pose ? nearA._pose.join() : '') + '|' + (nearB._pose ? nearB._pose.join() : '');
        const ft = `translate3d(calc(${fx.toFixed(3)}% + ${(lean * 6).toFixed(1)}px), ${fy.toFixed(3)}%, 0)`;
        const kt = `translate3d(calc(${dx.toFixed(3)}% + ${(lean * 6).toFixed(1)}px), ${dy.toFixed(3)}%, 0)`;   // flecks ride the canopy's motion
        if (nt + pk !== api._nt) { api._nt = nt + pk; nearA.style.transform = posed(nearA); nearB.style.transform = posed(nearB); }
        if (ft !== api._ft) { api._ft = ft; far.style.transform = ft; fleck.style.transform = kt; kfleck.style.transform = kt; }
      },
      // the new colour kindles in the flecks ahead of the front: between the front (rIn) and the kindle radius (rOut) the
      // flecks ARE the new colour (the bright ones are masked out there, so no pale rim shows around a kindled fleck);
      // behind the front the page's own bright flecks return
      kindleSet(color, o, x, y, rIn, rOut) {
        const a = rIn * 0.8, b = Math.max(a + 2, rIn * 1.05), c = Math.max(b, rOut * 0.82), d = Math.max(c + 2, rOut);
        if (b >= rOut) o = 0;
        const k = o <= 0 ? '0' : `${color}|${o.toFixed(2)}|${x | 0}|${y | 0}|${a | 0}|${d | 0}`;
        if (k === api._kk) return; api._kk = k;
        kindle.style.opacity = o <= 0 ? 0 : o.toFixed(3);
        if (o <= 0) { flecks.style.setProperty('--kout', 'linear-gradient(#000, #000)'); return; }
        kfleck.style.backgroundColor = color;
        const at = `circle at ${x.toFixed(0)}px ${y.toFixed(0)}px`, px = v => v.toFixed(0) + 'px';
        const m = `radial-gradient(${at}, transparent 0, transparent ${px(a)}, #000 ${px(b)}, #000 ${px(c)}, transparent ${px(d)})`;
        kindle.style.webkitMaskImage = m; kindle.style.maskImage = m;
        const rest = `rgb(0 0 0 / ${(1 - o).toFixed(3)})`;
        flecks.style.setProperty('--kout', `radial-gradient(${at}, #000 0, #000 ${px(a)}, ${rest} ${px(b)}, ${rest} ${px(c)}, #000 ${px(d)})`);
      },
      destroy() { box.remove(); }
    };
    return api;
  };

  /* ---- the same light, painted INTO the wall canvas (pinned book) ----
     The DOM version above is a multiply group with live masks over a canvas that repaints on every frame of a page turn: the
     whole stack was re-blended each frame and was the entire frame cost on large screens. Here the group is composed in a
     scratch canvas with the same arithmetic (far canopy at its opacity + the species branch, the sun pools cut out, one tint,
     one multiply) and drawn onto the wall, so the stage's light is ONE opaque canvas: no blend mode, no mask, no extra layer. */
  const mapStore = {};
  const mapScale = () => Math.min(PHONE_ASSET() ? 2 : 1.5, window.devicePixelRatio || 1);
  const mapOf = name => {
    const key = name + (PHONE_ASSET() ? '|m' : '');
    const e = mapStore[key] || (mapStore[key] = { im: null, p: null, img: null, file: null });
    if (e.p) return e;
    if (window.fetch && window.createImageBitmap && window.Blob) {
      // Drawn as an ImageBitmap made from the file itself: decoded and scaled off the main thread, never larger than it is
      // shown (createImageBitmap(<img>) decodes on the main thread: 20-40 ms a map, inside the turn that first drew it)
      const fit = [innerWidth * 1.24 * mapScale(), innerHeight * 1.24 * mapScale()];
      e.p = (e.file ? Promise.resolve(e.file) : maskURL(name).then(u => (u ? fileOf(u) : null))).then(file => {
        if (!file) return null;
        e.file = file;
        return decodeOff(file, null, null, fit).then(r => { e.im = r.bm; if (RCUR) RCUR.imgFile(r.bm, file, r.opt || undefined); return e.im; });
      }).catch(() => null);
      return e;
    }
    e.p = (e.img ? Promise.resolve(e.img) : maskURL(name).then(u => (u ? new Promise((res, rej) => {
      const im = new Image(); im.crossOrigin = 'anonymous'; im.decoding = 'async'; im.onload = () => res(im); im.onerror = rej; im.src = u;
    }) : null))).then(im => {
      if (!im) return null;
      e.img = im;
      const done = () => { e.im = im; return e.im; };
      return im.decode ? im.decode().then(done, done) : done();
    }).catch(() => null);
    return e;
  };
  // a branch two pages away: its bitmap is released (the fetched image stays, so it comes back without the network)
  const dropMap = name => {
    const e = mapStore[name + (PHONE_ASSET() ? '|m' : '')];
    if (!e || !e.im || !(e.img || e.file)) return;
    if (RCUR) RCUR.free(e.im);
    if (e.im !== e.img && e.im.close) e.im.close();
    e.im = null; e.p = null;
  };
  const makeCanvasLight = (host, geo, changed, RC, opaqueT) => {
    const box = div('fd-light fd-light--cv');
    host.insertBefore(box, host.firstChild);
    const wall = document.createElement('canvas'); wall.className = 'fd-wall'; wall.setAttribute('aria-hidden', 'true'); box.appendChild(wall);
    let wallT = null, tEl = null;
    if (RC && RC.on) {
      try {
        tEl = document.createElement('canvas'); tEl.className = 'fd-wall fd-wall--t'; tEl.setAttribute('aria-hidden', 'true');
        // (where no layered rest can lie under it, the remote wall is an opaque canvas: nothing is blended or drawn beneath)
        wallT = RC.adopt(tEl, opaqueT ? { alpha: false } : undefined);
        wall.style.visibility = 'hidden';                 // (shown with its first frame: an unpainted opaque canvas is black)
      } catch (e) { tEl = null; wallT = null; RC.kill(''); }
    }
    // (scratch canvases follow the wall they are drawn onto: in the worker with the remote wall, else here; `local` = always here)
    const mk = local => {
      if (RC && RC.on && !local) { const rc = RC.canvas(1, 1); return { cv: rc, c: rc.getContext('2d'), key: '' }; }
      const cv = document.createElement('canvas'); cv.width = cv.height = 1; return { cv, c: cv.getContext('2d'), key: '' };
    };
    let S = mk(), SB = mk();                 // the shade group of the open page; of the page arriving (during a turn only)
    const Fk = mk(), Tn = mk();              // the flecks, and their small colour field
    // While a page turns the leaves stand still. The light of the page being left (S, as it stood at rest) and of the page
    // arriving (SB, composed once on the turn's first frame) then cross-fade with the flood: a frame of the turn is two
    // multiply blits. At rest the leaves drift and the group is composed from the maps on every drift frame.
    const st = {
      shade: [162, 140, 159], o: 0.74, fleck: [255, 255, 255], fo: 0.85, farO: CONFIG.farOpacity,
      cur: null, old: null, xt0: 0, sun: 0, dark: 0, pool: null, holes: null,
      near: [0, 0, 0, 0], far: [0, 0, 0], fl: [0, 0, 0], kin: null, fr: [0, 0, 0, 0, 0], li: 1, still: false
    };
    const farE = mapOf('far'), fleckE = mapOf('fleck');
    [farE, fleckE].forEach(e => { e.p.then(changed); if (window.FDLoader && window.FDLoader.add && !window.FDLoader.loaded) window.FDLoader.add(e.p, 1); });
    const XF = 300;
    const xk = () => (st.old ? clamp((performance.now() - st.xt0) / XF) : 1);
    const fit = (q, w, h) => { if (q.cv.width !== w || q.cv.height !== h) { q.cv.width = w; q.cv.height = h; q.key = ''; } };
    // one light map on its layer box (inset -12 %, cover, centred, origin 6 % 4 %), under the layer's CSS-style transform list
    // (`lay`: into a canvas that IS the layer box, for the layers that drift by transform at rest)
    const put = (c, g, im, tf, lay) => {
      const LW = g.SW * 1.24, LH = g.SH * 1.24, ox = LW * 0.06, oy = LH * 0.04;
      c.setTransform(g.s, 0, 0, g.s, 0, 0);
      if (lay) c.translate(ox, oy);
      else c.translate(-0.12 * g.SW - (1 - st.li) * g.SW * 0.03 + ox, -0.12 * g.SH - (1 - st.li) * g.SH * 0.02 + oy);
      tf(c, LW, LH);
      c.translate(-ox, -oy);
      const k = Math.max(LW / im.width, LH / im.height), w = im.width * k, h = im.height * k;
      c.drawImage(im, (LW - w) / 2, (LH - h) / 2, w, h);
      c.setTransform(1, 0, 0, 1, 0, 0);
    };
    const nearTf = (q, noDrift) => (c, LW, LH) => {
      if (q) c.translate((q[0] || 0) / 100 * LW, (q[1] || 0) / 100 * LH);
      if (!noDrift) {
        c.translate(st.near[0] / 100 * LW + st.near[2], st.near[1] / 100 * LH);
        c.rotate(st.near[3] * Math.PI / 180);
      }
      if (q && q[2]) { c.translate(0.88 * LW, 0); c.scale(-1, 1); }
      if (q && q[3]) { c.translate(0, 0.92 * LH); c.scale(1, -1); }
      if (q && q[4] && q[4] !== 1) c.scale(q[4], q[4]);
    };
    const farTf = (c, LW, LH) => c.translate(st.far[0] / 100 * LW + st.far[2], st.far[1] / 100 * LH);
    const flTf = (c, LW, LH) => c.translate(st.fl[0] / 100 * LW + st.fl[2], st.fl[1] / 100 * LH);
    const n2 = v => v.toFixed(2);
    const pose = q => (q ? q.join() : '');
    const nearKey = e => e.name + pose(e.pose) + (e.e.im ? 1 : 0);
    // The flecks cover a twentieth of the page: every pass of theirs is clipped to the cells of a coarse grid that hold a
    // fleck (found once from the map), so their cost follows the flecks, not the page.
    let cells = null, cellKey = '', cellPath = null;
    const cellsOf = im => {
      const GW = 64, GH = Math.max(8, Math.round(GW * im.height / im.width));
      const cv = document.createElement('canvas'); cv.width = GW; cv.height = GH;
      const x = cv.getContext('2d', { willReadFrequently: true });
      let d;
      try { x.drawImage(im, 0, 0, GW, GH); d = x.getImageData(0, 0, GW, GH).data; } catch (e) { return { GW: 1, GH: 1, runs: [[0, 0, 1]] }; }
      const on = new Uint8Array(GW * GH), wide = new Uint8Array(GW * GH);
      for (let i = 0; i < GW * GH; i++) on[i] = d[i * 4 + 3] > 0 ? 1 : 0;
      for (let y = 0; y < GH; y++) for (let xx = 0; xx < GW; xx++) {
        let v = 0;
        for (let dy = -1; dy <= 1 && !v; dy++) for (let dx = -1; dx <= 1 && !v; dx++) { const X = xx + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < GW && Y < GH && on[Y * GW + X]) v = 1; }
        wide[y * GW + xx] = v;
      }
      const runs = [];
      for (let y = 0; y < GH; y++) for (let xx = 0; xx < GW; xx++) if (wide[y * GW + xx]) { const x0 = xx; while (xx < GW && wide[y * GW + xx]) xx++; runs.push([x0, y, xx]); }
      return { GW, GH, runs };
    };
    const fleckClip = (g, im) => {
      if (!cells) cells = cellsOf(im);
      const key = `${g.fw}x${g.fh}|${st.fl.map(n2).join()}|${n2(st.li)}`;
      if (key === cellKey) return cellPath;
      cellKey = key;
      const LW = g.SW * 1.24, LH = g.SH * 1.24, k = Math.max(LW / im.width, LH / im.height), w = im.width * k * g.s, h = im.height * k * g.s;
      const X0 = g.s * (-0.12 * g.SW - (1 - st.li) * g.SW * 0.03 + st.fl[0] / 100 * LW + st.fl[2] + (LW - im.width * k) / 2);
      const Y0 = g.s * (-0.12 * g.SH - (1 - st.li) * g.SH * 0.02 + st.fl[1] / 100 * LH + (LH - im.height * k) / 2);
      const path = pathFor(Fk.c);
      cells.runs.forEach(([x0, y, x1]) => {
        const ax = Math.max(0, Math.floor(X0 + x0 / cells.GW * w) - 1), ay = Math.max(0, Math.floor(Y0 + y / cells.GH * h) - 1);
        const bx = Math.min(g.fw, Math.ceil(X0 + x1 / cells.GW * w) + 1), by = Math.min(g.fh, Math.ceil(Y0 + (y + 1) / cells.GH * h) + 1);
        if (bx > ax && by > ay) path.rect(ax, ay, bx - ax, by - ay);
      });
      return (cellPath = path);
    };
    // one page's shade group into scratch `q`: the far canopy at its opacity + the species branch (two while a new branch
    // fades in), the sun pools cut out, one tint. sp = { farO, cur, old, k1, sun, holes, shade }
    const bake = (q, g, sp) => {
      fit(q, g.fw, g.fh);
      const farOn = farE.im && sp.farO > 0.003, oldOn = sp.old && sp.old.e.im && sp.k1 < 1, curOn = sp.cur && sp.cur.e.im;
      const key = [sp.farO.toFixed(3), curOn ? nearKey(sp.cur) : '', oldOn ? nearKey(sp.old) + sp.k1.toFixed(3) : '', sp.sun.toFixed(3), sp.holes ? sp.holes._key : '',
        st.near.map(n2).join(), st.far.map(n2).join(), st.li.toFixed(3), farOn ? 1 : 0, sp.shade.join()].join('|');
      if (key === q.key) return;
      q.key = key;
      const x = q.c;
      x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
      x.clearRect(0, 0, g.fw, g.fh);
      if (farOn) { x.globalAlpha = sp.farO; put(x, g, farE.im, farTf); }
      if (oldOn) { x.globalAlpha = 1 - sp.k1; put(x, g, sp.old.e.im, nearTf(sp.old.pose)); }
      if (curOn) { x.globalAlpha = oldOn ? sp.k1 : 1; put(x, g, sp.cur.e.im, nearTf(sp.cur.pose)); }
      const H = sp.holes;
      if (H && sp.sun > 0.003) {
        // (only the part of the small pool map that holds pools is stretched over the page)
        const b = H._bb || [0, 0, H.width, H.height], kx = g.fw / H.width, ky = g.fh / H.height;
        x.globalCompositeOperation = 'destination-out'; x.globalAlpha = sp.sun;
        x.drawImage(H, b[0], b[1], b[2], b[3], b[0] * kx, b[1] * ky, b[2] * kx, b[3] * ky);
      }
      // (the maps are black with alpha = density: source-atop swaps the colour and keeps the alpha, at a fraction of source-in's cost)
      x.globalCompositeOperation = 'source-atop'; x.globalAlpha = 1; x.fillStyle = rgb(sp.shade); x.fillRect(0, 0, g.fw, g.fh);
      x.globalCompositeOperation = 'source-over';
    };
    /* At rest (phones) the leaves drift on the compositor: the far canopy, the species branch and the flecks are each baked
       ONCE per page pose (the size of the layer box, pose and tint included), handed to the compositor as a still picture
       and moved by a CSS transform at display rate; the wall canvas then holds the wall alone and is not repainted while the
       page rests. (Pictures, not canvases: a canvas that is a layer of its own is copied on every frame by a software
       compositor.) The arithmetic is the canvas path's: far (at its opacity) + branch as one group, multiplied onto the wall
       at the page's opacity; the sun pools are a patch of the unshaded wall laid over the group (w*m*(1-h) + w*h is the same
       as cutting h out of the shade); the flecks above, quiet inside a shade pool; the plate's cream margin is painted on
       the wall and clips the group and the flecks. Until a page's three pictures are encoded and decoded (a few hundred ms,
       once per page) the page rests as before, repainted with its leaves. */
    const R = { on: false, cls: false, hide: 0, tmp: mk(true), patch: mk(true), tk: '', sk: '', cache: new Map(), busy: false, el: null, mounted: '' };
    const rs = div('fd-rs'), rf = div('fd-rf');
    R.patch.cv.className = 'fd-patch'; R.patch.cv.setAttribute('aria-hidden', 'true');
    box.append(rs, R.patch.cv, rf);
    // The remote wall (wallT) lies over this one and over the resting layers. Whatever is painted while the page is not a
    // layered rest goes to it; a layered rest is painted here (wall alone) with the layers above, and wallT is then cleared.
    // Both switches are a frame of wallT itself (its first opaque frame covers, its clear uncovers), so the two threads
    // never have to present in the same frame.
    if (tEl) box.appendChild(tEl);
    // the resting layers are shown at once, and hidden only when the remote wall that replaces them is on the screen
    const setRest = on => {
      R.on = on;
      if (on) { R.hide = 0; if (!R.cls) { R.cls = true; box.classList.add('is-rest'); } }
      else if (R.cls) { if (wallT) R.hide = 1; else { R.cls = false; box.classList.remove('is-rest'); } }
    };
    const restBase = () => !st.still && !st.old && !st.kin && st.li === 1 && st.fr[0] === st.fr[1] && (st.fr[0] === 0 || st.fr[0] === 1)
      && !!(farE.im && fleckE.im && st.cur && st.cur.e.im);
    // the three pictures the open page needs: [key, map, transform, colour]
    const restSpec = g => {
      const sz = Math.round(g.fw * 1.24) + 'x' + Math.round(g.fh * 1.24), none = () => {};
      return [['far|' + st.shade.join() + '|' + sz, farE.im, none, st.shade],
        [nearKey(st.cur) + '|' + st.shade.join() + '|' + sz, st.cur.e.im, nearTf(st.cur.pose, true), st.shade],
        ['fl|' + st.fleck.join() + '|' + sz, fleckE.im, none, st.fleck]];
    };
    const restMake = (g, [key, im, tf, color]) => {
      const lw = Math.round(g.fw * 1.24), lh = Math.round(g.fh * 1.24), q = R.tmp, e = { key, img: null, url: '', at: -1e9, wait: false };
      R.cache.set(key, e); R.busy = true;
      const fail = () => { R.busy = false; e.dead = true; };
      try {
        fit(q, lw, lh);
        const x = q.c;
        x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
        x.clearRect(0, 0, lw, lh);
        put(x, g, im, tf, true);
        x.globalCompositeOperation = 'source-atop'; x.fillStyle = rgb(color); x.fillRect(0, 0, lw, lh);
        x.globalCompositeOperation = 'source-over';
        q.cv.toBlob(bl => {
          if (!bl) { fail(); return; }
          e.url = URL.createObjectURL(bl);
          const el = new Image(); el.alt = ''; el.decoding = 'sync'; el.draggable = false; el.setAttribute('aria-hidden', 'true');
          el.src = e.url;
          (el.decode ? el.decode() : new Promise((res, rej) => { el.onload = res; el.onerror = rej; })).then(() => { e.img = el; e.at = performance.now(); R.busy = false; changed(); }, fail);
        }, 'image/png');
      } catch (err) { fail(); }
      // (a handful of pages' pictures are kept; the oldest go)
      if (R.cache.size > 10) for (const [k, o] of R.cache) { if (R.cache.size <= 10) break; if (o.img && !(R.mounted.includes(k))) { URL.revokeObjectURL(o.url); R.cache.delete(k); } }
    };
    // true when the open page's three pictures are ready to be shown in this frame; else it gets them going, one at a time
    const restReady = () => {
      const g = geo(), spec = restSpec(g), now = performance.now();
      let ok = true;
      for (const sp of spec) {
        const e = R.cache.get(sp[0]);
        if (!e) { ok = false; if (!R.busy) restMake(g, sp); continue; }
        if (e.dead || !e.img) { ok = false; continue; }
        // (a picture that has been off the page for a while is decoded again before it is shown)
        if (!R.mounted.includes(sp[0]) && now - e.at > 400) {
          ok = false;
          if (!e.wait) { e.wait = true; e.img.decode().then(() => { e.at = performance.now(); e.wait = false; changed(); }, () => { e.wait = false; e.dead = true; }); }
        }
      }
      return ok ? spec : null;
    };
    const restMove = () => {
      if (!R.el) return;
      const g = geo(), LW = g.SW * 1.24, LH = g.SH * 1.24;
      const tk = [st.near, st.far, st.fl].map(a => a.map(v => v.toFixed(3)).join()).join('|') + '|' + LW.toFixed(1);
      if (tk === R.tk) return;
      R.tk = tk;
      R.el[1].style.transform = `translate3d(${(st.near[0] / 100 * LW + st.near[2]).toFixed(2)}px,${(st.near[1] / 100 * LH).toFixed(2)}px,0) rotate(${st.near[3].toFixed(4)}deg)`;
      R.el[0].style.transform = `translate3d(${(st.far[0] / 100 * LW + st.far[2]).toFixed(2)}px,${(st.far[1] / 100 * LH).toFixed(2)}px,0)`;
      R.el[2].style.transform = `translate3d(${(st.fl[0] / 100 * LW + st.fl[2]).toFixed(2)}px,${(st.fl[1] / 100 * LH).toFixed(2)}px,0)`;
    };
    // mounts the page's pictures, sets the group's styles and lays the patch from the wall in `c`
    const restSync = (c, g, spec) => {
      const mk3 = spec.map(sp => sp[0]).join('\n');
      if (mk3 !== R.mounted) {
        R.mounted = mk3;
        R.el = spec.map(sp => R.cache.get(sp[0]).img);
        rs.replaceChildren(R.el[0], R.el[1]); rf.replaceChildren(R.el[2]);
        R.sk = ''; R.tk = '';
      }
      const q = st.cur.pose, P = st.pool && st.dark > 0.003 ? st.pool : null, mcss = Math.round(g.margin * g.s) * g.SW / g.fw;
      const clip = st.fr[0] === 1 ? `inset(${mcss.toFixed(3)}px)` : 'none';
      const mask = P ? `radial-gradient(ellipse ${Math.max(1, P.rx).toFixed(1)}px ${Math.max(1, P.ry).toFixed(1)}px at ${P.x.toFixed(1)}px ${P.y.toFixed(1)}px, rgba(0,0,0,${(1 - st.dark).toFixed(3)}) 0, rgba(0,0,0,${(1 - st.dark).toFixed(3)}) 60%, #000 100%)` : 'none';
      const sk = [st.o.toFixed(3), st.farO.toFixed(3), st.fo.toFixed(3), clip, mask, pose(q)].join('|');
      if (sk !== R.sk) {
        R.sk = sk;
        rs.style.opacity = st.o.toFixed(3); R.el[0].style.opacity = st.farO.toFixed(3);
        rs.style.clipPath = rf.style.clipPath = clip;
        rf.style.opacity = st.fo.toFixed(3);
        rf.style.webkitMaskImage = rf.style.maskImage = mask;
        R.el[1].style.transformOrigin = `${6 + (q ? q[0] || 0 : 0)}% ${4 + (q ? q[1] || 0 : 0)}%`;
      }
      // the sun pools: the unshaded wall, as much of it as the pools lift
      const H = st.holes, pc = R.patch;
      if (H && st.sun > 0.003) {
        const b = H._bb || [0, 0, H.width, H.height], kx = g.fw / H.width, ky = g.fh / H.height;
        const x0 = Math.max(0, Math.floor(b[0] * kx)), y0 = Math.max(0, Math.floor(b[1] * ky));
        const x1 = Math.min(g.fw, Math.ceil((b[0] + b[2]) * kx)), y1 = Math.min(g.fh, Math.ceil((b[1] + b[3]) * ky));
        const w = Math.max(1, x1 - x0), h = Math.max(1, y1 - y0);
        fit(pc, w, h);
        const x = pc.c;
        x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'copy'; x.globalAlpha = 1;
        x.drawImage(c.canvas, x0, y0, w, h, 0, 0, w, h);
        x.globalCompositeOperation = 'destination-in'; x.globalAlpha = st.sun;
        x.drawImage(H, b[0], b[1], b[2], b[3], b[0] * kx - x0, b[1] * ky - y0, b[2] * kx, b[3] * ky);
        x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
        const cs = pc.cv.style;
        cs.left = (x0 / g.fw * 100).toFixed(4) + '%'; cs.top = (y0 / g.fh * 100).toFixed(4) + '%';
        cs.width = (w / g.fw * 100).toFixed(4) + '%'; cs.height = (h / g.fh * 100).toFixed(4) + '%';
        cs.display = '';
      } else pc.cv.style.display = 'none';
      R.tk = ''; restMove();
    };
    const side = q => ({ farO: q.farO, cur: { name: q.near, pose: q.pose || null, e: mapOf(q.near) }, old: null, k1: 1, sun: q.holes ? q.sun : 0, holes: q.holes || null, shade: q.shade });
    const api = {
      box, wall, canvas: true,
      get wallT() { return wallT; },
      // (before a wall frame: a layered rest that can no longer be shown as layers is given up here, so the frame knows its canvas)
      settle() { if (R.on && !(restBase() && R.spec)) setRest(false); },
      takeHide() { if (R.hide === 1) { R.hide = 2; return true; } return false; },
      restHidden() { if (R.hide && !R.on) { R.cls = false; box.classList.remove('is-rest'); R.hide = 0; } },
      // the worker is gone: everything is painted here again, on canvases of this thread
      relocal() {
        [S, SB, Fk, Tn].forEach(o => { const l = mk(true); o.cv = l.cv; o.c = l.c; o.key = ''; });
        cellKey = ''; cellPath = null;
        if (tEl) tEl.remove();
        tEl = null; wallT = null; wall.style.visibility = '';
        if (R.hide) { R.hide = 0; if (!R.on) { R.cls = false; box.classList.remove('is-rest'); } }
      },
      species(name, instant, p) {
        if (st.cur && st.cur.name === name) { st.cur.pose = p || null; return; }
        const e = mapOf(name);
        st.old = st.cur && !instant ? st.cur : null; st.xt0 = performance.now();
        st.cur = { name, pose: p || null, e };
        if (!e.im) e.p.then(changed);
      },
      frame(wa, wb, x, y, R) {
        if (!isFinite(x) || !isFinite(y) || !isFinite(R)) wb = wa;
        st.fr = wa === wb ? [wa, wa, 0, 0, 0] : [wa, wb, x, y, R];
      },
      colors(shadeRGB, o, fleckRGB, fo, farO = CONFIG.farOpacity) { st.shade = shadeRGB; st.o = o; st.fleck = fleckRGB; st.fo = fo; st.farO = farO; },
      pool(p, sun, dark, holes) { st.pool = p || null; st.sun = holes ? sun : 0; st.dark = p ? dark : 0; st.holes = holes || null; },
      drift(T, y, lean, gust) {
        const g = 1 + 1.2 * gust;
        st.near = [Math.sin(T * 0.33 + 1) * 2.5 * g + Math.cos(y / 1300) * 0.9, Math.cos(T * 0.27) * 1.6 * g + Math.sin(y / 900) * 1.1, -lean * 12, Math.sin(T * 0.41 + 0.6) * 0.8 * g];
        const dx = -(Math.sin(T * 0.33 + 1) * 3.5 * g * 0.6 + Math.cos(y / 1300) * 0.5), dy = -(Math.cos(T * 0.27) * 2.0 * g * 0.6 + Math.sin(y / 900) * 0.6);
        st.far = [dx, dy, lean * 6]; st.fl = [dx, dy, lean * 6];
        if (R.on) restMove();
      },
      // the page rests (nothing but the drift moves): the leaves go on as layers; any other state paints them into the wall
      rest(want) {
        R.spec = want && restBase() ? restReady() : null;
        const on = !!R.spec;
        if (on !== R.on) setRest(on);
        return on;
      },
      get layered() { return R.on; },
      kindleSet(color, o, x, y, rIn, rOut) {
        const a = rIn * 0.8, b = Math.max(a + 2, rIn * 1.05), c = Math.max(b, rOut * 0.82), d = Math.max(c + 2, rOut);
        st.kin = o > 0 && b < rOut ? { color, o, x, y, a, b, c, d } : null;
      },
      leafIn(v) { st.li = v; },
      // true while a page turns (the leaves stand still); false frees the two page lights
      still(on) {
        if (on === st.still) return;
        st.still = on;
        if (!on) {
          // the arriving page's light becomes the open page's (same pose: the first frame at rest composes nothing)
          if (st.x && st.x.k > 0.5) { const t = S; S = SB; SB = t; }
          st.x = null; SB.cv.width = SB.cv.height = 1; SB.key = '';
        } else if (R.on) setRest(false);
      },
      // the turn itself: the light of page A (being left) and of page B (arriving), each { id, shade, o, farO, near, pose,
      // holes, sun }, cross-fading by k. Their branches are fetched here if they are not in yet.
      cross(A0, B0, k) {
        if (!st.x || st.x.ia !== A0.id || st.x.ib !== B0.id) {
          st.x = { ia: A0.id, ib: B0.id, A: side(A0), B: side(B0), oa: A0.o, ob: B0.o, k };
          [st.x.A, st.x.B].forEach(q => { if (!q.cur.e.im) q.cur.e.p.then(changed); });
        }
        st.x.k = k;
      },
      // maps wanted soon (the neighbouring pages' branches) are fetched and decoded ahead; branches further away are let go
      warm(names) {
        names.forEach(n => mapOf(n));
        const keep = new Set(names.concat(st.cur ? [st.cur.name] : [], st.old ? [st.old.name] : [], st.x ? [st.x.A.cur.name, st.x.B.cur.name] : []));
        L.forEach(q => { if (!keep.has(q.near)) dropMap(q.near); });
      },
      busy: () => !!st.old && xk() < 1,
      key() {
        const k = st.kin, f = st.fr, P = st.pool;
        return [st.still && st.x ? `x${st.x.ia}>${st.x.ib}:${st.x.k.toFixed(3)}${st.x.A.cur.e.im ? 1 : 0}${st.x.B.cur.e.im ? 1 : 0}` : '', st.shade.join(), st.o.toFixed(3), st.fleck.join(), st.fo.toFixed(3), st.farO.toFixed(3), st.cur ? nearKey(st.cur) : '', st.old ? xk().toFixed(3) : '',
          st.sun.toFixed(3), st.dark.toFixed(3), st.holes ? st.holes._key : '', P && st.dark > 0 ? `${P.x | 0},${P.y | 0},${P.rx | 0},${P.ry | 0}` : '', R.on ? 'rest' : st.near.map(n2).join() + '|' + st.far.map(n2).join(),
          k ? `${k.color}${k.o.toFixed(2)},${k.x | 0},${k.y | 0},${k.a | 0},${k.d | 0}` : '', f[0] === f[1] ? f[0] : f.map(v => v | 0).join(), st.li.toFixed(3), farE.im ? 1 : 0, fleckE.im ? 1 : 0].join('|');
      },
      // paints the leaf light over the wall that `c` already holds
      paint(c) {
        const g = geo();
        if (R.on && !(restBase() && R.spec)) setRest(false);
        if (R.on) {
          // (the cream margin of a plate lies over the gutter shade and the pools as well: here it goes straight onto the wall)
          if (st.fr[0] === 1) {
            const m = Math.round(g.margin * g.s), ring = pathFor(c);
            ring.rect(0, 0, g.fw, g.fh); ring.rect(m, m, g.fw - 2 * m, g.fh - 2 * m);
            c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.fillStyle = CONFIG.cream; c.fill(ring, 'evenodd');
          }
          restSync(c, g, R.spec); return;
        }
        fit(Fk, g.fw, g.fh);
        /* shade: far canopy + species branch as one group, the sun pools cut out, one tint, one multiply */
        const k1 = xk();
        if (st.old && k1 >= 1) st.old = null;
        c.setTransform(1, 0, 0, 1, 0, 0);
        c.globalCompositeOperation = 'multiply';
        if (st.still && st.x) {
          const X = st.x;
          bake(S, g, X.A); bake(SB, g, X.B);       // (S is already there from the page at rest; SB is composed before the flood starts)
          if (X.k < 0.998) { c.globalAlpha = X.oa * (1 - X.k); c.drawImage(S.cv, 0, 0); }
          if (X.k > 0.002) { c.globalAlpha = X.ob * X.k; c.drawImage(SB.cv, 0, 0); }
        } else {
          bake(S, g, { farO: st.farO, cur: st.cur, old: st.old, k1, sun: st.sun, holes: st.holes, shade: st.shade });
          c.globalAlpha = st.o; c.drawImage(S.cv, 0, 0);
        }
        c.globalCompositeOperation = 'source-over';
        /* sunflecks, every pass clipped to the cells that hold one. Quiet inside a shade pool. Where the new colour kindles
           (between the front and the kindle radius) the flecks ARE the new colour: they are recoloured through a small
           colour field (1/8 of the wall), never drawn twice, so no pale rim can show around a kindled fleck */
        if (fleckE.im && st.fo * st.li > 0.003) {
          const x = Fk.c, k = st.kin, P = st.pool && st.dark > 0.003 ? st.pool : null;
          const fpk = st.fl.map(n2).join(), clipP = fleckClip(g, fleckE.im);
          const fk = [st.fleck.join(), fpk, st.li.toFixed(3), k ? `${k.color}${k.o.toFixed(2)},${k.x | 0},${k.y | 0},${k.a | 0},${k.d | 0}` : '', P ? `${st.dark.toFixed(3)},${P.x | 0},${P.y | 0},${P.rx | 0},${P.ry | 0}` : ''].join('|');
          if (fk !== Fk.key) {
            Fk.key = fk;
            x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
            x.save(); x.clip(clipP);
            x.clearRect(0, 0, g.fw, g.fh);
            put(x, g, fleckE.im, flTf);
            x.globalCompositeOperation = 'source-atop';
            if (!k) { x.fillStyle = rgb(st.fleck); x.fillRect(0, 0, g.fw, g.fh); }
            else {
              const K = 8, tw = Math.ceil(g.fw / K), th = Math.ceil(g.fh / K), t = Tn.c, ts = tw / g.SW;
              fit(Tn, tw, th);
              t.setTransform(1, 0, 0, 1, 0, 0); t.globalAlpha = 1; t.globalCompositeOperation = 'source-over'; t.fillStyle = rgb(st.fleck); t.fillRect(0, 0, tw, th);
              const X = k.x * ts, Y = k.y * ts, d = Math.max(1, k.d * ts), at = v => clamp(v * ts / d), col = hex(k.color), ko = k.o.toFixed(3);
              const gr = t.createRadialGradient(X, Y, 0, X, Y, d);
              gr.addColorStop(0, rgb(col, 0)); gr.addColorStop(at(k.a), rgb(col, 0)); gr.addColorStop(Math.max(at(k.a), at(k.b)), rgb(col, ko));
              gr.addColorStop(Math.max(at(k.b), at(k.c)), rgb(col, ko)); gr.addColorStop(1, rgb(col, 0));
              t.fillStyle = gr; t.fillRect(0, 0, tw, th);
              x.drawImage(Tn.cv, 0, 0, tw, th, 0, 0, tw * K, th * K);
            }
            x.restore();
            if (P) {
              x.globalCompositeOperation = 'destination-out';
              x.setTransform(g.s, 0, 0, g.s, 0, 0); x.translate(P.x, P.y); x.scale(Math.max(1, P.rx), Math.max(1, P.ry));
              const gr = x.createRadialGradient(0, 0, 0, 0, 0, 1);
              gr.addColorStop(0, `rgba(0,0,0,${st.dark.toFixed(3)})`); gr.addColorStop(0.6, `rgba(0,0,0,${st.dark.toFixed(3)})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
              x.fillStyle = gr; x.beginPath(); x.arc(0, 0, 1, 0, 7); x.fill();
              x.setTransform(1, 0, 0, 1, 0, 0);
            }
            x.globalCompositeOperation = 'source-over';
          }
          // (a kindled fleck is the new wall colour at nearly full strength, whatever the page's own fleck opacity)
          const fa = k ? lerp(st.fo, Math.max(st.fo, 0.94), k.o) : st.fo;
          c.save(); c.clip(clipP);
          c.globalAlpha = fa * st.li; c.drawImage(Fk.cv, 0, 0);
          c.restore();
        }
        /* the cream page margin lies over the leaf light; between paper and a plate it follows the colour front */
        const f = st.fr;
        if (f[0] > 0.003 || f[1] > 0.003) {
          const m = Math.round(g.margin * g.s), ring4 = pathFor(c);
          ring4.rect(0, 0, g.fw, g.fh); ring4.rect(m, m, g.fw - 2 * m, g.fh - 2 * m);
          c.globalAlpha = 1;
          if (f[0] === f[1]) { c.globalAlpha = f[0]; c.fillStyle = CONFIG.cream; }
          else {
            const cr = hex(CONFIG.cream), gr = c.createRadialGradient(f[2] * g.s, f[3] * g.s, f[4] * 0.70 * g.s, f[2] * g.s, f[3] * g.s, f[4] * 0.90 * g.s);
            gr.addColorStop(0, rgb(cr, f[1])); gr.addColorStop(1, rgb(cr, f[0]));
            c.fillStyle = gr;
          }
          c.fill(ring4, 'evenodd');
        }
        c.globalAlpha = 1;
      },
      destroy() { box.remove(); }
    };
    return api;
  };

  // text pool geometry from the layout boxes of a page's type (offsets, so entrance transforms do not move the pool)
  const layoutBox = (el, host) => {
    if (el.offsetWidth === undefined) {
      // an SVG element (the stamp) has no offset box: take it from its nearest HTML ancestor's layout box plus its client
      // rect inside that ancestor (both ride the same entrance transform, so the pool stays where the layout puts it)
      let par = el.parentElement;
      while (par && par.offsetWidth === undefined) par = par.parentElement;
      const a = el.getBoundingClientRect();
      if (!par || par === host || !host.contains(par)) { const b = host.getBoundingClientRect(); return { x: a.left - b.left, y: a.top - b.top, w: a.width, h: a.height, round: true }; }
      const pb = layoutBox(par, host), pr = par.getBoundingClientRect();
      const kx = pr.width > 0 ? pb.w / pr.width : 1, ky = pr.height > 0 ? pb.h / pr.height : 1;
      return { x: pb.x + (a.left - pr.left) * kx, y: pb.y + (a.top - pr.top) * ky, w: a.width * kx, h: a.height * ky, round: true };
    }
    let x = 0, y = 0, n = el;
    while (n && n !== host) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; }
    if (n !== host) { const a = el.getBoundingClientRect(), b = host.getBoundingClientRect(); x = a.left - b.left; y = a.top - b.top; }
    return { x, y, w: el.offsetWidth, h: el.offsetHeight };
  };
  const poolOf = (items, host, small) => {
    const list = (Array.isArray(items) ? items : [items]).filter(Boolean);
    if (!list.length) return null;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    list.forEach(el => { const b = layoutBox(el, host); if (!b.w || !b.h) return; x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y); x1 = Math.max(x1, b.x + b.w); y1 = Math.max(y1, b.y + b.h); });
    if (x1 < x0) return null;
    const hw = host.clientWidth, hh = host.clientHeight;
    x0 = clamp(x0, 0, hw); x1 = clamp(x1, 0, hw); y0 = clamp(y0, 0, hh); y1 = clamp(y1, 0, hh);
    const w = x1 - x0, h = y1 - y0;
    if (small) return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, rx: w * 0.75 + 50, ry: h * 0.9 + 46 };
    return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, rx: w * 0.72 + 70, ry: h * 0.78 + 60 };
  };

  // sun-pool mask: opaque = shade stays; a soft clear pool around every LINE of green type (never the whole column).
  // Drawn at 1/8 size through one blur: the upscale is the feather, and neighbouring pools melt into one organic shape.
  const holeCache = new Map();
  // the layout box of a block of type (offsets: entrance transforms do not move it)
  const textBox = (el, host) => { const b = layoutBox(el, host); return b.w && b.h ? b : null; };
  // the boxes of the lines of text inside a block, in host px. Client rects are taken relative to the element's own client
  // box and re-based on its layout offsets, so an entrance transform in flight does not move the pool.
  const lineBoxes = (el, host) => {
    const b = textBox(el, host);
    if (!b) return [];
    if (b.round) return [b];                               // the stamp: one round pool, the disc plus the feather
    let out = [];
    try {
      const own = el.getBoundingClientRect();
      if (own.width > 0 && own.height > 0 && !el.querySelector('svg, img, picture, canvas')) {
        const sx = b.w / own.width, sy = b.h / own.height;
        const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), rg = document.createRange();
        const rows = [];
        for (let n = tw.nextNode(); n; n = tw.nextNode()) {
          if (!n.nodeValue || !n.nodeValue.trim()) continue;
          const par = n.parentElement, tf = par ? par.getBoundingClientRect() : null, lay = par ? layoutBox(par, host) : null;
          rg.selectNodeContents(n);
          for (const r of rg.getClientRects()) {
            if (r.width < 2 || r.height < 2) continue;
            // re-base on the text's own parent when it has a layout box (a span that slides in), else on the block
            const q = lay && tf && tf.width > 0 && lay.w > 0
              ? { x: lay.x + (r.left - tf.left) * (lay.w / tf.width), y: lay.y + (r.top - tf.top) * (lay.h / tf.height), w: r.width * (lay.w / tf.width), h: r.height * (lay.h / tf.height) }
              : { x: b.x + (r.left - own.left) * sx, y: b.y + (r.top - own.top) * sy, w: r.width * sx, h: r.height * sy };
            const row = rows.find(o => Math.abs((o.y + o.h / 2) - (q.y + q.h / 2)) < Math.min(o.h, q.h) * 0.5);
            if (row) { const x1 = Math.max(row.x + row.w, q.x + q.w), y1 = Math.max(row.y + row.h, q.y + q.h); row.x = Math.min(row.x, q.x); row.y = Math.min(row.y, q.y); row.w = x1 - row.x; row.h = y1 - row.y; }
            else rows.push(q);
          }
        }
        out = rows.filter(r => r.w > 4 && r.h > 4);
      }
    } catch (e) { out = []; }
    if (!out.length) return [b];
    // a block whose lines fill it anyway (a heading, a short note) keeps its whole box clear as well
    const x0 = Math.min(...out.map(r => r.x)), x1 = Math.max(...out.map(r => r.x + r.w));
    if (x1 - x0 >= b.w * 0.8 || b.w < 220) out.push(b);
    return out;
  };
  const holesOf = (items, host, asCanvas) => {
    const hw = host.clientWidth, hh = host.clientHeight;
    const rects = [];
    (items || []).filter(Boolean).forEach(el => lineBoxes(el, host).forEach(r => rects.push(r)));
    if (!rects.length || !hw || !hh) return asCanvas ? null : '';
    const K = 8, W0 = Math.ceil(hw / K), H0 = Math.ceil(hh / K);
    const key = (asCanvas ? 'cv:' : '') + `${W0}x${H0}:` + rects.map(r => `${r.x | 0},${r.y | 0},${r.w | 0},${r.h | 0}`).join(';');
    if (holeCache.has(key)) return holeCache.get(key);
    const cv = document.createElement('canvas'); cv.width = W0; cv.height = H0;
    const c = cv.getContext('2d');
    // every pool is a stadium (an ellipse, for a single word) around its line: clear to ~9 px outside the type (R4 is read
    // over the type's box dilated by 8 px), then it falls off over 3 sigma (42-66 px): a pool of sun the size of the words,
    // no edge to cut a leaf along, and the wall beyond keeps its shade
    const draw = (blurred) => {
      rects.forEach(r => {
        const sig = clamp(r.h * 0.2, 14, 22), e = 9 + sig * 1.5;
        const x = (r.x - e) / K, y = (r.y - e) / K, w = (r.w + 2 * e) / K, h = (r.h + 2 * e) / K, rad = Math.min(w, h) / 2;
        if (blurred) { c.shadowColor = '#000'; c.shadowBlur = sig * 2 / K; c.shadowOffsetX = W0 * 2; c.shadowOffsetY = 0; }
        c.beginPath();
        if (c.roundRect) c.roundRect(x - (blurred ? W0 * 2 : 0), y, w, h, rad); else c.rect(x - (blurred ? W0 * 2 : 0), y, w, h);
        c.fill();
      });
    };
    if (holeCache.size > 48) holeCache.clear();
    if (asCanvas) {
      // the pools themselves, opaque on a clear canvas (the inverse of the CSS mask): the canvas light cuts them out of its
      // shade with destination-out, which is the same product of (1 - pool) as below
      c.fillStyle = '#000'; draw(true);
      cv._key = key;
      // where the pools are, in the small map's own px (pool + its whole feather), so the light stretches only that part
      let bx0 = W0, by0 = H0, bx1 = 0, by1 = 0;
      rects.forEach(r => { const e = 9 + 22 * 1.5 + 22 * 3.2; bx0 = Math.min(bx0, (r.x - e) / K); by0 = Math.min(by0, (r.y - e) / K); bx1 = Math.max(bx1, (r.x + r.w + e) / K); by1 = Math.max(by1, (r.y + r.h + e) / K); });
      bx0 = clamp(Math.floor(bx0), 0, W0); by0 = clamp(Math.floor(by0), 0, H0); bx1 = clamp(Math.ceil(bx1), bx0 + 1, W0); by1 = clamp(Math.ceil(by1), by0 + 1, H0);
      cv._bb = [bx0, by0, bx1 - bx0, by1 - by0];
      holeCache.set(key, cv);
      return cv;
    }
    c.fillStyle = '#000'; c.fillRect(0, 0, W0, H0);
    c.globalCompositeOperation = 'destination-out';
    draw(true);
    let url = '';
    try { url = cv.toDataURL('image/png'); } catch (e) {}
    holeCache.set(key, url);
    return url;
  };

  /* =====================================================================
     STATIC BOOK (reduced motion, ?static, landscape phones, no GSAP): PAGES' HTML stands alone,
     the engine only lays the still light under every page and tracks the open page.
     ===================================================================== */
  const buildStatic = () => {
    const ac = new AbortController();
    const el = els();
    const lights = [];
    el.sections.forEach((sec, p) => {
      if (!sec) return;
      sec.classList.add('fd-host');
      if (getComputedStyle(sec).position === 'static') sec.classList.add('fd-host--rel');
      const lt = makeLight(sec);
      lt.species(L[p].near, true, poseOf(p));
      lt.colors(hex(L[p].shade), L[p].o, hex(L[p].fleck), foOf(p), farOf(p));
      lt.drift(p * 1.7, p * 500, 0, 0);            // every page gets its own still pose of the same branch
      lights.push({ lt, sec, p });
    });
    const pools = () => lights.forEach(({ lt, sec, p }) => {
      const sun = L[p].pool === 'sun';
      lt.pool(poolOf(el.text[p], sec), sun ? sunOf(p) : 0, sun ? 0 : 1, sun ? holesOf(el.holes[p], sec) : '');
    });
    pools();
    let rz = 0;
    window.addEventListener('resize', () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(pools); }, { signal: ac.signal });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(pools);
    window.addEventListener('load', pools, { once: true, signal: ac.signal });
    let io = null;
    if ('IntersectionObserver' in window) {
      io = new IntersectionObserver(es => es.forEach(en => {
        if (!en.isIntersecting) return;
        const p = el.sections.indexOf(en.target);
        if (p >= 0) { book.u = REST[p]; setPage(p); emit(book.u, p); }
      }), { rootMargin: '-45% 0px -45% 0px' });
      el.sections.forEach(s => s && io.observe(s));
    }
    // The observer only fires when a page crosses the middle band: after an instant jump (a deep link, End, a dragged
    // scrollbar) and below the book it would leave a stale page open. So the page under the viewport's centre is read once
    // the scroll has come to rest; under the last page (the info pages, the footer) the book is on its last page.
    let scT = 0;
    const openAtCentre = () => {
      const mid = innerHeight / 2;
      let p = -1, lastBottom = -1e9;
      el.sections.forEach((sec, i) => {
        if (!sec) return;
        const r = sec.getBoundingClientRect();
        if (r.top <= mid && r.bottom > mid) p = i;
        lastBottom = Math.max(lastBottom, r.bottom);
      });
      if (p < 0 && lastBottom <= mid) p = 5;
      if (p >= 0 && p !== book.page) { book.u = REST[p]; setPage(p); emit(book.u, p); }
    };
    const onRest = () => { clearTimeout(scT); scT = setTimeout(openAtCentre, 120); };
    window.addEventListener('scroll', onRest, { passive: true, signal: ac.signal });
    window.addEventListener('scrollend', openAtCentre, { passive: true, signal: ac.signal });
    setPage(0);
    onRest();
    impl.jumpTo = target => {
      const p = resolvePage(target);
      const sec = el.sections[p];
      if (sec) sec.scrollIntoView({ behavior: 'auto', block: 'start' });
      book.u = REST[p]; setPage(p); emit(book.u, p);
      return Promise.resolve();
    };
    impl.slotRect = p => { const s = el.slots[p]; return s ? s.getBoundingClientRect() : null; };
    impl.place = null;
    impl.refresh = pools;
    readyDone();
    return () => {
      ac.abort(); io && io.disconnect(); clearTimeout(scT);
      lights.forEach(({ lt, sec }) => { lt.destroy(); sec.classList.remove('fd-host', 'fd-host--rel'); });
    };
  };

  const ALIAS = { top: 0, title: 0, melon: 1, dynya: 1, watermelon: 2, arbuz: 2, apricot: 3, abrikos: 3, plum: 4, sliva: 4, buy: 5, finale: 5 };
  const resolvePage = t => {
    if (typeof t === 'number' && isFinite(t)) return clamp(Math.round(t), 0, 5);
    const k = String(t || '').replace(/^#/, '').toLowerCase();
    return k in ALIAS ? ALIAS[k] : (isFinite(parseInt(k, 10)) ? clamp(parseInt(k, 10), 0, 5) : 0);
  };

  /* =====================================================================
     PINNED BOOK
     ===================================================================== */
  const buildPinned = mode => {
    const PHONE = mode === 'pinned-phone';
    const FINE = mqFine.matches;
    const ac = new AbortController();
    const on = (t, ev, fn, opt) => t.addEventListener(ev, fn, Object.assign({ signal: ac.signal }, opt || {}));
    const el = els();
    const stage = el.stage;
    if (!stage) return buildStatic();

    /* --- pin: a tall wrapper with the stage sticky inside (no pin-spacer, survives refresh and bfcache) --- */
    const wrap = document.createElement('div');
    wrap.className = 'fd-pinwrap';
    stage.parentNode.insertBefore(wrap, stage);
    wrap.appendChild(stage);
    stage.classList.add('fd-stage');
    const unit = () => innerHeight * (PHONE ? CONFIG.unit.phone : CONFIG.unit.desktop);
    let span = 1, wrapTop = 0;
    const sizeWrap = () => {
      span = Math.round(U * unit());
      wrap.style.height = `calc(100lvh + ${span}px)`;
      if (!CSS.supports('height', '100lvh')) wrap.style.height = `calc(100vh + ${span}px)`;
      sY = window.scrollY;
      wrapTop = wrap.getBoundingClientRect().top + sY;
    };

    // Stepped navigation (PLAN-info 11): one gesture = one page. The book's picture is then a function of the clock, not of the
    // scroll offset, so no smooth-scroll layer is needed; ?nosnap keeps the old scrubbed book for the judge kit, ?u= freezes it.
    const STEP = !FROZEN && !DEBUG.nosnap;
    let lenis = null, lenisRaf = null, sY = window.scrollY;
    // smooth scrolling exists only for the scrubbed book (?nosnap, a fine pointer). The stepped book never creates it, and the
    // page does not have to ship it: when it is wanted and missing, it is fetched here.
    const startLenis = () => {
      if (lenis || ac.signal.aborted || !window.Lenis) return;
      lenis = new window.Lenis({ lerp: 0.11, smoothWheel: true });
      if (window.gsap) { lenisRaf = t => lenis.raf(t * 1000); window.gsap.ticker.add(lenisRaf); window.gsap.ticker.lagSmoothing(0); }
      if (window.ScrollTrigger) lenis.on('scroll', window.ScrollTrigger.update);
    };
    if (FINE && !FROZEN && !STEP) {
      if (window.Lenis) startLenis();
      else { const sc = document.createElement('script'); sc.src = 'https://cdn.jsdelivr.net/npm/lenis@1.3.30/dist/lenis.min.js'; sc.async = true; sc.onload = startLenis; document.head.appendChild(sc); }
    }
    const scrollPos = () => (lenis ? lenis.scroll : sY);      // cached in the scroll handler: the loop never reads layout
    const yOf = u => wrapTop + span * (u / U);
    const uOfScroll = () => clamp((scrollPos() - wrapTop) / span) * U;
    const setScroll = y => { if (lenis) lenis.scrollTo(y, { immediate: true, force: true }); else { window.scrollTo(0, y); sY = window.scrollY; } };

    /* --- layers --- */
    // the pinned book paints its leaf light into the wall canvas (the fallback maps keep the DOM layers: they need extra masks)
    const CV_LIGHT = !FALLBACK_LIGHT;
    let LAYERS = Q.has('layers') ? Q.get('layers') !== '0' : PHONE;        // (?layers=0 / 1: debug)
    let dbgHold = false;
    // (measurement hooks: switch the resting light between layers and wall, stop the drift where it is)
    FDBook.debug = { get pack() { return { mode: bmMode, w: cw, h: ch, held: frames.map(a => a.filter(e => e && e.bm).map(e => e.key)) }; }, get wall() { return RC ? { on: RC.on, sent: RC.n, done: RC.acks, ms: +RC.ms.toFixed(2), pend: RC.pend } : null; }, get cast() { return { rx0: CB.rx0, hx0: CB.hx0, hy0: CB.hy0, hw: CB.hw, hh: CB.hh, inkR: CB.inkR, inkB: CB.inkB, inkH: CB.inkH, deg: CB.deg }; }, layers: v => { LAYERS = !!v; kick(); }, lowin: v => { lowIn = +v; lastWall = ''; kick(); }, crop: v => { CB.crop = !!v; lastCast = ''; CB.k = ''; kick(); }, hold: v => { dbgHold = !!v; }, w0: v => { W0.off = !v; }, get fast() { return fast; }, get bakeMs() { return +bakeMs.toFixed(2); }, get layered() { return !!light.layered; } };
    // the wall of the stepped book is rastered in a worker (see REMOTE CANVAS); ?u= and ?nosnap paint here, as ?worker=0 does
    const RC = CV_LIGHT && STEP && Q.get('worker') !== '0' ? makeRemote(() => { if (!ac.signal.aborted) wallLocal(); }) : null;
    RCUR = RC;
    const light = CV_LIGHT ? makeCanvasLight(stage, () => ({ SW, SH, s: fdpr, fw, fh, margin }), () => { lastWall = ''; kick(); }, RC, !LAYERS && !Q.has('layers')) : makeLight(stage, { withWall: true });
    const wctx = light.wall.getContext('2d', CV_LIGHT ? { alpha: false } : undefined);
    let tctx = light.wallT ? light.wallT.getContext('2d') : null, tShown = false, tRest = 0, wallReady = !tctx, wallSeen = !tctx, stallAt = 0;
    const GS = 4;
    let gcv, gctx, acv, actx;                             // the flood's soft passes, 1/GS of the wall; gathered in acv and laid on the wall in one stretch
    let lowIn = 1;                                        // (debug: 0 = never, 2 = always)
    let icv = null, ictx = null;                          // large remote walls: the light inside the front (glow, rim), gathered at 1/GS as well
    const mkFlood = () => {
      const one = () => (RC && RC.on && tctx ? RC.canvas(1, 1) : document.createElement('canvas'));
      gcv = one(); gctx = gcv.getContext('2d'); acv = one(); actx = acv.getContext('2d');
      icv = one(); ictx = icv.getContext('2d');
    };
    mkFlood();
    if (RC) RC.onAck = m => {
      wallReady = true;
      // (the first remote frame after a layered rest is on the screen: the layers under it can go)
      if (m.sync) requestAnimationFrame(() => requestAnimationFrame(() => { if (!ac.signal.aborted && CV_LIGHT) light.restHidden(); }));
      kick();
    };
    // the worker failed or stalled: the wall comes back to this thread, on canvases of its own, and is painted at once
    const wallLocal = () => {
      tctx = null; tShown = false; wallReady = wallSeen = true;
      if (CV_LIGHT) light.relocal();
      mkFlood();
      W0.cv = null; W0.c = null; W0.key = W0.pend = '';
      fw = fh = 0; lastWall = '';
      measure(); kick();
    };
    // The cast shadow is composed in `cast` (a scratch canvas) and shown as two multiply layers cut from it: the band beside
    // the pack (castR) and the band under it (castB). The part of the shadow that lies behind the pack's own pixels is not
    // put on the screen at all: a multiply layer costs a software compositor every pixel it covers, shaded or not, and one
    // layer over the pack and its surroundings was most of a frame's compositing on a large screen.
    const cast = document.createElement('canvas');
    const mkBand = () => { const cv = document.createElement('canvas'); cv.className = 'fd-cast'; cv.setAttribute('aria-hidden', 'true'); return cv; };
    // (the bands are read back after each shadow frame, see `inkBox`: kept on the CPU)
    const castR = mkBand(), castB = mkBand(), rctx = castR.getContext('2d', { willReadFrequently: true }), bctx = castB.getContext('2d', { willReadFrequently: true });
    // Each band sits in a clip box of its own (`.fd-castw`, which carries the multiply), and the box is drawn in to the
    // band's own ink on every shadow frame: a compositor that blends on the CPU pays for every pixel of a multiply
    // layer, shaded or not, twice (its own surface, then the blend), and two thirds of a band are empty. Only the box's
    // transform changes (a non-uniform scale, undone on the canvas inside): no layout, and the shadow's pixels are the same.
    const mkClip = cv => { const d = document.createElement('div'); d.className = 'fd-castw'; d.setAttribute('aria-hidden', 'true'); d.appendChild(cv); return d; };
    const clipR = mkClip(castR), clipB = mkClip(castB);
    // A third, very small band: the shade seen THROUGH the pouch's hang hole (top centre of every frame, 0.10 x 0.03 pack
    // heights). The two bands above leave out everything behind the pack's own box, and the hole showed lit paper where the
    // snapshot shows the pack's shade. It lies wholly under the pouch's opaque header and ends where the band beside the pack
    // begins, so none of its edges can show; it is drawn while the pack faces the reader (up to 40 degrees) and stands in its box; empty in the whip, a lift, a drop or a squash.
    const castH3 = mkBand(), hctx = castH3.getContext('2d', { willReadFrequently: true }), clipH = mkClip(castH3);
    castH3.classList.add('fd-cast--hole');
    // (the two bands overlap under the pack's base by OV cast px and cross-fade there, one rising as the other falls: no
    //  edge of either layer carries any shade, so nothing depends on how a compositor snaps two layers that touch)
    const CB = { crop: true, cpx: 1, inkR: null, inkB: null, inkH: null, hx0: 0, hy0: 0, hw: 1, hh: 1, ry0: 0, by0: 0, bw: 1, rw: 1, rwN: 1, rwW: 1, rx0: 0, ov: 12, wide: false, k: '' };      // band geometry, in cast px
    const turn = div('fd-turn');
    const canvas = document.createElement('canvas'); canvas.className = 'fd-pack';
    turn.appendChild(canvas);
    const chipsLayer = div('fd-chips');
    const hit = document.createElement('button');
    hit.type = 'button'; hit.className = 'pack-hit'; hit.setAttribute('aria-label', 'Хрустнуть');
    stage.append(clipR, clipB, clipH, turn, chipsLayer, hit);
    const ctx = canvas.getContext('2d');
    const sctx = cast.getContext('2d');

    /* --- turntable frames: 0-based k, 0 = front, 18 = +90, 54 = -90; the back half (19..53) does not exist --- */
    const inFront = k => k <= 18 || k >= 54;
    const degOfK = k => (k <= 18 ? k * 5 : (k - 72) * 5);
    const kOfDeg = d => ((Math.round(d / 5) % 72) + 72) % 72;
    // NEVER THE BACK: the -90 deg edge frame (55) shows a third of the back label. Edge-on is always drawn from the +90 deg
    // frame (19: front claims and plain foil), in both directions, in the whip and while a cut waits
    const EDGE_K = 18;
    const pad2 = n => String(n).padStart(2, '0');
    const seqList = f => { const s = A.seq && A.seq[f]; return new Set(((Array.isArray(s) ? s : (s && s.frames) || [])).map(n => n - 1).filter(inFront)); };
    const dirOf = d => (d.endsWith('/') ? d : d + '/');
    // HD frames: decided from the MEASURED slot (measure() calls planHd), for every pose the pack can hold or lean to
    const heroK = kOfDeg(SUN.heroDeg), landK = kOfDeg(SUN.landDeg);
    const LEAN = 10, LAND_LEAN = 0.4;
    const hdReach = (fi, d) => (PHONE ? d === 0 : Math.abs(d) <= LEAN)
      || (fi === 0 && (PHONE ? d === SUN.heroDeg : Math.abs(d - SUN.heroDeg) <= LEAN))
      || (fi === N - 1 && (PHONE ? d === SUN.landDeg : Math.abs(d - SUN.landDeg) <= 5));
    const hdSpec = f => {
      if (SLOW) return null;
      const q = A.seq && A.seq[f];
      if (!q || Array.isArray(q)) return null;
      const s = PHONE ? (q.hd_m || null) : (q.hd || null);
      if (!s || !s.dir) return null;
      const fi = CONFIG.flavors.indexOf(f);
      return { dir: dirOf(s.dir), set: new Set((s.frames || A.hold || []).map(n => n - 1).filter(k => inFront(k) && hdReach(fi, degOfK(k)))) };
    };
    const have = CONFIG.flavors.map(seqList);
    let hd = CONFIG.flavors.map(() => null), hdOn = false, heroHd = false;
    const seqDir = f => dirOf((A.seq && A.seq[f] && A.seq[f].sd && A.seq[f].sd.dir) || `a/seq/${f}/`);
    // A frame is kept as its file (a Blob: a few KB) and, for the flavours a step can draw, as an ImageBitmap decoded and
    // scaled OFF the main thread to the exact device-pixel size of the pack canvas (bm). A frame of the turn is then a plain
    // copy: no decode, no resampling and no scale cache inside the frame that draws it (PLAN-info 12.4).
    const frames = CONFIG.flavors.map(() => new Array(72).fill(null));       // {sd, hd: Blob (or a decoded <img> without fetch/createImageBitmap), bm, key, mk}
    const fronts = CONFIG.flavors.map(f => { const im = new Image(); const q = A.front && A.front[f]; im._src = (q && ((PHONE && q.src_m) || q.src)) || `a/pouch/front_${f}${PHONE ? '_m' : ''}.webp`; im._alt = null; return im; });
    let current = 0, gate = 0, active = 0, started = false, packDirty = true, packReady = false;
    const bootAt = performance.now();
    const jobs = [];
    const SPARSE = new Set([0, 15, 40, 65, 90]);
    CONFIG.flavors.forEach((f, fi) => {
      const hk = kOfDeg(SUN.heroDeg);
      const pass0 = new Set([0, 18, hk, kOfDeg(SUN.heroDeg + 5), kOfDeg(SUN.heroDeg - 5)]);
      for (let k = 0; k < 72; k++) {
        if (!have[fi].has(k) || k === 54) continue;      // (frame 55, the -90 deg edge, shows the back label: never fetched, never drawn)
        const d = Math.abs(degOfK(k));
        // whip frames: every 5 deg near the hold (every 10 deg on phones and slow networks, plus +-5), every 10 deg beyond
        // phones and slow networks get a sparse set (weight budget: 3.5 MB for the whole phone scroll)
        const dd = degOfK(k);
        const want = (PHONE || SLOW) ? (SPARSE.has(d) || (fi === 0 && dd === SUN.heroDeg) || (fi === N - 1 && dd === SUN.landDeg))
          : (d % 10 === 0 || d <= 25);
        if (!want) continue;
        jobs.push({ f: fi, k, hd: false, pass: pass0.has(k) ? 0 : d <= 20 ? 1 : d % 10 === 0 ? 2 : 3 });
      }
    });
    const hdJob = (fi, k) => {
      if (!hd[fi] || !hd[fi].set.has(k) || (frames[fi][k] && frames[fi][k].hd) || jobs.some(j => j.hd && j.f === fi && j.k === k) || loading.has(fi + ':' + k)) return;
      const rest = fi === 0 && k === heroK ? 0 : fi === N - 1 && k === landK ? 0 : Math.abs(degOfK(k));
      jobs.push({ f: fi, k, hd: true, pass: 4 + rest / 100 });
    };
    const loading = new Set();
    const sdBusy = CONFIG.flavors.map(() => 0);        // coarse frames in flight, per flavour (a step waits for them)
    // the slot in device px against the 720 px coarse set: HD as soon as a rest pose would be upscaled at all
    const planHd = () => {
      const need = !SLOW && ch > 720 * 1.03;            // the canvas is the measured slot x DPR (2x, phones 3x): HD as soon as the 720 px set would be upscaled
      if (need && hdOn && !heroHd) adoptHero();          // the hero image had no source picked yet at the first measure
      if (!need || hdOn) return;
      hdOn = true;
      hd = CONFIG.flavors.map(hdSpec);
      hd.forEach((h, fi) => { if (h) h.set.forEach(k => hdJob(fi, k)); });
      adoptHero();
      if (started) pump();
    };
    // the title pose in HD is the page's own hero image (same render, already downloaded and decoded): no second file
    const adoptHero = () => {
      const node = $('.title__slot img') || $('.title__pack');
      const src = node && (node.currentSrc || node.src);
      if (heroHd) return;
      if (!src) { if (node && !node._fdw) { node._fdw = 1; node.addEventListener('load', () => { if (hdOn) adoptHero(); }, { once: true }); } return; }
      heroHd = true;
      const im = new Image(); im.decoding = 'async'; im.src = src;
      (im.decode ? im.decode() : Promise.reject()).then(() => {
        if (im.naturalHeight < Math.min(1000, ch * 0.98) || im.naturalHeight <= 720 || Math.abs(im.naturalWidth / im.naturalHeight - 0.75) > 0.01) return;
        // (no second request for the file: its bitmap is made from the <img> itself, once, and kept while the size holds)
        const slot = frames[0][heroK] || (frames[0][heroK] = {});
        im._keep = true; slot.hd = im; syncBm();
        for (let j = jobs.length - 1; j >= 0; j--) if (jobs[j].hd && jobs[j].f === 0 && jobs[j].k === heroK) jobs.splice(j, 1);
      }, () => { heroHd = false; });
    };
    // how far the pack may lean on a page: the whole +-10 deg, or as far as its HD frames reach when HD is what is on screen
    const leanSpan = p => {
      const f = clamp(p - 1, 0, N - 1), h0 = holdDeg(p), max = p === 5 ? LEAN * LAND_LEAN : LEAN;
      if (!hdOn || !hd[f]) return [-max, max];
      const has = d => hd[f].set.has(kOfDeg(d)) || (f === 0 && d === SUN.heroDeg && heroHd);
      if (!has(h0)) return [-max, max];
      const side = sg => { let r = 0; for (let d = 5; d <= Math.ceil(max / 5) * 5; d += 5) { if (!has(h0 + sg * d)) break; r = Math.min(max, d); } return r; };
      return [-side(-1), side(1)];
    };
    // first screen: coarse melon frames only (+ on desktop the HD frame of the title pose and its two neighbours);
    // gate 1 = the reader moved: everything coarse + HD of the flavour on screen; gate 2 = coarse set in: HD of the rest
    const nearHero = k => { const d = Math.abs(k - heroK); return Math.min(d, 72 - d) <= 2; };
    const allowed = j => {
      // (the whole coarse melon set: the reader's first step must find every frame of its whip decoded)
      if (gate < 1) return j.f === 0 && (j.hd ? !PHONE && nearHero(j.k) : (STEP || j.pass <= 1));
      // HD: the flavour on screen first, then its neighbours (never more than three flavours in HD)
      return !j.hd || j.f === current || (gate >= 2 && Math.abs(j.f - current) <= 1);
    };
    // HD frames of flavours two or more pages away are dropped (they come back from the HTTP cache when needed)
    const trimHd = () => {
      if (!hdOn) return;
      frames.forEach((arr, fi) => {
        const farAway = Math.abs(fi - current) > 1;
        arr.forEach((e, k) => { if (!e) return; if (farAway && e.hd && !e.hd._keep) { e.hd = null; } });
        if (hd[fi]) hd[fi].set.forEach(k => hdJob(fi, k));
      });
      syncBm();
    };
    const pump = () => {
      while (active < (SLOW ? 3 : 6) && jobs.length) {
        let bi = -1, bs = Infinity;
        for (let j = 0; j < jobs.length; j++) {
          if (!allowed(jobs[j])) continue;
          const d = Math.abs(jobs[j].f - current);
          const s = jobs[j].pass + d * 2.5 + (jobs[j].f < current ? 1 : 0) - (jobs[j].hd && d === 0 ? 2.2 : 0);
          if (s < bs) { bs = s; bi = j; }
        }
        if (bi < 0) return;
        run(jobs.splice(bi, 1)[0]);
      }
    };
    const run = job => {
      const lk = job.f + ':' + job.k;
      if (job.hd) loading.add(lk); else sdBusy[job.f]++;
      active++;
      const fid = CONFIG.flavors[job.f];
      const done = file => {
        active--;
        if (job.hd) loading.delete(lk); else sdBusy[job.f]--;
        if (file && job.hd && Math.abs(job.f - current) > 1) file = null;      // arrived after the reader moved on: not kept
        if (file) { const slot = frames[job.f][job.k] || (frames[job.f][job.k] = {}); slot[job.hd ? 'hd' : 'sd'] = file; syncBm(); }
        pump();
      };
      grab(`${job.hd ? hd[job.f].dir : seqDir(fid)}${pad2(job.k + 1)}.webp`).then(done, () => done(null));
    };
    /* --- bitmaps: every frame a step will draw is decoded and scaled before the step starts --- */
    const BM = !!(window.fetch && window.createImageBitmap && window.Blob);
    // the file of a frame: a Blob (decoded later, off the main thread); without fetch or createImageBitmap, a decoded <img>
    const grab = url => {
      const viaImg = () => { const im = new Image(); im.decoding = 'async'; im.src = url; return (im.decode ? im.decode() : new Promise((res, rej) => { im.onload = res; im.onerror = rej; })).then(() => im); };
      return BM ? fileOf(url).catch(viaImg) : viaImg();
    };
    // how much may be held at the exact size: all frames of three flavours (3); all of the open flavour and of the one ahead
    // plus the rest and sway frames of the one behind (2); the rest and sway frames of all three (1); or those of the open
    // flavour alone (0). The others are held as decoded bitmaps at the file's own size (still no decode in a frame).
    let bmMode = 3, aim = -1;
    const NAT = 540 * 720 * 4;
    const planBm = () => {
      const px = cw * ch * 4, n = PHONE || SLOW ? 9 : 25, ns = PHONE || SLOW ? 4 : 13;
      const dm = navigator.deviceMemory || 8, B = (PHONE ? 160e6 : 240e6) * (dm <= 2 ? 0.4 : dm <= 4 ? 0.7 : 1);
      bmMode = 3 * n * px <= B ? 3 : 2 * n * px + ns * px + (n - ns) * NAT <= B ? 2 : 3 * (ns * px + (n - ns) * NAT) <= B ? 1 : 0;
    };
    const restFrame = (f, k) => { const d = degOfK(k); return Math.abs(d) <= 32 || (f === 0 && Math.abs(d - SUN.heroDeg) <= 12) || (f === N - 1 && Math.abs(d - SUN.landDeg) <= 12); };
    // the bitmap a frame should be held as right now ('' = none: a flavour two or more pages away keeps its files only)
    const wantBm = (f, k, e) => {
      if (!(Math.abs(f - current) <= 1 || f === aim || (e.pin && performance.now() - e.pin < 20000) || (e.hd && e.hd._keep))) return '';
      if (!BM) return 'img';
      if (e.hd && e.hd._keep && cw > 0) return `h${cw}x${ch}`;      // (the title pose in HD: the page's own hero image, made once)
      const exact = cw > 0 && (bmMode === 3 || (bmMode === 2 && (f === current || f === current + 1 || f === aim)) || (restFrame(f, k) && (bmMode >= 1 || f === current)));
      return exact ? `${e.hd ? 'h' : 's'}${cw}x${ch}` : (e.sd ? 'sn' : 'hn');
    };
    const mkQ = []; let mkOn = 0, restAt = -1e9;
    const freeBm = bm => { if (bm) { bm._sil = null; if (bm._small && bm._small.close) bm._small.close(); bm._small = null; if (bm.close) bm.close(); } };
    const makeBm = (file, key) => {
      const m = /^[hs](\d+)x(\d+)$/.exec(key);
      if (!(window.Blob && file instanceof Blob)) {
        // a decoded <img>: used as it is without createImageBitmap; the page's hero image is scaled here, once
        if (!BM || !m) return Promise.resolve(file);
        return createImageBitmap(file, { resizeWidth: +m[1], resizeHeight: +m[2], resizeQuality: 'high' }).catch(() => file);
      }
      // (with it, the frame at the size of the cast-shadow canvas: its silhouette is then made from a few thousand pixels,
      //  not by shrinking the whole frame on the main thread)
      const small = castH > 8 ? { resizeWidth: Math.round(castH * 0.75), resizeHeight: castH, resizeQuality: 'medium' } : null;
      return decodeOff(file, m ? { resizeWidth: +m[1], resizeHeight: +m[2], resizeQuality: 'high' } : null, small).then(r => { if (r.sm) r.bm._small = r.sm; return r.bm; });
    };
    const pumpBm = () => {
      // while a page turns, only what the turn itself is missing is made; refinements (HD, a new size) wait for the page to rest
      const busy = !!(step || book.cut);
      // (a page has just come to rest: the next flavour's 25 frames are decoded one at a time for the first 400 ms, so the
      //  landing's last frames do not share the processor with three decoders; a reader who is already asking for the
      //  next page gets all three at once)
      const lim = !busy && !waiting && !queued && performance.now() - restAt < 400 ? 1 : 3;
      while (mkOn < lim && mkQ.length) {
        let bi = -1, bs = Infinity;
        for (let i = 0; i < mkQ.length; i++) {
          const q = mkQ[i], e = frames[q.f][q.k];
          if (busy && !e.pin && (e.bm || !(q.f === current || q.f === aim))) continue;
          const d = Math.abs(degOfK(q.k)), hold = q.k === 0 || (q.f === 0 && q.k === heroK) || (q.f === N - 1 && q.k === landK);
          const sc = (e.bm ? 1000 : 0) + (q.f === aim ? 0 : q.f === current ? 40 : 80) + (hold ? 0 : q.k === EDGE_K ? 1 : 2 + d / 5);
          if (sc < bs) { bs = sc; bi = i; }
        }
        if (bi < 0) return;
        const q = mkQ.splice(bi, 1)[0], e = frames[q.f][q.k], key = e.mk;
        if (!key || key !== wantBm(q.f, q.k, e)) { e.mk = ''; continue; }
        mkOn++;
        const src = key[0] === 'h' ? e.hd : e.sd || e.hd;
        makeBm(src, key).then(bm => bm, () => null).then(bm => {
          mkOn--;
          if (e.mk === key) e.mk = '';
          if (bm && wantBm(q.f, q.k, e) === key && !ac.signal.aborted) {
            const old = e.bm;
            bm._id = q.f + ':' + q.k + ':' + key; e.bm = bm; e.key = key;
            if (old && old !== bm) freeBm(old);
            castWarm(bm);
            packDirty = true; lastCast = ''; kick();
          } else if (bm && bm !== e.bm) freeBm(bm);      // (no longer wanted as this)
          syncBm();
        });
      }
    };
    // brings every frame's bitmap in line with what it should be held as (cheap: called when a file arrives, when the open
    // flavour changes and when the canvas is resized; never from the frame loop)
    const syncBm = () => {
      const turning = !!(step || book.cut);                // (releasing waits for the page to rest: arrive() syncs again)
      for (let f = 0; f < N; f++) for (let k = 0; k < 72; k++) {
        const e = frames[f][k];
        if (!e || !(e.sd || e.hd)) continue;
        const w = wantBm(f, k, e);
        if (!w) { if (e.bm && !turning) { freeBm(e.bm); e.bm = null; e.key = ''; packDirty = true; } e.mk = ''; continue; }
        if (e.key === w || e.mk === w) continue;
        const queued = !!e.mk;
        e.mk = w;
        if (!queued || !mkQ.some(q => q.f === f && q.k === k)) mkQ.push({ f, k });
      }
      pumpBm();
    };
    const drawable = (f, k) => { const e = frames[f][k]; return !!(e && e.bm); };
    const setAim = f => { if (aim !== f) { aim = f; syncBm(); } };
    const startLoading = () => { if (!started) { started = true; pump(); } };
    // a jump target announced ahead (pointer over the switch, focus, touch): its landing frame is fetched and decoded at once,
    // past the gates, so the cut that follows never waits (one coarse frame, ~25 KB)
    const prefetch = to => {
      const fb = clamp(to - 1, 0, N - 1), ks = [kOfDeg(holdDeg(to)), 0];
      // (their bitmaps are made at once, whichever flavour is open, and kept for 20 s)
      const pinAt = performance.now();
      [EDGE_K, ks[0], 0].forEach(k => { const e = frames[fb][k] || (frames[fb][k] = {}); e.pin = pinAt; });
      syncBm();
      // ... and the target's own foil edge (13 KB): if the cut has to wait edge-on, it waits as the flavour it is turning into
      const ek = EDGE_K;
      const ei = frames[fb][ek] && frames[fb][ek].sd ? -1 : jobs.findIndex(j => !j.hd && j.f === fb && j.k === ek);
      if (ei >= 0) run(jobs.splice(ei, 1)[0]);
      for (const k of ks) {
        if (frames[fb][k] && (frames[fb][k].sd || frames[fb][k].hd)) return;
        const i = jobs.findIndex(j => !j.hd && j.f === fb && j.k === k);
        if (i >= 0) { run(jobs.splice(i, 1)[0]); return; }
      }
    };
    // under the loader's cover the first frames are wanted at once (the loader has already asked for the same files)
    if (window.FDLoader && !window.FDLoader.loaded) startLoading();
    else if (document.readyState === 'complete') setTimeout(startLoading, 30); else on(window, 'load', () => setTimeout(startLoading, 30), { once: true });
    setTimeout(startLoading, 1200);
    // the reader's first move opens the gate; HD for the other flavours follows once the coarse set is in
    const openGate = g => { if (gate < g) { gate = g; if (started) pump(); warmLight(); } };
    // the leaf branches of the pages next to the open one are decoded ahead of the turn (never on the first screen)
    const warmLight = () => { if (CV_LIGHT && gate >= 1 && !FROZEN) { const p = book.cut ? book.cut.to : restIdx; light.warm([p - 1, p, p + 1].filter(i => i >= 0 && i <= 5).map(i => L[i].near)); } };

    // the flat front still: a last resort when a flavour's turntable is not in yet. Drawn only once it is decoded.
    const frontStill = f => {
      const im = fronts[f];
      if (!im._req) {
        im._req = 1; im.decoding = 'async'; im.src = im._src;
        (im.decode ? im.decode() : new Promise((res, rej) => { im.onload = res; im.onerror = rej; })).then(() => { im._ok = 1; packDirty = true; kick(); }, () => {});
      }
      return im._ok ? im : null;
    };
    // nearest loaded frame on the visible half; `sharp` prefers the HD hold frame
    const pick = (f, k, sharp) => {
      const arr = frames[f];
      const e = arr[k];
      if (e && e.bm) return e.bm;
      for (let d = 1; d <= 36; d++) {
        const a = (k + d) % 72, b = (k - d + 72) % 72;
        if (inFront(a) && arr[a] && arr[a].bm) return arr[a].bm;
        if (inFront(b) && arr[b] && arr[b].bm) return arr[b].bm;
      }
      return frontStill(f);
    };

    const holdDeg = p => (p === 0 ? SUN.heroDeg : p === 5 ? SUN.landDeg : 0);

    /* --- layout: the slots are the composition (PAGES); the engine measures them --- */
    let SW = 1, SH = 1, margin = 12, slots = [], maxW = 1, maxH = 1, cw = 0, ch = 0, fw = 0, fh = 0, fdpr = 1, pools = [], holes = [], tboxes = [];
    const INK = 2;                                      // alpha (of 255) from which a cast-shadow pixel counts as shade
    const PADX = 0.55, PADY = 0.22;                     // room around the pack box in the cast-shadow canvas (in pack heights)
    let castH = 1;
    const relRect = node => {
      const s = stage.getBoundingClientRect(), r = node.getBoundingClientRect();
      return { x: r.left - s.left, y: r.top - s.top, w: r.width, h: r.height };
    };
    const defSlot = p => {
      const h = Math.min(SH * (PHONE ? 0.46 : 0.7), SW * (PHONE ? 1.0 : 0.56)), w = h * 0.75;
      const cx = PHONE ? 0.5 : [0.5, 0.6, 0.39, 0.58, 0.42, 0.78][p];
      return p === 5 ? { x: SW * cx - w * 0.3, y: SH * 0.34, w: w * 0.6, h: h * 0.6 } : { x: SW * cx - w / 2, y: SH - h - SH * 0.09, w, h };
    };
    const measure = () => {
      SW = stage.clientWidth; SH = stage.clientHeight;
      sizeWrap();
      // the plate's edge sits on a whole device pixel of the wall canvas and of the CSS frame: a fractional edge is
      // anti-aliased twice during a flood and leaves a hairline of the old colour along the margin
      const wdpr = Math.min(PHONE ? 2 : 1.5, window.devicePixelRatio || 1);
      margin = PHONE ? 7 : Math.round(clamp(SW * 0.011, 10, 18));
      if (Math.round(margin * wdpr) !== margin * wdpr) margin = Math.round(margin / 2) * 2;
      root.style.setProperty('--fd-margin', margin + 'px');
      const cur = els();
      // PAGES unloads far pages (.is-near off hides their images): measure every page in its open layout
      const far = cur.sections.filter(sec => sec && !sec.classList.contains('is-near'));
      far.forEach(sec => sec.classList.add('is-near'));
      slots = cur.slots.map((s, p) => {
        if (!s) return defSlot(p);
        const r = relRect(s);
        if (r.w < 8 || r.h < 8) return slots[p] || defSlot(p);
        // the slot holds the pack's 3:4 frame: fit by height, centre horizontally
        const h = r.h, w = h * 0.75;
        return { x: r.x + (r.w - w) / 2, y: r.y, w, h };
      });
      pools = cur.text.map(t => poolOf(t, stage));
      holes = cur.holes.map((list, p) => (L[p].pool === 'sun' ? holesOf(list, stage, CV_LIGHT) : ''));
      tboxes = cur.holes.map((list, p) => (L[p].pool === 'shade' ? list.flatMap(n => lineBoxes(n, stage)) : null));
      far.forEach(sec => sec.classList.remove('is-near'));
      maxH = Math.max(...slots.map(s => s.h)); maxW = maxH * 0.75;
      // the pack canvas follows the screen up to 2x (3x on phones, whose slot is small), never past 1.5 MP
      const dpr = Math.min(PHONE ? 3 : 2, window.devicePixelRatio || 1, Math.max(1, Math.sqrt(1.5e6 / Math.max(1, maxW * maxH))));
      const w = Math.round(maxW * dpr), h = Math.round(maxH * dpr);
      if (w !== cw || h !== ch) { cw = canvas.width = w; ch = canvas.height = h; }
      turn.style.width = maxW.toFixed(1) + 'px'; turn.style.height = maxH.toFixed(1) + 'px';
      // cast shadow: a small canvas stretched over the pack and its surroundings: the upscale is the penumbra
      castH = 150;
      const scw = Math.round(castH * (0.75 + 2 * PADX)), sch = Math.round(castH * (1 + 2 * PADY));
      if (cast.width !== scw) { cast.width = scw; cast.height = sch; }
      // bands: beside the pack from 0.105 pack heights inside its right edge (the pouch's rounded corners) to as far as the
      // shadow reaches (0.25, or 0.36 while the pack is in the air); under it from 0.13 above its base to the canvas's end
      CB.ry0 = Math.round(castH * (PADY - 0.06)); CB.by0 = Math.round(castH * (PADY + 1 - 0.13));
      CB.ov = Math.round(castH * 0.08);
      CB.bw = Math.round(castH * 0.705); CB.rwN = Math.round(castH * 0.355) + CB.ov; CB.rwW = Math.round(castH * 0.465) + CB.ov;
      if (castR.width !== CB.rwW || castR.height !== sch - CB.ry0) { castR.width = CB.rwW; castR.height = sch - CB.ry0; }
      if (castB.width !== CB.bw || castB.height !== sch - CB.by0) { castB.width = CB.bw; castB.height = sch - CB.by0; }
      const cpx = maxH / castH;
      CB.rw = CB.wide ? CB.rwW : CB.rwN;
      castR.style.width = (CB.rw * cpx).toFixed(2) + 'px'; castR.style.height = (castR.height * cpx).toFixed(2) + 'px';
      castB.style.width = (CB.bw * cpx).toFixed(2) + 'px'; castB.style.height = (castB.height * cpx).toFixed(2) + 'px';
      // (the clip boxes: the largest band, in the same CSS px; they are only ever scaled)
      clipR.style.width = (CB.rwW * cpx).toFixed(2) + 'px'; clipR.style.height = castR.style.height;
      clipB.style.width = castB.style.width; clipB.style.height = castB.style.height;
      CB.hx0 = Math.round(castH * (PADX + 0.375 - 0.06)); CB.hy0 = Math.round(castH * (PADY + 0.078)); CB.hw = Math.round(castH * 0.12); CB.hh = Math.round(castH * 0.05);
      if (castH3.width !== CB.hw || castH3.height !== CB.hh) { castH3.width = CB.hw; castH3.height = CB.hh; }
      castH3.style.width = clipH.style.width = (CB.hw * cpx).toFixed(2) + 'px'; castH3.style.height = clipH.style.height = (CB.hh * cpx).toFixed(2) + 'px';
      CB.cpx = cpx; CB.inkR = CB.inkB = CB.inkH = null;
      CB.k = '';
      fdpr = Math.min(PHONE ? 2 : 1.5, window.devicePixelRatio || 1);
      if (PHONE) fdpr = Math.min(fdpr, Math.sqrt(1e6 / Math.max(1, SW * SH)));
      const sw = Math.round(SW * fdpr), sh = Math.round(SH * fdpr);
      if (sw !== fw || sh !== fh) {
        fw = light.wall.width = sw; fh = light.wall.height = sh;
        if (tctx) { light.wallT.width = sw; light.wallT.height = sh; }
        gcv.width = acv.width = Math.ceil(sw / GS); gcv.height = acv.height = Math.ceil(sh / GS);
        icv.width = gcv.width; icv.height = gcv.height;
      }
      packDirty = true; lastWall = ''; lastCast = ''; lastPack = ''; W0.key = W0.pend = '';
      planBm();
      planHd();
      syncBm();
    };

    /* --- the book as a function of u --- */
    const lerpBox = (a, b, k) => ({ x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), w: lerp(a.w, b.w, k), h: lerp(a.h, b.h, k) });
    const MOVE = 0.26;
    const SWAY = PHONE || SLOW ? 5 : 8;                 // hold sway; the sparse phone set keeps the front frame whole through it
    // returns {box, f, deg, lift}: lift = height above the page in px (drives shadow distance), squash = landing squash
    const packAt = u => {
      let box, f, deg, lift = 0, squash = 0;
      if (u < E0) {
        // title page: hold the hero pose and scale until 0.12, then turn edge-on while gliding to the first plate
        const k = clamp((u - 0.12) / (E0 - 0.12));
        f = 0; deg = lerp(SUN.heroDeg, 90, easeIn2(k));
      } else if (u >= E[4]) {
        f = N - 1; deg = lerp(-90, SUN.landDeg, easeOut3(clamp((u - E[4]) / 0.45)));
      } else {
        const i = Math.min(N - 1, Math.floor((u - E0) / D));
        const t = (u - E[i]) / D;
        f = i;
        if (t < 0.2) deg = lerp(-90, -SWAY, easeOut3(t / 0.2));
        else if (t <= 0.8) deg = SWAY * Math.sin(Math.PI * (t - 0.5) / 0.6);
        else deg = lerp(SWAY, 90, easeIn2((t - 0.8) / 0.2));
      }
      if (u <= E0 + MOVE) box = lerpBox(slots[0], slots[1], easeInOut(clamp((u - 0.12) / (E0 + MOVE - 0.12))));
      else if (u >= E[4] - 0.02) {
        // last page: the pack shrinks to slot size by tf 0.35, hops over and lands in the plum slot at 0.55 with an overshoot
        const tf = u - E[4];
        const ks = easeInOut(clamp((tf + 0.02) / 0.37)), kp = clamp((tf + 0.02) / 0.57);
        const a = slots[4], b = slots[5];
        const e = easeInOut(kp);
        const h = lerp(a.h, b.h, ks), w = h * 0.75;
        const cx = lerp(a.x + a.w / 2, b.x + b.w / 2, e), base = lerp(a.y + a.h, b.y + b.h, e);
        lift = Math.sin(Math.PI * kp) * SH * 0.07 * (kp < 1 ? 1 : 0);
        const s = clamp((tf - 0.55) / 0.16);
        const over = tf >= 0.55 && s < 1 ? Math.sin(s * Math.PI * 2.5) * (1 - s) * 6 : 0;   // ~6 px settle
        squash = tf >= 0.55 && s < 1 ? Math.sin(s * Math.PI) * (1 - s) * 0.035 : 0;
        box = { x: cx - w / 2, y: base - h - lift + over, w, h };
      } else {
        box = slots[N];
        for (let i = 0; i < N - 1; i++) {
          const e = E[i + 1];
          if (u < e - MOVE) { box = slots[i + 1]; break; }
          if (u <= e + MOVE) { box = lerpBox(slots[i + 1], slots[i + 2], easeInOut((u - e + MOVE) / (2 * MOVE))); lift = Math.sin(Math.PI * (u - e + MOVE) / (2 * MOVE)) * 10; break; }
        }
      }
      return { box, f, deg, lift, squash };
    };
    const floodAt = u => {
      for (let j = 4; j >= 0; j--) {
        const s = E[j] - CONFIG.FLOOD.lead;
        if (u >= s) return { from: j, to: j + 1, r: clamp((u - s) / CONFIG.FLOOD.len) };
      }
      return { from: 0, to: 1, r: 0 };
    };
    const emitterOf = box => ({ x: box.x + box.w / 2, y: box.y + box.h * 0.13 });

    /* --- pack canvas: cross-blend by fractional angle, smear + squeeze in the whip, a glint at the edge-on swap --- */
    let lastPack = '', shim = -1;                        // shim 0..1 = a band of light crossing the pack while a step waits for frames
    const drawPack = (f, deg, dirSign, held) => {
      const a = clamp(deg, -90, 90);
      // the two loaded frames around the angle (the set may be sparse): dissolve between them, hold whole frames
      const sharp = Math.abs(a) <= 32;
      const kf = a / 5, i0 = Math.floor(kf + 1e-6);
      const at = i => { const e = frames[f][i === -18 ? EDGE_K : ((i % 72) + 72) % 72]; return e && e.bm ? e : null; };
      let lo = i0, hi = i0 + 1;
      while (lo > -18 && !at(lo)) lo--;
      while (hi < 18 && !at(hi)) hi++;
      const eLo = lo >= -18 ? at(lo) : null, eHi = hi <= 18 ? at(hi) : null;
      const im = e => (e ? e.bm : null);
      let A0 = im(eLo), B0 = im(eHi), frac = 0;
      // Never hold a mix of two poses more than 10 deg apart (it prints the label twice): a sparse set switches whole
      // frames at the midpoint and the box takes the foreshortening in between, so the turn still reads as continuous.
      const gap = (hi - lo) * 5;
      let dA = lo * 5;
      if (A0 && B0) {
        const x = (kf - lo) / (hi - lo);
        frac = gap > 10 ? (x >= 0.5 ? 1 : 0) : gap > 5 ? sstep(0.44, 0.56, x) : sstep(0.38, 0.62, x);
      } else if (!A0 && B0) { A0 = B0; B0 = null; dA = hi * 5; }
      // the turntable of this flavour is not in yet: the flat still stands in, but it is not fetched on the first screen
      // (the page's own hero image is showing there until the first frame is decoded; 56 KB saved on phones)
      if (!A0 && (gate > 0 || performance.now() - bootAt > 3000)) A0 = frontStill(f), dA = 0;
      if (frac <= 0.01) B0 = null;
      else if (frac >= 0.99) { A0 = B0; B0 = null; frac = 0; dA = hi * 5; }
      const TH = 0.14, fore = gap > 10 && A0 ? clamp((Math.abs(Math.cos(a * Math.PI / 180)) + TH) / (Math.abs(Math.cos(dA * Math.PI / 180)) + TH), 0.72, 1.16) : 1;
      const k0 = lo;
      const whip = sstep(62, 88, Math.abs(a));
      const glint = sstep(80, 90, Math.abs(a));
      // a pack that waits edge-on stands still: one whole frame, no smear, no cross-blend
      if (held) { B0 = null; frac = 0; }
      const key = `${f}|${k0}|${frac.toFixed(3)}|${whip > 0.02 ? a.toFixed(1) : ''}|${A0 ? A0._id || A0.src : ''}|${B0 ? B0._id || B0.src : ''}|${cw}|${shim.toFixed(3)}|${held ? 'h' + (held.tint || '') : ''}`;
      // the squeeze of the whip (and the foreshortening between two frames of a sparse set) is the canvas's own transform:
      // the frames are copied into it 1:1 and the compositor does the scaling, about the pack's centre line as before
      const sx = A0 ? lerp(1, 0.92, sstep(72, 90, Math.abs(a))) * fore : 1;
      const sxk = sx === 1 ? '' : `scaleX(${sx.toFixed(4)})`;
      if (A0 && canvas._sx !== sxk) { canvas._sx = sxk; canvas.style.transform = sxk; }
      if (key === lastPack && !packDirty) return A0;
      if (!A0) return null;                                 // nothing decoded for this flavour yet: keep what is on screen
      lastPack = key; packDirty = false;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, cw, ch);
      const smear = held ? 0 : whip * cw * 0.014 * (dirSign || 1) / sx;
      // (a bitmap made for this canvas is copied; one made for another size, or the flat still, is fitted as before)
      // Only the columns that hold the frame are copied (an edge-on frame is a sliver), at whole pixels (a fractional offset
      // is a resampling of the whole frame: five times the cost of a copy).
      const put = (im, alpha, dx) => {
        ctx.globalAlpha = alpha; dx = Math.round(dx);
        if (im.width !== cw || im.height !== ch) { ctx.drawImage(im, dx, 0, cw, ch); return; }
        const q = im._cols, x0 = q ? Math.floor(q[0] * cw) : 0, x1 = q ? Math.ceil(q[1] * cw) : cw;
        if (x1 - x0 >= cw * 0.9) ctx.drawImage(im, dx, 0); else if (x1 > x0) ctx.drawImage(im, x0, 0, x1 - x0, ch, x0 + dx, 0, x1 - x0, ch);
      };
      if (held) {
        put(A0, 1, 0);
        // the target's own edge is not in either: the edge that waits is a silhouette in the target page's deep colour
        if (held.tint) { ctx.globalCompositeOperation = 'source-atop'; ctx.globalAlpha = 0.82; ctx.fillStyle = held.tint; ctx.fillRect(0, 0, cw, ch); ctx.globalCompositeOperation = 'source-over'; }
      } else if (whip > 0.02) {
        put(A0, 1, -smear); put(A0, 0.5, 0); put(A0, 0.34, smear);
        if (B0 && B0 !== A0) put(B0, frac * 0.6, 0);
      } else {
        put(A0, 1, 0);
        if (B0 && B0 !== A0) put(B0, frac, 0);
      }
      if (glint > 0.01) {
        // sun glint running down the foil edge
        ctx.globalCompositeOperation = 'source-atop';
        const g = ctx.createLinearGradient(0, 0, 0, ch);
        const c0 = clamp(0.5 - (Math.abs(a) - 85) * 0.08, 0.05, 0.9);
        g.addColorStop(Math.max(0, c0 - 0.32), 'rgba(255,250,235,0)');
        g.addColorStop(c0, `rgba(255,252,240,${(0.95 * glint).toFixed(3)})`);
        g.addColorStop(Math.min(1, c0 + 0.32), 'rgba(255,250,235,0)');
        // (the glint is filled only where it is not clear, and only over the columns the frame holds)
        const q = A0._cols, gx0 = q ? Math.max(0, Math.floor(q[0] * cw) - Math.ceil(Math.abs(smear)) - 2) : 0, gx1 = q ? Math.min(cw, Math.ceil(q[1] * cw) + Math.ceil(Math.abs(smear)) + 2) : cw;
        const gy0 = Math.floor(Math.max(0, c0 - 0.32) * ch), gy1 = Math.ceil(Math.min(1, c0 + 0.32) * ch);
        ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.fillRect(gx0, gy0, gx1 - gx0, gy1 - gy0);
        ctx.globalCompositeOperation = 'source-over';
      }
      if (shim >= 0) {
        // a soft diagonal band of sun, travelling along the SUN vector across the foil (clipped to the pack's own pixels)
        ctx.globalCompositeOperation = 'source-atop';
        const c0 = lerp(-0.3, 1.3, shim), L0 = Math.hypot(cw, ch);
        const g = ctx.createLinearGradient(0, 0, SUN.x * L0, SUN.y * L0);
        const st = v => clamp(v, 0, 1);
        g.addColorStop(st(c0 - 0.22), 'rgba(255,250,232,0)'); g.addColorStop(st(c0), 'rgba(255,250,232,.34)'); g.addColorStop(st(c0 + 0.22), 'rgba(255,250,232,0)');
        ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.fillRect(0, 0, cw, ch);
        ctx.globalCompositeOperation = 'source-over';
      }
      ctx.globalAlpha = 1;
      if (!packReady) { packReady = true; root.classList.add('fd-pack-ready'); }
      return A0;
    };

    /* --- cast shadow of the current frame in the page's deep colour, along the one SUN vector --- */
    let lastCast = '';
    // A frame's shadow is its silhouette, blurred. The blur is made ONCE per frame (and per radius) in the cast canvas's own
    // space; a shadow frame is then two or three copies of it at the sun's offsets, the contact core and one tint: no blur
    // filter and no downscale of the frame inside a frame of the turn.
    const CAST_BLUR = 'filter' in sctx;
    const silOf = (img, blur) => {
      const W0 = cast.width, H0 = cast.height, H = castH;
      let S = img._sil;
      if (!S || S.w !== W0 || S.h !== H0) {
        const base = document.createElement('canvas'); base.width = W0; base.height = H0;
        const bc = base.getContext('2d', { willReadFrequently: true });
        bc.drawImage(img._small || img, PADX * H, PADY * H, H * 0.75, H);
        // (where the pack's own pixels end on the right: the band beside the pack starts just inside that edge)
        let xr = Math.round((PADX + 0.75) * H);
        try {
          const d = bc.getImageData(0, 0, W0, H0).data;
          scan: for (let x = Math.min(W0 - 1, xr + 2); x >= 0; x--) for (let y = 0; y < H0; y++) if (d[(y * W0 + x) * 4 + 3] > 24) { xr = x + 1; break scan; }
          // (and the columns that hold any of the frame at all, as fractions of its width: an edge-on frame is a sliver, and
          //  only that sliver is copied into the pack canvas)
          let a0 = -1, a1 = -1;
          const X0 = Math.floor(PADX * H), X1 = Math.min(W0, Math.ceil((PADX + 0.75) * H));
          for (let x = X0; x < X1; x++) for (let y = 0; y < H0; y++) if (d[(y * W0 + x) * 4 + 3] > 0) { if (a0 < 0) a0 = x; a1 = x; break; }
          if (a0 >= 0) img._cols = [clamp((a0 - 2 - PADX * H) / (0.75 * H)), clamp((a1 + 3 - PADX * H) / (0.75 * H))];
        } catch (e) {}
        S = img._sil = { w: W0, h: H0, base, xr, m: new Map() };
      }
      if (!CAST_BLUR || blur <= 0) return S.base;
      const bk = blur.toFixed(2);
      let cv = S.m.get(bk);
      if (cv) return cv;
      if (S.m.size >= 6) S.m.delete([...S.m.keys()][2]);        // (the two standing radii stay; the airborne ones rotate)
      cv = document.createElement('canvas'); cv.width = W0; cv.height = H0;
      const c = cv.getContext('2d', { willReadFrequently: true });
      c.filter = `blur(${bk}px)`;
      c.drawImage(S.base, 0, 0);
      try { c.getImageData(0, 0, 1, 1); } catch (e) {}              // rastered now, not inside the first frame that draws it
      S.m.set(bk, cv);
      return cv;
    };
    // (the blur grows with the pack's height above the page in steps of 0.75 cast px: the small lift of a page turn makes no new silhouette)
    const castBlur = airy => castH * (SUN.packBlur * 1.6) + 0.8 + Math.floor(castH * 0.02 * airy / 0.75) * 0.75;
    const castWarm = img => { if (cast.width > 8 && img && img.width) { try { silOf(img, castH * 0.024); silOf(img, castBlur(0)); } catch (e) {} } };
    const drawCast = (img, deg, lift, boxH, deepRGB, long, squashK, top = 0) => {
      const hq = Math.max(1, boxH);
      const dist = (SUN.h.pack * long) + lift / hq * 1.6;        // in pack heights along the vector
      const ox = SUN.packOffset[0] / Math.hypot(SUN.packOffset[0], SUN.packOffset[1]) * dist, oy = SUN.packOffset[1] / Math.hypot(SUN.packOffset[0], SUN.packOffset[1]) * dist * 0.6;
      const key = `${img ? img._id || img.src : ''}|${(deg / 1.5 | 0)}|${ox.toFixed(3)}|${rgb(deepRGB)}|${(lift | 0)}|${squashK.toFixed(2)}|${top.toFixed(2)}|${CB.calm ? 1 : 0}`;
      if (key === lastCast) return;
      lastCast = key;
      const W0 = cast.width, H0 = cast.height, H = castH;
      sctx.setTransform(1, 0, 0, 1, 0, 0);
      sctx.globalCompositeOperation = 'source-over'; sctx.globalAlpha = 1; sctx.filter = 'none';
      sctx.clearRect(0, 0, W0, H0);
      if (!img) { CB.k = ''; CB.inkR = CB.inkB = null; CB.inkH = [0, 0, 1, 1]; if (CB.hOn !== false) { CB.hOn = false; clipH.style.visibility = 'hidden'; } rctx.clearRect(0, 0, castR.width, castR.height); bctx.clearRect(0, 0, castB.width, castB.height); hctx.clearRect(0, 0, CB.hw, CB.hh); return; }
      const px = PADX * H, py = PADY * H;
      const airy = clamp(lift / hq * 6);
      // title page (R4c): the pack stands in front of «хрустит.», so the shade of its top edge has to lie across the letters
      // beside it. A pass of its own, from the top of the silhouette only (it fades out below the shoulder), further along
      // the sun than the wall shade and crisper: the pack is close to the type.
      if (top > 0.01 && CAST_BLUR) {
        const d = 0.062;
        sctx.globalAlpha = 0.42 * top * (1 - airy);
        sctx.drawImage(silOf(img, H * 0.012), SUN.x * d * H, SUN.y * d * H);
        sctx.globalAlpha = 1;
        sctx.globalCompositeOperation = 'destination-out';
        const fg = sctx.createLinearGradient(0, py + H * 0.12, 0, py + H * 0.3);
        fg.addColorStop(0, 'rgba(0,0,0,0)'); fg.addColorStop(1, 'rgba(0,0,0,1)');
        sctx.fillStyle = fg; sctx.fillRect(0, py + H * 0.12, W0, H0);
        sctx.globalCompositeOperation = 'source-over';
      }
      // a wide, faint pass close to the pack (the wall right behind it darkens: this is what crosses the title's letters)
      // (only where the canvas can blur: a crisp second silhouette would read as a double shadow)
      if (CAST_BLUR) {
        const nb = SUN.x * 0.034, nby = SUN.y * 0.034;      // 0.034 pack heights along the sun: the shade leans down-right, no halo on the lit side
        sctx.globalAlpha = 0.45 * (1 - airy);
        sctx.drawImage(silOf(img, H * 0.024), nb * H, nby * H);
      }
      sctx.globalAlpha = 0.5 * (1 - 0.35 * airy);
      sctx.drawImage(silOf(img, castBlur(airy)), ox * H, oy * H);
      // contact core at the base: narrows as the pack turns edge-on, fades while the pack is in the air
      const cosw = Math.abs(Math.cos(deg * Math.PI / 180));
      const cwid = H * 0.75 * (0.14 + 0.72 * cosw) * (1 + squashK * 3);
      sctx.globalAlpha = 0.72 * (1 - airy);
      sctx.save();
      sctx.translate(px + H * 0.375 + ox * H * 0.18, py + H * 0.948);
      sctx.scale(cwid / 2, H * 0.016);
      const g = sctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.6, 'rgba(0,0,0,.55)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      sctx.fillStyle = g; sctx.beginPath(); sctx.arc(0, 0, 1, 0, 7); sctx.fill();
      sctx.restore();
      sctx.globalAlpha = 1;
      sctx.globalCompositeOperation = 'source-in';
      sctx.fillStyle = rgb(deepRGB);
      sctx.fillRect(0, 0, W0, H0);
      sctx.globalCompositeOperation = 'source-over';
      // the two bands on the screen: whole cast pixels, copied 1:1
      const S = img._sil, reach = Math.max(ox, SUN.x * 0.062) * H + 3 * castBlur(airy);
      const wide = reach > 0.25 * H - 2;
      if (wide !== CB.wide) { CB.wide = wide; CB.rw = wide ? CB.rwW : CB.rwN; castR.style.width = (CB.rw * maxH / castH).toFixed(2) + 'px'; CB.k = ''; }
      // rx0 = the left edge of the band beside the pack; the band under the pack ends OV px further right
      CB.rx0 = clamp(Math.round((S ? S.xr : (PADX + 0.75) * H) - 0.105 * H) - CB.ov, 0, W0 - CB.rw);
      const ov = CB.ov, dy = CB.by0 - CB.ry0;
      rctx.globalCompositeOperation = 'source-over';
      rctx.clearRect(0, 0, castR.width, castR.height); rctx.drawImage(cast, CB.rx0, CB.ry0, CB.rw, castR.height, 0, 0, CB.rw, castR.height);
      let fade = rctx.createLinearGradient(0, 0, ov, 0); fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(1, 'rgba(0,0,0,1)');
      rctx.globalCompositeOperation = 'destination-in'; rctx.fillStyle = fade;
      rctx.save(); rctx.beginPath(); rctx.rect(0, dy, ov, castR.height - dy); rctx.clip(); rctx.fillRect(0, dy, ov, castR.height - dy); rctx.restore();
      bctx.globalCompositeOperation = 'source-over';
      bctx.clearRect(0, 0, castB.width, castB.height); bctx.drawImage(cast, CB.rx0 + ov - CB.bw, CB.by0, CB.bw, castB.height, 0, 0, CB.bw, castB.height);
      fade = bctx.createLinearGradient(CB.bw - ov, 0, CB.bw, 0); fade.addColorStop(0, 'rgba(0,0,0,1)'); fade.addColorStop(1, 'rgba(0,0,0,0)');
      bctx.globalCompositeOperation = 'destination-in'; bctx.fillStyle = fade;
      bctx.save(); bctx.beginPath(); bctx.rect(CB.bw - ov, 0, ov, castB.height); bctx.clip(); bctx.fillRect(CB.bw - ov, 0, ov, castB.height); bctx.restore();
      CB.inkR = inkBox(rctx, CB.rw, castR.height); CB.inkB = inkBox(bctx, CB.bw, castB.height); CB.k = '';
      // the hang hole's band (never under the band beside the pack: that one starts further right while the pack faces us)
      hctx.clearRect(0, 0, CB.hw, CB.hh);
      CB.deg = deg;
      const hwN = Math.min(CB.hw, CB.rx0 - CB.hx0);       // (it ends where the band beside the pack begins)
      if (CB.calm && Math.abs(deg) <= 40 && hwN >= 4) { hctx.drawImage(cast, CB.hx0, CB.hy0, hwN, CB.hh, 0, 0, hwN, CB.hh); CB.inkH = inkBox(hctx, hwN, CB.hh) || [0, 0, hwN, CB.hh]; }
      else CB.inkH = [0, 0, 1, 1];
      const hOn = CB.inkH[2] - CB.inkH[0] > 1;
      if (hOn !== CB.hOn) { CB.hOn = hOn; clipH.style.visibility = hOn ? '' : 'hidden'; }
    };
    // the box of a band that holds any shade at all, in band px [x0, y0, x1, y1] (one px of margin); null = keep the whole band
    const inkBox = (c, w, h) => {
      let d;
      if (!CB.crop) return null;
      try { d = c.getImageData(0, 0, w, h).data; } catch (e) { return null; }
      let x0 = w, x1 = -1, y0 = -1, y1 = -1;
      for (let y = 0, i = 3; y < h; y++) {
        let any = false;
        for (let x = 0; x < w; x++, i += 4) if (d[i] >= INK) { any = true; if (x < x0) x0 = x; if (x > x1) x1 = x; }
        if (any) { if (y0 < 0) y0 = y; y1 = y; }
      }
      if (x1 < 0) return [0, 0, 1, 1];
      return [Math.max(0, x0 - 1), Math.max(0, y0 - 1), Math.min(w, x1 + 2), Math.min(h, y1 + 2)];
    };
    // the bands follow the pack's box (after the shadow is drawn: the band beside the pack follows the frame's own edge)
    const placeCast = box => {
      const u = box.h / castH, sc = box.h / maxH, x0 = box.x - PADX * box.h, y0 = box.y - PADY * box.h;
      const k = `${box.x.toFixed(2)}|${box.y.toFixed(2)}|${box.h.toFixed(2)}|${CB.rx0}|${CB.rw}|${CB.inkR || ''}|${CB.inkB || ''}|${CB.inkH || ''}`;
      if (k === CB.k) return; CB.k = k;
      band(clipR, castR, x0 + CB.rx0 * u, y0 + CB.ry0 * u, sc, CB.inkR, CB.rw, CB.rwW, castR.height);
      band(clipB, castB, x0 + (CB.rx0 + CB.ov - CB.bw) * u, y0 + CB.by0 * u, sc, CB.inkB, CB.bw, CB.bw, castB.height);
      band(clipH, castH3, x0 + CB.hx0 * u, y0 + CB.hy0 * u, sc, CB.inkH, CB.hw, CB.hw, CB.hh);
    };
    // one band: its canvas at (X, Y), `sc` screen px per CSS px, seen through its clip box drawn in to `ink`
    // (w = the band's columns in use, wMax = the clip box's width in band px, h = its rows)
    const band = (clip, cv, X, Y, sc, ink, w, wMax, h) => {
      // (a canvas column is c * w / wMax CSS px wide: the canvas's CSS box is the columns in use, its bitmap the widest band)
      const c = CB.cpx, cxs = c * w / wMax, I = ink || [0, 0, w, h];
      const cx0 = I[0] * cxs, cy0 = I[1] * c, kx = (I[2] - I[0]) * cxs / (wMax * c), ky = (I[3] - I[1]) / h;
      clip.style.transform = `translate3d(${(X + cx0 * sc).toFixed(3)}px, ${(Y + cy0 * sc).toFixed(3)}px, 0) scale(${(sc * kx).toFixed(6)}, ${(sc * ky).toFixed(6)})`;
      cv.style.transform = `scale(${(1 / kx).toFixed(6)}, ${(1 / ky).toFixed(6)}) translate(${(-cx0).toFixed(3)}px, ${(-cy0).toFixed(3)}px)`;
    };

    /* --- the wall canvas: plate + cream margin, flood as light, gutter, pools --- */
    // per-flavour front character: [harmonic, amplitude] x 8, radius easing power, gravity pull, wave shape
    const FRONT = [
      { h: [[2, .08], [3, .06], [5, .04], [4, .03], [7, .02], [9, .012], [11, .008], [13, .006]], pow: 1.0, grav: 0, shape: 0, seed: 5.1 },   // back to paper
      { h: [[3, .15], [2, .06], [5, .035], [4, .03], [7, .018], [9, .012], [11, .008], [13, .005]], pow: 1.35, grav: -0.2, shape: 0, seed: 0.7 },  // melon: slow, thick, 3 lobes, rising from the opening like warm air
      { h: [[2, .15], [5, .06], [3, .045], [7, .035], [9, .02], [4, .015], [11, .01], [13, .006]], pow: 0.8, grav: 0, shape: 1, seed: 2.6, still: 1 },   // watermelon: quick, bursts in two broad lobes (never a jagged map)
      { h: [[9, .058], [5, .05], [14, .034], [3, .045], [2, .03], [7, .022], [19, .014], [23, .008]], pow: 0.95, grav: 0, sweep: 0.16, shape: 0, seed: 4.5 },  // apricot: uneven soft rays (round tips, never a badge), swept along the sun's own direction
      { h: [[2, .07], [3, .075], [5, .035], [4, .03], [7, .02], [6, .015], [9, .01], [11, .008]], pow: 1.15, grav: 0.34, shape: 0, seed: 6.4 },   // plum: heavy, pulled down
      { h: [[2, .09], [3, .07], [5, .045], [4, .03], [7, .022], [9, .014], [11, .01], [13, .006]], pow: 1.05, grav: -0.08, shape: 0, seed: 8.3 }   // cream: an even bloom
    ];
    const SUN_A = Math.atan2(SUN.y, SUN.x);
    const wave = (shape, x) => {
      const s = Math.sin(x);
      if (shape === 1) return Math.sign(s) * Math.pow(Math.abs(s), 2.4) * 1.25;       // fingers
      if (shape === 2) return (2 / Math.PI) * Math.asin(s) * (s > 0 ? 1.25 : 0.75);   // rays
      return s;
    };
    const radial = (F, a, r) => {
      let w = 0;
      const env = 0.45 + 0.55 * clamp(r * 3);
      // (`still`: the leading harmonic keeps its direction while the front grows, so its lobes read as lobes, not as a swirl;
      //  `sweep`: the front runs further along the SUN vector, the way the light itself falls across the page)
      for (let i = 0; i < F.h.length; i++) w += F.h[i][1] * wave(F.shape, F.h[i][0] * a + F.seed * (i + 1) * 1.37 + (F.still && !i ? 0 : r * (i % 2 ? -2.6 : 2.1)));
      const lean = F.grav * Math.sin(a) + (F.sweep ? F.sweep * Math.cos(a - SUN_A) : 0);
      return (1 + w * env) * (1 + lean * clamp(r * 2.2));
    };
    // the front's radius in stage px (the wall canvas, the fleck kindle and the margin frame all follow the same one)
    const frontGeom = (to, r, em) => {
      const F = FRONT[to];
      const farD = Math.hypot(Math.max(em.x, SW - em.x), Math.max(em.y, SH - em.y));
      const Rmax = farD / (1 - 0.34 - (Math.abs(F.grav) + (F.sweep || 0)) * 0.6) * 1.03;
      return { Rmax, R: 14 + (Rmax - 14) * Math.pow(r, F.pow) };
    };
    let lastWall = '';
    // a resting page whose leaves are repainted into the wall (no layers): the wall under them (plate, pools, gutter) is
    // kept, so a drift frame is one copy and the leaves, not the whole wall again
    const W0 = { cv: null, c: null, key: '', pend: '' };
    // one wall frame. Remote (the stepped book): recorded here, rastered in the worker; a frame is skipped, not queued, while
    // the worker still holds the last one. A layered rest (phones) is painted on this thread's wall, under the remote one.
    const drawWall = (from, to, r, em, poolMix, tp = 0) => {
      const remote = !!(RC && RC.on && tctx);
      if (!remote) return paintWall(wctx, '', from, to, r, em, poolMix, tp);
      light.settle();
      const now = performance.now();
      // (a batch that is never answered: twice a second apart, then the wall is painted here)
      if (RC.pend && now - RC.sentAt > 2500) { if (!stallAt) stallAt = now; else if (now - stallAt > 1000) { RC.kill('stall'); return false; } } else stallAt = 0;
      if (light.layered) {
        const did = paintWall(wctx, 'L', from, to, r, em, poolMix, tp);
        if (did && !wallSeen) { wallSeen = true; light.wall.style.visibility = ''; }
        // the remote wall above still shows the last frame of the turn (the same picture): three frames on, it is cleared
        if (tShown) {
          if (++tRest >= 3 && !RC.busy()) { tctx.setTransform(1, 0, 0, 1, 0, 0); tctx.clearRect(0, 0, fw, fh); RC.flush(); tShown = false; }
          forceFrames = Math.max(forceFrames, 2);
        }
        return did;
      }
      tRest = 0;
      if (RC.busy()) { forceFrames = Math.max(forceFrames, 2); return false; }
      const did = paintWall(tctx, 'T', from, to, r, em, poolMix, tp);
      if (did) { RC.flush(light.takeHide()); tShown = true; }
      return did;
    };
    const paintWall = (c, tag, from, to, r, em, poolMix, tp) => {
      const k0 = `${tag}${from}|${to}|${r.toFixed(4)}|${em.x | 0}|${em.y | 0}|${fw}x${fh}|${poolMix.toFixed(3)}|${tp.toFixed(3)}`;
      const key = k0 + (CV_LIGHT ? '#' + light.key() : '');
      if (key === lastWall) return false;
      lastWall = key;
      const s = fdpr, m = Math.round(margin * s);
      c.setTransform(1, 0, 0, 1, 0, 0);
      if (CV_LIGHT && !W0.off && W0.key === k0 && W0.cv && W0.cv.width === fw && W0.cv.height === fh) {
        c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.drawImage(W0.cv, 0, 0);      // (opaque onto opaque: a plain copy)
        light.paint(c); if (light.busy()) forceFrames = Math.max(forceFrames, 2);
        return true;
      }
      c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
      c.fillStyle = CONFIG.cream; c.fillRect(0, 0, fw, fh);
      const done = r >= 1, idle = r <= 0;
      const px0 = m, py0 = m, pw = fw - 2 * m, ph = fh - 2 * m;
      c.fillStyle = L[done ? to : from].wall;
      c.fillRect(px0, py0, pw, ph);
      // title page: the pool of sun the pack stands in. It is painted on the paper, UNDER the leaf light (a wash above the
      // leaves airbrushed their edges away): the leaf shadows stay crisp right up to the pack.
      const sunPool = a => {
        const S0 = slots[0];
        if (!S0 || a <= 0.004) return;
        const rx = Math.min(S0.w * 0.97, SW * 0.53) * s, ry = S0.h * 0.5 * s;
        c.save();
        c.translate((S0.x + S0.w / 2) * s, (S0.y + S0.h * 0.58) * s); c.scale(rx, ry);
        const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
        g.addColorStop(0, `rgba(255,226,150,${(0.2 * a).toFixed(3)})`); g.addColorStop(0.5, `rgba(255,226,150,${(0.1 * a).toFixed(3)})`); g.addColorStop(1, 'rgba(255,226,150,0)');
        c.fillStyle = g; c.beginPath(); c.arc(0, 0, 1, 0, 7); c.fill();
        c.restore();
      };
      if ((done ? to : from) === 0) sunPool(tp);
      if (!done && !idle) {
        const F = FRONT[to];
        const X = em.x * s, Y = em.y * s;
        const G = frontGeom(to, r, em), Rmax = G.Rmax * s, R = G.R * s;
        const deep = to === 0 || to === 5 ? '#C9B38A' : L[to].deep;
        const wallC = L[to].wall, wc = hex(wallC);
        const settle = 1 - sstep(0.8, 1, r);                 // rim and glow die away as the page fills
        const gk = clamp(R / (260 * s), 0.25, 1);           // a small front has a small glow
        const path = pathFor(c);
        for (let i = 0, n = 240; i <= n; i++) {
          const a = i / n * Math.PI * 2, q = R * radial(F, a, r);
          const x = X + Math.cos(a) * q, y = Y + Math.sin(a) * q;
          if (i) path.lineTo(x, y); else path.moveTo(x, y);
        }
        path.closePath();
        c.save();
        // a paper page has no plate edge: its cream runs over the margin (clipping it would leave a hairline of the old plate)
        if (to >= 1 && to <= 4) { c.beginPath(); c.rect(px0, py0, pw, ph); c.clip(); }
        c.lineJoin = 'round';
        // light runs ahead of the front: the new colour spills over the old wall as a wide smooth glow. It is drawn small
        // (1/GS) from a blurred shadow and scaled up, like the front itself, whose edge is therefore soft, never a vector cut.
        // All of it (the glows, the satellite pools, the front) is one colour laid over itself: the passes are gathered at 1/GS
        // and stretched over the wall ONCE (five full-size stretches per frame were most of a flood frame's cost).
        const gw = gcv.width, gh = gcv.height;
        actx.setTransform(1, 0, 0, 1, 0, 0); actx.globalCompositeOperation = 'source-over'; actx.globalAlpha = 1;
        actx.clearRect(0, 0, gw, gh);
        const soft = (sigma, alpha) => {
          gctx.setTransform(1, 0, 0, 1, 0, 0);
          gctx.shadowColor = 'transparent'; gctx.shadowBlur = 0; gctx.shadowOffsetX = 0;
          gctx.clearRect(0, 0, gw, gh);
          gctx.fillStyle = wallC;
          if (sigma > 0) {
            gctx.shadowColor = wallC; gctx.shadowBlur = sigma * 2 / GS; gctx.shadowOffsetX = gw * 2;
            gctx.setTransform(1 / GS, 0, 0, 1 / GS, -gw * 2, 0);
          } else gctx.setTransform(1 / GS, 0, 0, 1 / GS, 0, 0);
          gctx.fill(path);
          actx.setTransform(1, 0, 0, 1, 0, 0); actx.globalAlpha = alpha;
          actx.drawImage(gcv, 0, 0);
        };
        // the light arrives ahead of its source: a feather of ~10 % of the page, then a nearer glow, then the front
        soft(Math.max(70, SW * 0.085) * s * gk, 0.42 * (0.5 + 0.5 * settle));
        soft(48 * s * gk, 0.4 * (0.5 + 0.5 * settle));
        soft(20 * s * gk, 0.45);
        // satellite flecks ahead of the front: soft sun-shaped pools that light up, then get swallowed
        const ang = Math.atan2(SUN.y, SUN.x);
        for (let d = 0; d < 9; d++) {
          const a = F.seed * 2.3 + d * 2.399 + Math.sin(d * 5.1) * 0.4;
          const dk = 0.16 + 0.62 * ((d * 0.618) % 1);
          const dist = Rmax * dk * radial(F, a, r) * 0.9;
          const on = clamp((R - dist * 0.42) / (dist * 0.12)) * clamp((dist * 1.12 - R) / (dist * 0.1) + 1);
          if (on <= 0) continue;
          const rr = (11 + 17 * ((d * 0.37) % 1)) * s * (PHONE ? 0.8 : 1) * (0.6 + 0.4 * on);
          actx.setTransform(1 / GS, 0, 0, 1 / GS, 0, 0); actx.translate(X + Math.cos(a) * dist, Y + Math.sin(a) * dist); actx.rotate(ang); actx.scale(1.45, 1);
          const g = actx.createRadialGradient(0, 0, rr * 0.4, 0, 0, rr);
          g.addColorStop(0, rgb(wc, on.toFixed(3))); g.addColorStop(1, rgb(wc, 0));
          actx.globalAlpha = 1; actx.fillStyle = g; actx.beginPath(); actx.arc(0, 0, rr, 0, 7); actx.fill();
        }
        // the front itself is light, not a shape: while it is young its edge is graded over ~10 % of the page (4 sigma) and
        // only tightens as the page fills; it is never a vector cut and never carries an outline
        const young = 1 - sstep(0.2, 0.36, r);              // a glow at 20 %, a settled edge (rim + meniscus) from ~35 % on
        const sigF = Math.max(2.5, Math.min(R / s * 0.3, SW * 0.026) * young);
        soft(sigF * 2.2 * s, 0.5);
        soft(sigF * s, 1);
        c.globalAlpha = 1;
        c.drawImage(acv, 0, 0, gw, gh, 0, 0, gw * GS, gh * GS);
        c.save();
        c.clip(path);
        // On a large wall painted by the worker (1.7 MP and up) the light inside the front is gathered at 1/GS like the
        // glow outside it, and laid on the wall in one stretch through the front's own full-size clip: two gradients over
        // the whole wall and five wide strokes of the front were a third of a flood frame there, and the flood ran at
        // half the rate of the pack. They are low, smooth washes (the narrowest rim band is 10 px and 8 % strong); the
        // front's edge itself stays the full-size clip. Smaller walls, ?u= and the main-thread wall paint them as before.
        const low = lowIn === 2 || (lowIn === 1 && !!tctx && c === tctx && fw * fh >= 1.7e6);
        const ic = low ? ictx : c;
        if (low) { ic.setTransform(1, 0, 0, 1, 0, 0); ic.globalCompositeOperation = 'source-over'; ic.globalAlpha = 1; ic.clearRect(0, 0, gw, gh); ic.setTransform(1 / GS, 0, 0, 1 / GS, 0, 0); ic.lineJoin = 'round'; }
        // inside, the light is strongest where it comes from: the wall glows toward the emitter (the pack's opening)
        // and is a little brighter again just behind the front; both settle to the plain wall as the page fills
        const lit = hex(L[to].fleck);
        const eg = ic.createRadialGradient(X, Y, 0, X, Y, Math.max(R * 0.95, 60 * s));
        eg.addColorStop(0, rgb(lit, (0.2 * settle).toFixed(3))); eg.addColorStop(0.45, rgb(lit, (0.09 * settle).toFixed(3))); eg.addColorStop(1, rgb(lit, 0));
        ic.fillStyle = eg; ic.fillRect(0, 0, fw, fh);
        const lg = ic.createRadialGradient(X, Y, R * 0.5, X, Y, R * 1.08);
        lg.addColorStop(0, rgb(lit, 0)); lg.addColorStop(0.8, rgb(lit, (0.08 * settle).toFixed(3))); lg.addColorStop(1, rgb(lit, (0.03 * settle).toFixed(3)));
        ic.fillStyle = lg; ic.fillRect(0, 0, fw, fh);
        // the deep rim: a soft falloff of the light at its edge, on the side away from the sun (the lit side stays open)
        const sx0 = X - SUN.x * R * 1.05, sy0 = Y - SUN.y * R * 1.05, sx1 = X + SUN.x * R * 1.05, sy1 = Y + SUN.y * R * 1.05;
        const rimG = ic.createLinearGradient(sx0, sy0, sx1, sy1), dc = hex(deep);
        rimG.addColorStop(0, rgb(dc, 0.25)); rimG.addColorStop(0.45, rgb(dc, 0.6)); rimG.addColorStop(1, rgb(dc, 1));
        ic.strokeStyle = rimG;
        const crisp = 1 - 0.8 * young;                       // rim and meniscus belong to a settled edge: a young, soft front has neither
        [[40, 0.05], [30, 0.06], [21, 0.075], [13, 0.085], [6, 0.08]].forEach(([w, al]) => { ic.globalAlpha = al * settle * crisp; ic.lineWidth = (w + sigF * 1.5) * s; ic.stroke(path); });
        if (low) { ic.globalAlpha = 1; c.globalAlpha = 1; c.drawImage(icv, 0, 0, gw, gh, 0, 0, gw * GS, gh * GS); }
        c.restore();
        // a bright meniscus only where the front faces the sun (upper left), fading out round the sides
        const menG = c.createLinearGradient(sx0, sy0, sx1, sy1);
        menG.addColorStop(0, 'rgba(255,246,224,1)'); menG.addColorStop(0.3, 'rgba(255,246,224,.55)'); menG.addColorStop(0.55, 'rgba(255,246,224,0)'); menG.addColorStop(1, 'rgba(255,246,224,0)');
        c.globalCompositeOperation = 'screen';
        c.globalAlpha = 0.4 * (0.4 + 0.6 * settle) * (1 - young); c.strokeStyle = menG; c.lineWidth = 2 * s;
        c.stroke(path);
        c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
        c.restore();
      }
      if (!done && !idle && to === 0) sunPool(tp * sstep(0.5, 1, r));      // the page turning back into the title: its pool returns with the paper
      // gutter shade on the spine side, cross-fading with the flood
      const gut = (p, a) => {
        if (a <= 0.004) return;
        const w = fw * CONFIG.gutter.w, left = CONFIG.spine[p] === 'l';
        const g = c.createLinearGradient(left ? 0 : fw, 0, left ? w : fw - w, 0);
        const col = hex(L[p].deep);
        g.addColorStop(0, rgb(col, (CONFIG.gutter.a * 2.2 * a).toFixed(3)));
        g.addColorStop(0.35, rgb(col, (CONFIG.gutter.a * 0.9 * a).toFixed(3)));
        g.addColorStop(1, rgb(col, 0));
        c.globalCompositeOperation = 'multiply';
        c.fillStyle = g; c.fillRect(left ? 0 : fw - w, 0, w, fh);
        c.globalCompositeOperation = 'source-over';
      };
      const k = sstep(0.15, 0.85, r);
      gut(from, 1 - k); gut(to, k);
      // pools: a warm lift under green type, a deep pool behind cream type
      const pool = (p, a) => {
        const P = pools[p];
        if (!P || a <= 0.004) return;
        c.save();
        c.translate(P.x * s, P.y * s); c.scale(P.rx * s, P.ry * s);
        const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
        if (L[p].pool === 'shade') {
          const col = hex(L[p].deep);
          const pa = L[p].poolA != null ? L[p].poolA : CONFIG.shadePool;      // plum is dark enough for cream type: its pool only quiets the flecks
          const B = tboxes[p];
          if (B && B.length) {
            // the pool hugs the words (one soft shape around the name and each line), so it adds as little shade as it can
            c.restore();
            const path = pathFor(c), sig = 20 * s, e = (12 + 20) * s;
            B.forEach(b => {
              const x = b.x * s - e, y = b.y * s - e, w = b.w * s + 2 * e, h = b.h * s + 2 * e;
              if (path.roundRect) path.roundRect(x, y, w, h, Math.min(w, h) * 0.4); else path.rect(x, y, w, h);
            });
            c.save();
            c.shadowColor = rgb(col, (pa * a).toFixed(3)); c.shadowBlur = sig * 2; c.shadowOffsetX = fw * 2;
            c.translate(-fw * 2, 0); c.fillStyle = '#000'; c.fill(path);
            c.restore();
            return;
          }
          g.addColorStop(0, rgb(col, (pa * a).toFixed(3))); g.addColorStop(0.55, rgb(col, (pa * 0.92 * a).toFixed(3))); g.addColorStop(1, rgb(col, 0));
        } else {
          if (!L[p].lift) { c.restore(); return; }
          const col = hex(L[p].fleck);
          g.addColorStop(0, rgb(col, (L[p].lift * a).toFixed(3))); g.addColorStop(0.5, rgb(col, (L[p].lift * 0.8 * a).toFixed(3))); g.addColorStop(1, rgb(col, 0));
        }
        c.fillStyle = g; c.beginPath(); c.arc(0, 0, 1, 0, 7); c.fill();
        c.restore();
      };
      pool(from, 1 - poolMix); pool(to, poolMix);
      if (CV_LIGHT && (done || idle) && !light.layered && !FROZEN) {
        // (kept from the second repaint of the same wall on: only a page that rests and drifts pays for the copy)
        if (W0.pend === k0) {
          if (!W0.cv) { W0.cv = c.newPath ? RC.canvas(1, 1, { alpha: false }) : document.createElement('canvas'); W0.c = W0.cv.getContext('2d', { alpha: false }); }
          if (W0.cv.width !== fw || W0.cv.height !== fh) { W0.cv.width = fw; W0.cv.height = fh; }
          W0.c.globalCompositeOperation = 'source-over'; W0.c.globalAlpha = 1; W0.c.drawImage(c.canvas, 0, 0); W0.key = k0;
        } else W0.pend = k0;
      } else if (W0.cv && light.layered) { W0.cv.width = W0.cv.height = 1; W0.key = W0.pend = ''; }
      if (CV_LIGHT) { light.paint(c); if (light.busy()) forceFrames = Math.max(forceFrames, 2); }
      return true;
    };

    /* --- time, input, state --- */
    let T = 0, lastNow = 0, uShown = book.u, leanT = 0, lean = 0, gust = 0, nextGust = 9, gustAt = -99;
    let visible = true, running = false, raf = 0, lastU = -1, forceFrames = 4, crunchAt = -9, lastDeg = 0;
    let driftT = 0, driftAt = 0, dA = [0, 0, 0, 0], fEma = 16.7;
    let calmKey = '', calmAt = 0, fast = false, fails = 0, slowAt = 0, bakeMs = 12;
    let intro = null, leanKey = '', leanLim = [-10, 10];  // intro: {t0, k}
    const chips = [];
    const kick = () => { forceFrames = Math.max(forceFrames, 2); if (!running) loop(); };

    // how much of a page's type is on the page at u (PAGES' windows): its pools of sun and shade come and go with it
    const typeOn = (p, u) => {
      if (p === 0) return 1 - sstep(0.2, 0.4, u);
      if (p === 5) return sstep(0.3, 0.6, u - E[4]);
      const t = (u - E[p - 1]) / D;
      return Math.min(sstep(0.03, 0.22, t), 1 - sstep(0.84, 1.0, t));
    };
    const applyLight = (from, to, r, em, instant, u) => {
      const k = sstep(0.05, 0.9, r);
      const a = L[from], b = L[to];
      light.colors(mix(a.shade, b.shade, k), lerp(a.o, b.o, k), mix(a.fleck, b.fleck, k), lerp(foOf(from), foOf(to), k), lerp(farOf(from), farOf(to), k));
      const sp = r > 0.02 ? b : a;
      light.species(sp.near, instant || FROZEN, poseOf(L.indexOf(sp)));
      const wa = from >= 1 && from <= 4 ? 1 : 0, wb = to >= 1 && to <= 4 ? 1 : 0;
      const G = r > 0 && r < 1 ? frontGeom(to, r, em) : null;
      if (!G) light.frame(r >= 1 ? wb : wa, r >= 1 ? wb : wa);
      // a plate turning back into paper: its margin frame fades out with the front (a ring of frame on a cream page would
      // show as an outline); paper turning into a plate: the frame follows the colour front
      else if (!wb && wa) { const fo = +(1 - sstep(0.1, 0.6, r)).toFixed(2); light.frame(fo, fo); }
      else light.frame(wa, wb, em.x, em.y, G.R);
      const sa = typeOn(from, u), sb = typeOn(to, u);
      const own = sb > sa ? to : from, strength = Math.max(sa, sb);
      light.pool(pools[own], L[own].pool === 'sun' ? strength * sunOf(own) : 0, L[own].pool === 'shade' ? strength : 0, holes[own]);
      // a page turn on the clock: the two pages' own lights cross-fade with the flood (see makeCanvasLight)
      if (CV_LIGHT && (step || book.cut)) {
        light.still(true);
        const sideOf = p => ({ id: p, shade: hex(L[p].shade), o: L[p].o, farO: farOf(p), near: L[p].near, pose: poseOf(p), holes: holes[p] || null, sun: L[p].pool === 'sun' ? sunOf(p) : 0 });
        light.cross(sideOf(from), sideOf(to), k);
      } else if (CV_LIGHT) light.still(false);
      // sunflecks first: the new colour kindles in the flecks ahead of the front
      if (G) {
        const far = Math.hypot(Math.max(em.x, SW - em.x), Math.max(em.y, SH - em.y));
        const rad = far * (0.3 + 0.95 * clamp(r / 0.3));
        light.kindleSet(L[to].wall, clamp(r / 0.05) * (1 - sstep(0.5, 0.8, r)), em.x, em.y, G.R, rad);
      } else light.kindleSet('', 0, 0, 0, 0, 0);
      return sstep(0.3, 0.7, r);
    };

    const place = (box, squash, dropY, breath) => {
      const sc = box.h / maxH;
      const pk = `${box.x.toFixed(2)}|${box.y.toFixed(2)}|${box.h.toFixed(2)}|${squash.toFixed(4)}|${dropY.toFixed(2)}|${breath.toFixed(3)}`;
      if (pk === place._k) return; place._k = pk;
      const sq = 1 - squash;
      // breath = cos(3 deg) foreshortening about the pack's centre line + a hair of lift
      const bx = 1 - 0.0055 * (1 - Math.cos(breath * Math.PI)) - 0.004 * breath, by = -box.h * 0.0022 * breath;
      turn.style.transform = `translate3d(${(box.x + box.w * (1 - bx) / 2).toFixed(2)}px, ${(box.y + dropY + by + box.h * squash).toFixed(2)}px, 0) scale(${(sc * bx * (1 + squash * 0.6)).toFixed(4)}, ${(sc * sq).toFixed(4)}) skewY(${(breath * 0.22).toFixed(3)}deg)`;
      hit.style.transform = `translate3d(${(box.x + box.w * 0.08).toFixed(1)}px, ${(box.y + box.h * 0.06).toFixed(1)}px, 0)`;
      hit.style.width = (box.w * 0.84).toFixed(1) + 'px'; hit.style.height = (box.h * 0.9).toFixed(1) + 'px';
    };

    const render = () => {
      if (!slots.length) measure();
      let u = uShown, page, pack, fl, em, pu = u, restK;
      const cut = book.cut;
      if (cut) {
        const s = 0.45, now = performance.now();
        let k = clamp((now - cut.t0) / cut.ms), wob = 0;
        if (k >= s && !cut.ok) {
          // the landing frame decides; a turntable that never arrives is replaced by the decoded flat still, and only a dead
          // network (6 s) lets the cut go on without one
          if (cut.landed() || (cut.hold0 && now - cut.hold0 > 6000)) cut.ok = true;
          else {
            // edge-on and the landing frame is not decoded yet: hold the clock here, let the new colour breathe at the opening
            if (!cut.hold0) { cut.hold0 = now; frontStill(clamp(cut.to - 1, 0, N - 1)); }
            k = s - 1e-4; cut.t0 = now - k * cut.ms;
            const ht = now - cut.hold0;
            wob = 0.02 * Math.sin(ht / 1000 * Math.PI * 2 / 0.9) * clamp(ht / 600);
            // A held cut is never a foil edge alone on the old wall: the new colour goes on arriving (to about half of the
            // page), and once the page being left has gone (PAGES finishes its exit 700 ms after the tap) the target page
            // opens and its print slides in to about a third. The pack's turn picks up from there when its frame is in.
            cut.rh = 0.5 * easeOut3(clamp(ht / 1100));
            cut.hk = easeInOut(clamp((ht - 340) / 700));
            forceFrames = Math.max(forceFrames, 2);
          }
        }
        const dir = cut.to > cut.from ? 1 : -1;
        const fa = clamp(cut.from - 1, 0, N - 1), fb = clamp(cut.to - 1, 0, N - 1);
        const tgt = slots[cut.to];
        const box = lerpBox(cut.box, tgt, easeInOut(k));
        const deg = k < s ? lerp(cut.deg, dir * 90, easeIn2(k / s)) : lerp(-dir * 90, holdDeg(cut.to), easeOut3((k - s) / (1 - s)));
        // held edge-on: the edge that waits is the TARGET flavour's own (its edge frame is fetched with the landing frame);
        // until that is in, a silhouette in the target's deep colour. Never the old flavour's foil on the new wall.
        let held = null, fNow = k < s ? fa : fb;
        if (cut.hold0 && !cut.ok && fa !== fb) {
          if (drawable(fb, EDGE_K)) { fNow = fb; held = {}; } else held = { tint: toHex(mix(L[cut.to].deep, L[cut.to].wall, 0.25)) };
        }
        pack = { box, f: fNow, deg, lift: Math.sin(Math.PI * k) * 14, squash: 0, held };
        if (k >= s && !cut.em) { cut.em = emitterOf(box); crunchSwap(); }
        // (flood: its own clock from the swap; after a hold it goes on from where the hold left it)
        const rb = clamp((k - s + 0.05) / (1 - s - 0.02)), rb0 = 0.05 / (1 - s - 0.02), rh = Math.max(rb0, cut.rh || 0);
        fl = { from: cut.from, to: cut.to, r: clamp((cut.rh ? rh + (1 - rh) * clamp((rb - rb0) / (1 - rb0)) : rb) + wob) };
        cut.last = pack; cut.pu = null;
        em = cut.em || emitterOf(box);
        // PAGES sees the outgoing page leave, then the target assemble: never an intermediate flavour
        const exitU = dir > 0 ? E[Math.min(4, cut.from)] : E[Math.max(0, cut.from - 1)];
        const entryU = dir > 0 ? E[Math.max(0, cut.to - 1)] : E[Math.min(4, cut.to)];
        pu = k < s ? lerp(cut.u0, exitU, easeIn2(k / s)) : lerp(entryU, REST[cut.to], easeOut3((k - s) / (1 - s)));
        if (dir > 0 && k >= s) pu = Math.max(pu, entryU + 1e-4);
        if (dir < 0 && k >= s) pu = Math.min(pu, entryU - 1e-4);
        // held: the target page has opened (see above), `hu` page units in; the landing goes on from there, never back
        const open = (cut.hk || 0) > 0, hu = (cut.to === 5 ? 0.12 : 0.044) * (cut.hk || 0);
        if (open) pu = dir > 0 ? Math.max(pu, entryU + 1e-4 + hu) : Math.min(pu, entryU - 1e-4 - hu);
        cut.pu = pu;
        page = k < s && !open ? cut.from : cut.to;
        restK = 0;
        if (k >= 1) { book.cut = null; uShown = book.u = REST[cut.to]; restIdx = cut.to; cut.done(); if (STEP) Promise.resolve().then(arrive); }
      } else {
        pack = packAt(u);
        fl = floodAt(u);
        em = emitterOf(packAt(E[fl.from]).box);
        page = pageOf(u);
        restK = 1 - sstep(0.02, 0.16, Math.abs(u - REST[page]));
        if (page === 5 && u >= REST[5]) restK = 1;
      }
      book.u = cut ? pu : u;
      if (!cut && page !== current + 1) { /* flavour for the loader follows the pack */ }
      const loadF = cut ? clamp(cut.to - 1, 0, N - 1) : pack.f;     // the loader follows the pack, and a cut's target from its first frame
      if (loadF !== current) { current = loadF; trimHd(); pump(); }

      /* intro: the already-standing pack drops 6 vh with a shadow squash; the leaves settle */
      let dropY = 0, introLift = 0, introSq = 0, leafIn = 1;
      if (intro) {
        const ms = intro.k != null ? intro.k * CONFIG.introMs : performance.now() - intro.t0;
        const p = clamp((ms - 300) / 700);
        const e = backOut(p, 1.4);
        dropY = -(1 - e) * SH * 0.06; introLift = Math.max(0, -dropY);
        introSq = p > 0.55 && p < 1 ? Math.sin((p - 0.55) / 0.45 * Math.PI) * 0.03 : 0;
        leafIn = easeOut3(clamp(ms / 600));
        book.intro = clamp(ms / CONFIG.introMs);
        if (intro.k == null && ms >= CONFIG.introMs) { intro = null; book.intro = 1; root.classList.remove('fd-intro'); }
      }
      if (light._li !== leafIn) { light._li = leafIn; if (CV_LIGHT) light.leafIn(leafIn); else light.box.style.setProperty('--leaf-in', leafIn.toFixed(3)); }

      /* idle life at rest: breath (cross-blended frames), lean toward the cursor, crunch squash */
      // breath: a 5 s cycle. The turn itself stays on whole frames at rest (a held half-dissolve would ghost the label),
      // so the +-3 deg breath is drawn as the same foreshortening on the pack's box; lean and sway use real frames.
      const breath = Math.sin(T * Math.PI * 2 / 5) * restK;
      const lsk = page + '|' + hdOn + '|' + heroHd;
      if (lsk !== leanKey) { leanKey = lsk; leanLim = leanSpan(page); }
      let deg = pack.deg + clamp(lean * LEAN * (page === 5 ? LAND_LEAN : 1), leanLim[0], leanLim[1]) * restK;
      if (Math.abs(pack.deg) <= 85) deg = clamp(deg, -85, 85);
      const cr = clamp((T - crunchAt) / 0.3);
      const crunchSq = cr < 1 ? Math.sin(cr * Math.PI) * 0.04 : 0;
      const dir = Math.sign(deg - lastDeg) || 1; lastDeg = deg;
      shim = waiting ? ((performance.now() - waiting.t0) / 900) % 1 : -1;
      const img = drawPack(pack.f, deg, dir, pack.held || null);
      const sq = pack.squash + introSq + crunchSq;
      place(pack.box, sq, dropY, breath);

      /* light, wall, shadow */
      const poolMix = applyLight(fl.from, fl.to, fl.r, em, false, pu);
      // the leaf light stands still while a page turns (its two posed maps stay cached under the flood and the whip), and drifts at 30 fps at rest: it moves a fraction of a pixel per frame
      const nowD = performance.now();
      // The page rests when nothing but the drift has moved for a fifth of a second. A resting page's leaves are layers that
      // drift on the compositor at display rate (LAYERS: phones, where a repaint of the wall per drift frame is what a slow
      // CPU cannot afford); elsewhere the wall is repainted with them: every frame when that is cheap, else at 30 fps or less.
      const calmK = `${cut ? 'c' : ''}${step ? 's' : ''}${waiting ? 'w' : ''}${intro ? 'i' : ''}|${pu.toFixed(4)}|${fl.from}|${fl.to}|${fl.r.toFixed(4)}|${poolMix.toFixed(3)}|${SW}x${SH}`;
      if (calmK !== calmKey) { calmKey = calmK; calmAt = nowD; }
      const calm = !cut && !step && !waiting && !intro && !FROZEN && (fl.r <= 0 || fl.r >= 1) && nowD - calmAt > 200;
      const layered = CV_LIGHT && light.rest(LAYERS && calm);
      // (display rate only where a repaint is cheap: under 4 ms on this thread, which a canvas drawn on the GPU is and a
      // software canvas is not, and only while the page holds its frames; three failed tries and it stays at 30 fps)
      if (calm && !layered) {
        if (fast && (bakeMs > 5 || (fEma > 19 && nowD - calmAt > 900))) { fast = false; fails++; slowAt = nowD + 8000 * (1 << fails); }
        else if (!fast && fails < 3 && bakeMs < 4 && fEma < 17.3 && nowD > slowAt && nowD - calmAt > 600) fast = true;
      }
      if (step || cut) { driftAt = nowD; light.drift(dA[0], dA[1], dA[2], dA[3]); }      // (same pose: only a new branch's own pose is applied)
      // (a device that cannot hold 60 fps gets fewer drift frames, so its page turns and taps keep their time)
      else if (FROZEN || layered || nowD - driftAt >= (fast ? 0 : fEma > 40 ? 120 : fEma > 25 ? 66 : 30)) {
        const dtD = driftAt && !dbgHold ? Math.min(0.1, (nowD - driftAt) / 1000) : 0;
        driftT += dtD;
        // stepped book: the scroll offset jumps from page to page and a gust may have ended under the turn; the light
        // glides to its new pose over about a second instead of jumping there at rest
        const ease = STEP && driftAt ? 1 - Math.exp(-dtD / 0.45) : 1;
        driftAt = nowD; dA = [FROZEN ? T : driftT, dA[1] + (scrollPos() - dA[1]) * ease, dA[2] + (lean * restK - dA[2]) * (STEP && dtD ? Math.min(1, ease * 4) : 1), dA[3] + (gust - dA[3]) * (STEP && dtD ? Math.min(1, ease * 4) : 1)];
        light.drift(dA[0], dA[1], dA[2], dA[3]);
      }
      const tW = performance.now();
      if (drawWall(fl.from, fl.to, fl.r, em, poolMix, 1 - clamp((pu / E0 - 0.5) / 0.7)) && calm && !layered) bakeMs += (performance.now() - tW - bakeMs) * 0.1;
      const kk = sstep(0.05, 0.9, fl.r);
      const dusk = PHONE ? 1.08 : 1.4;                                             // Слива is dusk: longer shadows (a phone has no wall beside the pack for them)
      const long = lerp(fl.from === 4 ? dusk : 1, fl.to === 4 ? dusk : 1, kk);
      // (the hang hole's band only while the pack stands in its box: not lifted, dropped or squashed)
      CB.calm = Math.abs(dropY) < 0.5 && sq < 0.002 && pack.lift + introLift < 0.5;
      drawCast(img, deg, pack.lift + introLift, pack.box.h, mix(L[fl.from].deep, L[fl.to].deep, kk), long, sq, cut ? 0 : typeOn(0, u) * clamp(1 - Math.abs(deg - SUN.heroDeg) / 25));
      // on the last page PAGES' own cell shadow takes over as the pack lands (its --f-land runs tf 0.50-0.60)
      const ck = cut ? clamp((performance.now() - cut.t0) / cut.ms) : 0;
      const tfc = cut ? (cut.to === 5 ? 0.5 + 0.1 * sstep(0.8, 1, ck) : cut.from === 5 ? 0.6 - 0.1 * sstep(0, 0.2, ck) : 0) : u - E[4];
      const co = (1 - sstep(0.5, 0.6, tfc)).toFixed(3);
      placeCast(pack.box);
      if (cast._o !== co) { cast._o = co; clipR.style.opacity = clipB.style.opacity = clipH.style.opacity = co; }

      /* hit area: only where the pack is the page's own (title + spreads) */
      const hitOn = !cut && page < 5 && restK > 0.5;
      if (hit._on !== hitOn) { hit._on = hitOn; hit.classList.toggle('is-on', hitOn); hit.tabIndex = hitOn ? 0 : -1; hit.setAttribute('aria-hidden', String(!hitOn)); }

      setPage(page);
      if (pu !== lastU || cut) { lastU = pu; emit(pu, page); }
      // a jump answers the tap everywhere at once: the buy pill, the status line and the browser colour name the target page
      // from the cut's first frame (PAGES listens to fd:page; the page itself opens at the swap, as before)
      if (cut && !cut.told) {
        cut.told = true;
        if (cut.to !== page) {
          const tm = themeMeta(); if (tm) tm.setAttribute('content', L[cut.to].wall);
          document.dispatchEvent(new CustomEvent('fd:page', { detail: { page: cut.to, flavor: flavorOf(cut.to), early: true } }));
        }
      }
    };

    /* --- thrown chips (crunch): gravity, spin, bounce on the base line, contact shadow along SUN, fade after 2.5 s --- */
    const chipList = f => {
      const c = A.chips && A.chips[f];
      const arr = Array.isArray(c) ? c : (c && (c.items || c.list)) || [];
      return arr.map(v => (v && v.src) || (typeof v === 'string' && v.includes('/') ? v : `a/chips/${f}_${v}.webp`));
    };
    const throwChips = () => {
      const f = CONFIG.flavors[current];
      const srcs = chipList(f); if (!srcs.length) return;
      const p = book.cut ? null : packAt(uShown); if (!p) return;
      const b = p.box, n = 5 + Math.floor(Math.random() * 3);
      const deepC = L[book.page].deep;
      for (let i = 0; i < n; i++) {
        const w = b.w * (0.16 + Math.random() * 0.1);
        const im = document.createElement('img'); im.className = 'fd-chip'; im.alt = ''; im.decoding = 'async'; im.src = srcs[(i + (Math.random() * 4 | 0)) % srcs.length];
        im.style.width = w.toFixed(0) + 'px';
        const sh = div('fd-chip__sh'); sh.style.width = (w * 0.9).toFixed(0) + 'px'; sh.style.height = (w * 0.26).toFixed(0) + 'px'; sh.style.backgroundColor = deepC;
        chipsLayer.append(sh, im);
        const side = (i % 2 ? 1 : -1) * (0.5 + Math.random());
        chips.push({ im, sh, w, x: b.x + b.w * (0.35 + Math.random() * 0.3), y: b.y + b.h * 0.12, vx: side * b.w * (0.5 + Math.random() * 0.7), vy: -b.h * (0.75 + Math.random() * 0.55),
                     rot: Math.random() * 360, vr: (Math.random() - 0.5) * 900, ground: b.y + b.h * (0.93 + Math.random() * 0.05), t0: T, landed: 0, bounces: 0 });
      }
      kick();
    };
    const stepChips = dt => {
      const G = SH * 2.6;
      for (let i = chips.length - 1; i >= 0; i--) {
        const c = chips[i];
        if (!c.landed) {
          c.vy += G * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.rot += c.vr * dt;
          if (c.y >= c.ground && c.vy > 0) {
            c.y = c.ground;
            if (c.bounces < 1 && c.vy > SH * 0.5) { c.vy *= -0.28; c.vx *= 0.5; c.vr *= 0.4; c.bounces++; }
            else { c.landed = T; c.vy = 0; }
          }
        }
        const age = T - c.t0, life = c.landed ? T - c.landed : 0;
        const o = c.landed ? 1 - clamp((life - 2.5) / 0.5) : clamp(age / 0.08);
        const hgt = Math.max(0, c.ground - c.y);
        const s = shadowFor(SUN.h.lie + hgt * 0.5);
        c.im.style.transform = `translate3d(${(c.x - c.w / 2).toFixed(1)}px, ${(c.y - c.w * 0.45).toFixed(1)}px, 0) rotate(${c.rot.toFixed(1)}deg)`;
        c.im.style.opacity = o.toFixed(3);
        c.sh.style.transform = `translate3d(${(c.x - c.w * 0.45 + s.x).toFixed(1)}px, ${(c.ground - c.w * 0.02 + s.y * 0.35).toFixed(1)}px, 0) scale(${(1 + hgt / SH * 2).toFixed(3)})`;
        c.sh.style.opacity = (o * 0.55 * (1 - clamp(hgt / (SH * 0.5)) * 0.75)).toFixed(3);
        if (c.landed && life > 3 || c.x < -200 || c.x > SW + 200) { c.im.remove(); c.sh.remove(); chips.splice(i, 1); }
      }
    };
    let activated = false;
    const crunchSwap = () => { if (window.FDSound && !FROZEN) window.FDSound.crunch(0.6); };
    const crunch = () => {
      if (book.cut) return;
      activated = true;
      crunchAt = T;
      throwChips();
      if (window.FDSound) window.FDSound.crunch(1);
      try { if (navigator.vibrate && navigator.userActivation && navigator.userActivation.hasBeenActive) navigator.vibrate(12); } catch (e) {}
      kick();
    };
    on(hit, 'click', crunch);

    /* --- stepped navigation (PLAN-info 11, R13): one gesture = one page. A step plays the whole transition on the clock
           (pack whip, flood, the old page leaving, the new one arriving); input is locked until it has finished. The document's
           scroll offset is only book-keeping inside the book: it is parked on the open page, so that the last page can hand
           over to native scrolling for the pages below, and take the reader back in on the way up. --- */
    const STEP_MS = { fwd: 1150, land: 1250, back: 1000, wait: 1500 };
    let jumpSeq = 0, restIdx = 0, step = null, waiting = null, queued = 0, pendingJump = null, settleTimer = 0, snapAnim = null;
    let touching = false, swapSeen = pageOf(book.u), thudDone = false, fromBelow = false, inputAt = -1e9, wasBelow = false, enterHold = false;
    const cancelSnap = () => { if (snapAnim) { snapAnim.dead = true; snapAnim = null; } };
    const tweenScroll = (y, dur, done) => {
      cancelSnap();
      const y0 = scrollPos();
      if (Math.abs(y - y0) < 1) { done && done(); return; }
      if (lenis) {
        const me = snapAnim = { dead: false };
        lenis.scrollTo(y, { duration: dur, easing: easeInOut, force: true, onComplete: () => { if (!me.dead) { snapAnim = null; done && done(); } } });
        return;
      }
      const me = snapAnim = { dead: false }, t0 = performance.now();
      const stepY = now => {
        if (me.dead) return;
        const k = clamp((now - t0) / (dur * 1000));
        window.scrollTo(0, lerp(y0, y, easeInOut(k)));
        if (k < 1) requestAnimationFrame(stepY); else { snapAnim = null; done && done(); }
      };
      requestAnimationFrame(stepY);
    };
    const y5 = () => yOf(REST[5]);
    const inBook = () => { const y = scrollPos(); return y >= wrapTop - 1 && y <= y5() + 1; };
    const locked = () => !!(step || waiting || book.cut);
    const lockK = () => (step ? (performance.now() - step.t0) / step.dur : book.cut ? (performance.now() - book.cut.t0) / book.cut.ms : 0);
    const lockDir = () => (step ? 1 : book.cut ? Math.sign(book.cut.to - book.cut.from) : waiting ? 1 : 0);
    const syncScroll = () => { if (STEP && !snapAnim && inBook() && Math.abs(scrollPos() - yOf(REST[restIdx])) > 1) setScroll(yOf(REST[restIdx])); };
    // time -> u for one forward step: a monotone cubic through (start, flood begins, flood ends, rest), at rest at both ends.
    // The flood gets the largest share of the time, the outgoing page the smallest: the colour arrives as light, not as a wipe.
    const warpOf = (ts, us) => {
      const n = ts.length, d = [], m = new Array(n).fill(0);
      for (let i = 0; i < n - 1; i++) d.push((us[i + 1] - us[i]) / (ts[i + 1] - ts[i]));
      for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]);
      return t => {
        t = clamp(t); let i = 0; while (i < n - 2 && t > ts[i + 1]) i++;
        const h = ts[i + 1] - ts[i], x = (t - ts[i]) / h, x2 = x * x, x3 = x2 * x;
        return (2 * x3 - 3 * x2 + 1) * us[i] + (x3 - 2 * x2 + x) * h * m[i] + (-2 * x3 + 3 * x2) * us[i + 1] + (x3 - x2) * h * m[i + 1];
      };
    };
    // a forward step plays only on decoded frames: the whole coarse set of the flavour that leaves and of the one that arrives
    // (decoded = held as a bitmap; a flavour two pages away has its files only, and is made drawable when it is aimed at)
    const sdDone = f => !jobs.some(j => !j.hd && j.f === f) && sdBusy[f] === 0 && drawable(f, 0) && frames[f].every(e => !e || !(e.sd || e.hd) || e.bm);
    const fwdReady = to => sdDone(clamp(to - 1, 0, N - 1)) && sdDone(clamp(to - 2, 0, N - 1));
    const startStep = to => {
      const a = restIdx, u0 = REST[a], u1 = REST[to], uA = E[a] - CONFIG.FLOOD.lead, uB = uA + CONFIG.FLOOD.len;
      const w1 = (uA - u0) * 0.75, w2 = (uB - uA) * 1.6, w3 = (u1 - uB), W = w1 + w2 + w3;
      waiting = null;
      step = { from: a, to, t0: performance.now(), dur: to === 5 ? STEP_MS.land : STEP_MS.fwd, f: warpOf([0, w1 / W, (w1 + w2) / W, 1], [u0, uA, uB, u1]) };
      setScroll(yOf(u1));
      kick();
    };
    const stepBy = dir => {
      inputAt = performance.now();
      if (locked()) {
        if (dir === lockDir() && lockK() >= 0.75) {      // at most one step, queued in the last quarter
          queued = dir;
          // (the frames of the page after next are made drawable while this turn ends, so the queued one starts on time)
          const at = step ? step.to : book.cut ? book.cut.to : waiting ? waiting.to : restIdx;
          setAim(clamp(at + dir - 1, 0, N - 1));
        }
        return;
      }
      const to = restIdx + dir;
      if (to < 0 || to > 5) return;
      openGate(1); startLoading();
      if (dir < 0) { impl.jumpTo(to, STEP_MS.back); return; }
      if (fwdReady(to)) { startStep(to); return; }
      // the frames of the page ahead are still arriving: a shimmer of light crosses the pack (no spinner), at most 1.5 s
      const fb = clamp(to - 1, 0, N - 1);
      jobs.forEach(j => { if (!j.hd && (j.f === fb || j.f === clamp(to - 2, 0, N - 1))) j.pass = Math.min(j.pass, -1); });
      if (fb !== current) { current = fb; trimHd(); }
      setAim(clamp(to - 2, 0, N - 1));
      pump();
      waiting = { to, t0: performance.now() };
      pumpBm();
      kick();
    };
    const arrive = () => {
      restAt = performance.now();
      warmLight();
      syncBm();
      if (locked()) return;
      const q = queued, pj = pendingJump; queued = 0; pendingJump = null;
      syncScroll();
      if (pj) { impl.jumpTo(pj.to, pj.ms).then(pj.res); return; }
      if (q) stepBy(q);
    };
    // after a scroll the engine did not make (momentum arriving from the pages below, a dragged scrollbar, find-in-page)
    const settle = () => {
      if (!STEP || locked() || touching || snapAnim) return;
      const y = scrollPos();
      if (y > y5() + 1) { restIdx = 5; fromBelow = true; return; }
      if (y < wrapTop - 1) return;
      const want = yOf(REST[restIdx]);
      if (Math.abs(y - want) <= 1) { fromBelow = false; return; }
      const u = uOfScroll(), i = REST.reduce((b, r, k) => (Math.abs(r - u) < Math.abs(REST[b] - u) ? k : b), 0);
      // the reader's own wheel or finger (momentum arriving from the pages below included) parks on the open page; a scroll
      // nobody gestured (a dragged scrollbar, find-in-page, a script) opens the page it landed on, from below as well
      const mine = performance.now() - inputAt < 2500 || (fromBelow && i >= 4);
      fromBelow = false;
      if (mine) { setScroll(want); return; }
      if (i !== restIdx) impl.jumpTo(i); else setScroll(want);
    };
    const onScroll = () => {
      if (!lenis) sY = window.scrollY;
      if (STEP) {
        if (sY > y5() + 1) { fromBelow = true; wasBelow = true; if (!locked()) restIdx = 5; }
        else if (wasBelow) { wasBelow = false; enterHold = true; }
        clearTimeout(settleTimer); settleTimer = setTimeout(settle, 140);
      } else openGate(1);
      kick();
    };
    on(window, 'scroll', onScroll, { passive: true });
    if (STEP) {
      const overlay = e => !!(e.target && e.target.closest && e.target.closest('[popover], dialog'));
      /* wheel and trackpad: one physical gesture = one stream of wheel events = one page. A stream does not end at the first
         quiet moment: the inertia tail of a trackpad can run for 2-3 s with gaps well over 170 ms on a busy machine. A NEW
         gesture is (a) the first event after 170 ms of quiet whose |delta| RISES sharply against the decaying stream, or
         (b) a wheel notch: after 220 ms of quiet, a full-size delta that has not decayed, or (c) anything after 700 ms of
         quiet. Everything else belongs to the gesture that is running, and that one has already turned its page. */
      let wheelAt = -1e9, wAcc = 0, wUsed = false, wNative = false, wPrev = 0, wMin = 1e9, wRise = 0;
      on(window, 'wheel', e => {
        if (e.ctrlKey || overlay(e)) return;
        const dy = e.deltaY * (e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? innerHeight : 1);
        const now = performance.now(), gap = now - wheelAt, ad = Math.abs(dy), flip = wPrev > 0 && dy * wAcc < 0 && ad >= 4;
        let fresh = gap > 700
          || (gap > 170 && (ad > wPrev * 1.6 + 3 || flip))
          || (gap > 220 && ad >= 40 && ad >= wPrev * 0.98);
        // (d) a second swipe that begins inside the first one's inertia tail, with no quiet gap at all: three events in a
        // row that keep rising and stand above twice the tail's lowest delta. Only once the first swipe's page has turned.
        if (!fresh && wUsed && !locked() && dy * wAcc > 0) {
          wRise = ad > wMin * 2 + 6 && ad >= wPrev ? wRise + 1 : 0;
          if (wRise >= 3) fresh = true;
        } else if (!fresh) wRise = 0;
        wMin = fresh ? ad : Math.min(wMin, ad);
        if (fresh) wRise = 0;
        wheelAt = now; wPrev = ad;
        if (ad > 0) inputAt = now;
        if (fresh) { wAcc = 0; wUsed = false; wNative = false; if (!locked()) syncScroll(); }
        // Back in the book from the pages below: the last page (the buy page) holds until the wheel that brought the reader
        // in has really stopped (half a second of quiet, or it turns round). A wheel that is simply still spinning, regrips and
        // busy-machine gaps included, does not walk the reader straight past the buy page.
        if (enterHold) {
          if (gap > 500 || dy > 0 || restIdx !== 5) enterHold = false;
          else if (inBook()) { if (e.cancelable) e.preventDefault(); wUsed = true; return; }
        }
        if (!inBook()) { wUsed = true; return; }                       // the pages below scroll natively; a stream that began there turns no page
        if (wNative) return;
        if (restIdx === 5 && dy > 0 && !locked() && !wUsed) { wNative = true; return; }   // the last page hands over to native scrolling
        if (e.cancelable) e.preventDefault();
        if (wUsed || Math.abs(e.deltaX) > Math.abs(dy)) return;
        wAcc += dy;
        if (Math.abs(wAcc) < 4) return;
        wUsed = true;
        stepBy(wAcc > 0 ? 1 : -1);
      }, { passive: false });
      /* touch: one swipe (30 px, or a quick flick) = one page. Inside the book the finger never scrolls the document, so the
         browser's bars stay put and nothing can be left between two pages. */
      let ts = null;
      on(window, 'touchstart', e => {
        touching = true; inputAt = performance.now();
        if (e.touches.length > 1 || overlay(e)) { ts = null; return; }
        const t = e.touches[0], inb = inBook();
        if (inb && !locked()) syncScroll();
        ts = { x: t.clientX, y: t.clientY, t0: performance.now(), used: false, native: false, decided: false, outside: !inb };
      }, { passive: true });
      on(window, 'touchmove', e => {
        if (!ts || ts.native) return;
        const t = e.touches[0], dx = t.clientX - ts.x, dy = t.clientY - ts.y;
        if (!ts.decided) {
          ts.decided = true;
          // a touch that began below the book, and a swipe on from the last page, belong to the browser
          if (ts.outside || (restIdx === 5 && !locked() && dy < 0 && Math.abs(dy) >= Math.abs(dx))) { ts.native = true; return; }
        }
        if (e.cancelable) e.preventDefault();
        if (!ts.used && Math.abs(dy) >= 30 && Math.abs(dy) > Math.abs(dx) * 1.2) { ts.used = true; stepBy(dy < 0 ? 1 : -1); }
      }, { passive: false });
      const touchEnd = e => {
        touching = e.touches ? e.touches.length > 0 : false;
        inputAt = performance.now();
        if (ts && !ts.native && !ts.used && e.type === 'touchend' && e.changedTouches && e.changedTouches[0]) {
          const t = e.changedTouches[0], dx = t.clientX - ts.x, dy = t.clientY - ts.y;
          if (performance.now() - ts.t0 < 300 && Math.abs(dy) >= 12 && Math.abs(dy) > Math.abs(dx) * 1.2) stepBy(dy < 0 ? 1 : -1);   // a flick
        }
        if (!touching) { ts = null; clearTimeout(settleTimer); settleTimer = setTimeout(settle, 160); }
      };
      on(window, 'touchend', touchEnd, { passive: true });
      on(window, 'touchcancel', touchEnd, { passive: true });
      /* keys: arrows, Space, PageDown / PageUp turn one page; Home and End open the title and the last page */
      on(window, 'keydown', e => {
        if (e.altKey || e.ctrlKey || e.metaKey || e.defaultPrevented) return;
        const tag = (e.target && e.target.tagName) || '', k = e.key;
        if (/INPUT|TEXTAREA|SELECT/.test(tag) || (e.target && e.target.isContentEditable) || overlay(e)) return;
        if (k === ' ' && /BUTTON|A|SUMMARY/.test(tag)) return;
        const fwd = k === 'PageDown' || k === 'ArrowDown' || (k === ' ' && !e.shiftKey), back = k === 'PageUp' || k === 'ArrowUp' || (k === ' ' && e.shiftKey);
        if (k === 'Home') { e.preventDefault(); inputAt = performance.now(); if (restIdx !== 0 || locked() || !inBook()) impl.jumpTo(0); return; }
        if (!inBook() || (!fwd && !back && k !== 'End')) return;
        if (k === 'End') { if (restIdx === 5 && !locked()) return; e.preventDefault(); inputAt = performance.now(); impl.jumpTo(5); return; }
        if (fwd && restIdx === 5 && !locked()) return;                    // on into the pages below
        e.preventDefault();
        stepBy(fwd ? 1 : -1);
      });
    }

    /* --- time-based cut: one whip + one flood straight to the target, never an intermediate flavour --- */
    impl.jumpTo = (target, ms) => new Promise(res => {
      const to = resolvePage(target);
      openGate(2);
      if (FROZEN) { res(); return; }
      // the same lock as a step: a jump asked for during a transition plays as soon as that one has finished
      if (STEP && locked()) { if (pendingJump) pendingJump.res(); pendingJump = { to, ms, res }; queued = 0; return; }
      cancelSnap();
      const cur = STEP ? (scrollPos() > y5() + 1 ? 5 : restIdx) : book.cut ? book.cut.to : pageOf(uShown);
      const inBook = scrollPos() <= wrapTop + span + 2;
      if (to === cur || !inBook) {
        // same page (or the reader is below the book): just bring the page into view
        if (!inBook) { restIdx = to; fromBelow = false; setScroll(yOf(REST[to])); uShown = REST[to]; kick(); res(); return; }
        restIdx = to;
        tweenScroll(yOf(REST[to]), 0.5, () => { restIdx = to; res(); });
        return;
      }
      // The cut answers the tap at once: the pack starts its whip and the flood kindles while the target's landing frame is
      // fetched first. If that frame is still not decoded when the pack is edge-on, the pack waits there (a foil edge with its
      // glint, the new colour breathing at its opening) and swaps the moment the frame is in: never a blank pack, never a dead tap.
      const fb = clamp(to - 1, 0, N - 1);
      ++jumpSeq;
      // what the pack can land on: its hold frame, the front frame, or (a turntable that never arrives) the decoded flat still
      const landed = () => !!(drawable(fb, kOfDeg(holdDeg(to))) || drawable(fb, 0) || (book.cut && book.cut.hold0 && performance.now() - book.cut.hold0 > 1500 && frontStill(fb)));
      if (!landed()) {
        const ek = EDGE_K;
        jobs.forEach(j => { if (j.f === fb && !j.hd && (j.k === 0 || j.k === kOfDeg(holdDeg(to)) || j.k === ek)) j.pass = -2; });
        prefetch(to); startLoading();
      }
      const prev = book.cut; if (prev) prev.done();
      const p = prev ? prev.last || packAt(uShown) : packAt(uShown);
      book.cut = { from: cur, to, t0: performance.now(), ms: ms || CONFIG.cutMs, box: p.box, deg: clamp(p.deg, -90, 90), u0: prev && prev.pu != null ? prev.pu : uShown, em: null, done: res, landed, ok: false, hold0: 0 };
      restIdx = to; uShown = REST[to];
      setScroll(yOf(REST[to]));
      current = fb; trimHd(); pump(); warmLight();
      kick();
    });
    impl.place = p => { cancelSnap(); book.cut = null; step = null; waiting = null; measure(); restIdx = p; setScroll(yOf(REST[p])); uShown = REST[p]; kick(); };
    impl.slotRect = p => {
      const s = slots[clamp(p | 0, 0, 5)]; if (!s) return null;
      const r = stage.getBoundingClientRect();
      return new DOMRect(r.left + s.x, r.top + s.y, s.w, s.h);
    };
    impl.refresh = () => relayout();
    impl.prefetch = t => { const to = resolvePage(t); if (!FROZEN && to !== pageOf(uShown)) prefetch(to); };
    const hint = e => { const a = e.target && e.target.closest && e.target.closest('[data-jump]'); if (a && a.dataset.jump) impl.prefetch(a.dataset.jump); };
    on(document, 'pointerover', hint, { passive: true });
    on(document, 'touchstart', hint, { passive: true });
    on(document, 'focusin', hint);

    // keyboard: focusing a control on a page that is not open opens that page
    on(stage, 'focusin', e => {
      if (FROZEN || locked() || e.target === hit) return;
      const cur = els();
      const p = cur.sections.findIndex(s => s && s.contains(e.target));
      if (p >= 0 && p !== pageOf(uShown) && Math.abs(uShown - REST[pageOf(uShown)]) < 0.2) { inputAt = performance.now(); impl.jumpTo(p); }
    });

    /* --- lean --- */
    if (FINE && !FROZEN) on(window, 'pointermove', e => { if (e.pointerType === 'mouse') { leanT = clamp((e.clientX / innerWidth - 0.5) * 2, -1, 1); kick(); } }, { passive: true });

    /* --- intro: on every load that opens on the title page, a reload included (PLAN-info 12.1); not after the engine's own
           layout-family reload (REFLOW), which reopens the reader's page as it stood --- */
    const startIntro = () => {
      let want = false, freeze = null;
      if (FROZEN || DEBUG.intro === 0) want = false;
      else if (DEBUG.intro != null && DEBUG.intro > 0 && DEBUG.intro < 1) { want = true; freeze = DEBUG.intro; }
      else if (DEBUG.intro === 1) want = true;
      else want = !REFLOW && !introSeen && location.hash.length < 2;      // (a deep link opens another page: no title intro under it)
      if (!want || scrollPos() > wrapTop + 4) return;
      introSeen = true;
      intro = { t0: performance.now(), k: freeze };
      book.intro = 0;
      root.classList.add('fd-intro');
      const cur = els(), title = cur.title;
      document.dispatchEvent(new CustomEvent('fd:intro', { detail: { duration: CONFIG.introMs, freeze } }));
      if (!title || !title.animate) return;
      const anim = (node, frames, o) => {
        if (!node) return;
        const a = node.animate(frames, Object.assign({ fill: 'backwards', easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }, o));
        if (freeze != null) { a.pause(); a.currentTime = freeze * CONFIG.introMs; }
      };
      const h1 = $('h1', title);
      const words = h1 ? [$('.title__w1 > span', h1) || $$(':scope > span', h1)[0], $('.title__w2 > span', h1) || $$(':scope > span', h1)[1]] : [];
      anim(words[0], [{ transform: 'translateY(0.9em)', clipPath: 'inset(0 0 100% 0)' }, { transform: 'none', clipPath: 'inset(-20% -20% -20% -20%)' }], { duration: 700 });
      anim(words[1], [{ transform: 'translateY(0.9em) rotate(2deg)', clipPath: 'inset(0 0 100% 0)' }, { transform: 'none', clipPath: 'inset(-20% -20% -20% -20%)' }], { duration: 760, delay: 120 });
      $$('.title__spill .chip, .hero__chips .chip', title).forEach((c, i) =>
        anim(c, [{ transform: 'translateY(-5vh) rotate(-8deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 520, delay: 420 + i * 60 }));
      // after the loader the offer (lead, CTA, claims) is already standing under the dissolving cover: no second fade
      if (!(window.FDLoader && window.FDLoader.shown)) $$('.title__copy, .title__claims, .hero__copy, .hero__claims', title).forEach((c, i) =>
        anim(c, [{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: 40 + i * 40, easing: 'ease-out' }));
    };

    /* --- one loop: runs only while the book is on screen and the tab is visible --- */
    const loop = () => {
      if (running) return;
      running = true;
      lastNow = performance.now();
      raf = requestAnimationFrame(tick);
    };
    const tick = now => {
      if (!visible || document.hidden) { running = false; return; }
      const dt = Math.min(0.05, (now - lastNow) / 1000); fEma += (Math.min(200, now - lastNow) - fEma) * 0.08; lastNow = now;
      if (!FROZEN) {
        T += dt;
        if (T > nextGust) { gustAt = T; nextGust = T + 8 + Math.random() * 6; }
        const gp = (T - gustAt) / 1.2;
        gust = gp >= 0 && gp <= 1 ? Math.sin(gp * Math.PI) : 0;
        lean += (leanT - lean) * 0.08;
        if (!book.cut) {
          if (waiting) {
            // the page ahead was not decoded at the gesture: play the step the moment it is; after 1.5 s take the cut (it holds on its own)
            if (fwdReady(waiting.to)) startStep(waiting.to);
            else if (now - waiting.t0 > STEP_MS.wait) { const w = waiting; waiting = null; impl.jumpTo(w.to, STEP_MS.fwd); }
            forceFrames = Math.max(forceFrames, 2);
          }
          if (step) {
            const k = (now - step.t0) / step.dur;
            uShown = k >= 1 ? REST[step.to] : step.f(k);
            if (k >= 1) { restIdx = step.to; step = null; Promise.resolve().then(arrive); }
            forceFrames = Math.max(forceFrames, 2);
          } else if (STEP) {
            // at rest the book shows its open page whatever the scroll offset; past the last page it follows the release zone
            uShown = restIdx === 5 && scrollPos() > y5() + 1 ? Math.max(REST[5], uOfScroll()) : REST[restIdx];
          } else {
            const target = uOfScroll();
            // coarse pointers: ~80 ms damping so a flick does not strobe through frames
            const k = lenis ? 1 : 1 - Math.exp(-dt / 0.08);
            uShown = Math.abs(target - uShown) < 0.0004 ? target : uShown + (target - uShown) * k;
          }
          if (uShown > 0.02) openGate(1);
          if (active === 0 && gate === 1 && !jobs.some(j => !j.hd && j.pass <= 2)) openGate(2);
          // sound: a crunch on every edge-on swap, a soft thud when the pack lands
          const pg = pageOf(uShown);
          if (pg !== swapSeen) { swapSeen = pg; if (activated || (window.FDSound && window.FDSound.enabled)) crunchSwap(); }
          const tf = uShown - E[4];
          if (tf >= 0.55 && !thudDone) { thudDone = true; if (window.FDSound) window.FDSound.thud(); }
          if (tf < 0.4) thudDone = false;
        }
        if (chips.length) stepChips(dt);
      }
      render();
      raf = requestAnimationFrame(tick);
    };
    let io = null;
    if ('IntersectionObserver' in window) {
      io = new IntersectionObserver(es => { visible = es[es.length - 1].isIntersecting; if (visible) loop(); });
      io.observe(stage);
    }
    on(document, 'visibilitychange', () => { if (!document.hidden) loop(); });

    /* --- keep the layout right --- */
    let rz = 0;
    // a resize clears the canvases: measure and redraw in the same frame, so no blank pack or wall is ever presented
    const relayout = () => { measure(); if (!locked()) syncScroll(); render(); kick(); };
    const remeasure = () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(relayout); };
    on(window, 'resize', remeasure);
    on(window, 'orientationchange', remeasure);
    on(window, 'load', remeasure, { once: true });
    on(window, 'pageshow', e => { if (e.persisted) { remeasure(); if (window.ScrollTrigger) window.ScrollTrigger.refresh(); } });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(remeasure);
    [300, 1200].forEach(ms => setTimeout(() => { if (!ac.signal.aborted) relayout(); }, ms));

    measure();
    if (FROZEN) { uShown = book.u; restIdx = pageOf(book.u); openGate(2); }
    else {
      uShown = uOfScroll(); restIdx = REST.reduce((b, r, i) => (Math.abs(r - uShown) < Math.abs(REST[b] - uShown) ? i : b), 0);
      if (STEP) { if (scrollPos() > y5() + 1) { restIdx = 5; fromBelow = true; } else { uShown = REST[restIdx]; syncScroll(); } }
    }
    // the loader (js/loader.js) covers the first visit: the intro starts as the cover begins to dissolve
    if (window.FDLoader && !window.FDLoader.loaded) window.FDLoader.done.then(() => { if (!ac.signal.aborted) startIntro(); });
    else startIntro();
    render();
    loop();
    let tries = 0;
    const waitReady = () => { if ((packReady && wallReady) || ++tries > 30) readyDone(); else setTimeout(waitReady, 50); };
    waitReady();

    return () => {
      ac.abort(); cancelAnimationFrame(raf); cancelAnimationFrame(rz); clearTimeout(settleTimer); cancelSnap(); running = true; visible = false;
      io && io.disconnect();
      if (lenis) { if (lenisRaf && window.gsap) window.gsap.ticker.remove(lenisRaf); lenis.destroy(); }
      const y = uOfScroll();
      if (RC) { RC.destroy(); if (RCUR === RC) RCUR = null; }
      light.destroy(); clipR.remove(); clipB.remove(); clipH.remove(); turn.remove(); chipsLayer.remove(); hit.remove();
      wrap.parentNode.insertBefore(stage, wrap); wrap.remove();
      stage.classList.remove('fd-stage');
      root.classList.remove('fd-pack-ready', 'fd-intro');
      book.cut = null; book.u = y;
    };
  };

  /* ===== boot + rebuild on a change of layout family ===== */
  // A family change (rotating, crossing 760 px, landscape phone, reduced motion) reloads the book on the open page:
  // an in-place teardown left the old smooth-scroll tween fighting the new pin, a reload with the page's hash is clean
  // (PAGES' deep links reopen #melon ... #buy).
  let destroy = null, mode = null;
  // this load is the engine's own reload after a change of layout family (set just before location.reload() below)
  let REFLOW = false, introSeen = false;
  try { REFLOW = !!sessionStorage.getItem('fd-reflow'); if (REFLOW) sessionStorage.removeItem('fd-reflow'); } catch (e) {}
  const boot = () => {
    const m = family();
    if (m === mode) return;
    if (destroy) {
      const sp = book.stable || 0, f = flavorOf(sp), h = f ? '#' + f : sp === 5 ? '#buy' : '';
      // the browser must not restore the old scroll offset over the reopened page
      try { history.scrollRestoration = 'manual'; sessionStorage.setItem('fd-reflow', '1'); } catch (e) {}
      if (location.hash !== h) { try { history.replaceState(null, '', location.pathname + location.search + h); } catch (e) {} }
      location.reload();
      return;
    }
    mode = m;
    setMode(m);
    destroy = m === 'static' ? buildStatic() : buildPinned(m);
  };
  [mqPhone, mqLand, mqReduced].forEach(mq => (mq.addEventListener ? mq.addEventListener('change', boot) : mq.addListener(boot)));
  boot();
})();
