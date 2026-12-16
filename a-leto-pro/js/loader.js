/* Fruit Delice LOADER: first deferred script (or inline after _parts/loader.html). Docs: _parts/LOADER.md
   FDLoader = { done, gone, add(promise, weight), progress, finish(), shown, loaded }
   Debug: ?slow=<ms> simulated slow load · ?freeze=<0..1> hold the fill, never exit */
(function (w, d) {
  'use strict';
  if (w.FDLoader) return;
  var R = d.documentElement, el = d.getElementById('fdl'), say = d.getElementById('fdl-say');
  var now = function () { return performance.now(); };
  var arg = function (k) { var m = location.search.match(new RegExp('[?&]' + k + '=([\\d.]+)')); return m ? +m[1] : -1; };
  var SLOW = arg('slow'), FREEZE = Math.min(1, arg('freeze')), DEBUG = SLOW >= 0 || FREEZE >= 0, KEY = 'fd-loader';
  var mm = function (q) { return !!(w.matchMedia && w.matchMedia(q).matches); }, RM = mm('(prefers-reduced-motion: reduce)');
  var seen; try { seen = sessionStorage.getItem(KEY); } catch (e) {}
  var items = [], hold = { w: 4, f: 0 }, lo = 0, f0 = 0, p = 0, phase = 0, shownAt = 0, capped = 0, keep = [], last = 0, raf = 0, book = 0, fullAt = 0, doneR, goneR;
  var api = w.FDLoader = {
    done: new Promise(function (r) { doneR = r; }), // page revealed: start the intro
    gone: new Promise(function (r) { goneR = r; }), // loader node removed
    add: add, finish: finish, shown: false, loaded: false, t: {} // t: when the cover was shown / full / crunched / revealed (ms)
  };
  Object.defineProperty(api, 'progress', { enumerable: true, get: function () { return p; } });

  function ready(fn) {
    var once = function () { if (fn) { var f = fn; fn = null; f(); } };
    if (d.readyState === 'complete') once(); else { d.addEventListener('DOMContentLoaded', once); w.addEventListener('load', once); }
  }
  function settle() {
    if (api.loaded) return;
    api.loaded = true; R.classList.add('fd-loaded');
    var m = d.querySelector('main'); if (m) m.removeAttribute('aria-busy');
    doneR({ shown: api.shown });
    try { d.dispatchEvent(new CustomEvent('fd:loaded', { detail: { shown: api.shown } })); } catch (e) {}
  }
  if (!el || !R.classList.contains('js') || (!DEBUG && (seen || R.classList.contains('fdl-skip')))) {
    if (el) el.remove(); if (say) say.remove();
    settle(); goneR(); return;
  }
  el.style.animation = 'none';
  var ui = el.querySelector('.fdl__ui'), chip = el.querySelector('.fdl__chip'), dr = el.querySelector('.fdl__dr');
  var cau = el.querySelector('.fdl__cau'), ph = el.querySelector('.fdl__pr');
  if (ph && ph.decode) ph.decode().then(function () { el.classList.add('fdl--ph'); }, function () {});

  /* progress: the real weighted fraction; late work shares the rest of the bar, so it never goes back */
  function frac() { var t = 0, s = 0; items.forEach(function (i) { t += i.w; s += i.w * i.f; }); return t ? s / t : 1; }
  function target() { return FREEZE >= 0 ? FREEZE : capped || f0 >= 1 ? 1 : Math.min(1, lo + (1 - lo) * Math.max(0, frac() - f0) / (1 - f0)); }
  function rebase(fn) { lo = target(); fn(); f0 = frac(); }
  function push(pr, wt) { var it = { w: wt > 0 ? +wt : 1, f: 0 }, s = function () { it.f = 1; check(); }; items.push(it); pr.then(s, s); }
  function add(pr, wt) { if (pr && pr.then && phase < 2 && !capped) rebase(function () { push(pr, wt); }); return pr; }
  function finish() { if (phase < 2) { capped = 1; check(); } }
  items.push(hold);

  /* critical set (PLAN-info §10.2), requested with the URL + mode the engine/CSS use, so the browser reuses it */
  /* The engine draws these from ImageBitmaps it makes from the FILE (decoded off the main thread, PLAN-info 12.4), so the
     critical set is fetched as files and shared: FDLoader.files[absolute URL] = Promise<Blob>. One request per file. */
  var files = api.files = {}, canFile = !!(w.fetch && w.createImageBitmap && w.Blob && w.URL);
  function img(src, cors, asImg) {
    if (canFile && !asImg) {
      var key; try { key = new URL(src, d.baseURI).href; } catch (e) { key = src; }
      return files[key] || (files[key] = fetch(src).then(function (r) { if (!r.ok) throw new Error(r.status); return r.blob(); }));
    }
    var i = new Image(); if (cors) i.crossOrigin = 'anonymous';
    i.decoding = 'async'; i.src = src; keep.push(i);
    return i.decode ? i.decode() : new Promise(function (r) { i.onload = i.onerror = r; });
  }
  var scanned;
  function scan() {
    var A = w.FD_ASSETS;
    if (scanned || !A) return;
    scanned = 1;
    var phone = mm('(max-width: 760px), (orientation: portrait) and (max-width: 1024px)');
    var c = navigator.connection || {}, slow = !!c.saveData || /(^|-)(2g|3g)$/.test(c.effectiveType || '');
    var h = ''; try { h = decodeURIComponent(location.hash.slice(1)).toLowerCase(); } catch (e) {}
    var HS = (w.FD_CONFIG && w.FD_CONFIG.hashes) || {};
    var deep = { 'дыня': 'melon', 'арбуз': 'watermelon', 'абрикос': 'apricot', 'слива': 'plum', 'dynya': 'melon', 'arbuz': 'watermelon', 'abrikos': 'apricot', 'sliva': 'plum' }[h] || ((A.flavors || []).indexOf(HS[h]) >= 0 ? HS[h] : null) || ((A.flavors || []).indexOf(h) >= 0 ? h : null);
    var still = R.classList.contains('is-static') || RM;      // (the static book lights its pages with CSS masks: an image request, as before)
    var L = A.light || {}, q = A.seq && A.seq[deep || (A.hero && A.hero.flavor) || 'melon'];
    var src = function (v) { return v && (typeof v === 'string' ? v : (phone && v.src_m) || v.src); };
    [src(L.near && L.near[deep || 'paper']), src(L.far), src(L.fleck)].forEach(function (s) { if (s) add(img(s, 1, still), phone ? 0.8 : 2); });
    if (!q || !q.sd || !q.sd.dir || R.classList.contains('is-static') || RM) return;
    var dir = function (s) { return s.replace(/\/?$/, '/'); }, nn = function (n) { return (n < 10 ? '0' : '') + n + '.webp'; };
    var fr = function (x) { return (((Math.round(x / 5) % 72) + 72) % 72) + 1; };
    var hdAll = (q.hd && q.hd.frames) || A.hold || [], hd = A.hold || hdAll, pose = !deep && A.hero && isFinite(A.hero.deg) ? A.hero.deg : 0;
    var near = [fr(pose - 5), fr(pose), fr(pose + 5)], want = hd.concat([1, 19], near);
    // phones and slow networks: exactly the engine's sparse set for the first screen (front, +-15, the title pose, the two
    // edge-on frames), nothing it will not draw; the rest of the whip follows from the engine once the page is revealed
    if (phone || slow) want = [1, fr(15), fr(-15), fr(pose), 19];
    want.forEach(function (n, i) {
      if (want.indexOf(n) === i && (q.frames || []).indexOf(n) >= 0) add(img(dir(q.sd.dir) + nn(n)), 1);
    });
    // HD only where the engine will draw it (slot x DPR above the 720 px set; the title slot is ~0.78 of the viewport height),
    // and never the title pose itself: its HD frame is the page's own hero image
    var big = Math.min(w.innerHeight * 0.78, w.innerWidth * 0.6) * Math.min(2, w.devicePixelRatio || 1) > 760;
    if (!phone && !slow && big && q.hd && q.hd.dir) hdAll.forEach(function (n) { if (near.indexOf(n) >= 0 && (deep || n !== near[1])) add(img(dir(q.hd.dir) + nn(n)), 2.3); });
  }
  function onScript(e) { if (e.target && e.target.tagName === 'SCRIPT') scan(); }
  d.addEventListener('load', onScript, true);
  scan();
  if (SLOW >= 0) for (var k = 0; k < 10; k++) add(new Promise(function (r) { setTimeout(r, SLOW * (0.15 + Math.random() * 0.85)); }), 1.5);
  if (d.fonts && d.fonts.load) ['800 1em Alegreya', 'italic 500 1em Alegreya'].forEach(function (f) { add(d.fonts.load(f, 'Лето хрустит'), 1); });
  ready(function () {
    d.removeEventListener('load', onScript, true);
    scan();
    var m = d.querySelector('main'); if (m && phase < 3) m.setAttribute('aria-busy', 'true');
    [].forEach.call(d.querySelectorAll('.top img, #title img'), function (i) {
      if (i.loading !== 'lazy') add(i.decode ? i.decode() : new Promise(function (r) { if (i.complete) r(); else i.onload = i.onerror = r; }), /pack/.test(i.className) ? 2.5 : 0.5);
    });
    void d.body.offsetWidth;
    if (d.fonts && d.fonts.ready) add(d.fonts.ready, 2);
    wantBook();
    rebase(function () { var i = items.indexOf(hold); if (i >= 0) items.splice(i, 1); });
    check();
  });
  function wantBook() {
    var B = w.FDBook;
    if (phase === 1 && !book && B && B.ready && B.ready.then) { book = 1; add(B.ready, 2); }
  }

  /* the cover paints with the first HTML; mark + chip fade in at 250 ms (CSS): a load done by then never shows them */
  function onShow() {
    if (phase) return;
    phase = 1; shownAt = api.t.shown = now(); api.shown = true; wantBook();
    if (say) setTimeout(function () { say.textContent = 'Загружаем лето'; }, 80);
  }
  if (ui) ui.addEventListener('animationstart', onShow);
  var block = function (e) { if (phase < 3 && e.cancelable) { e.preventDefault(); e.stopPropagation(); } };
  var keys = function (e) { if (/^( |Spacebar|PageUp|PageDown|Home|End|ArrowUp|ArrowDown)$/.test(e.key)) block(e); };
  var opt = { passive: false, capture: true };
  var lock = function (on) { var f = on ? 'addEventListener' : 'removeEventListener'; w[f]('wheel', block, opt); w[f]('touchmove', block, opt); w[f]('keydown', keys, true); };
  lock(1);
  if (FREEZE < 0) { // hard cap: the page proceeds on fallbacks by 5 s (cap + fill + crunch), never hangs
    setTimeout(finish, Math.max(0, 4550 - now()));
    setTimeout(function () { reveal(0); }, Math.max(0, 7500 - now()));
  }

  function tick(t) {
    raf = 0;
    if (!phase && ui && +getComputedStyle(ui).opacity > 0) onShow();
    var dt = last ? Math.min(0.064, (t - last) / 1000) : 0, tg = target(), gap = tg - p;
    last = t;
    // once everything is in, the chip finishes drying at 7/s (under 150 ms): the cover never keeps a ready page waiting
    if (gap > 0) p = Math.min(tg, p + Math.min(dt * (capped || tg >= 1 ? 7 : 1.6), Math.max(dt * (tg >= 1 ? 5 : 0.3), gap * (1 - Math.exp(-dt / 0.2)))));
    if (dr) {
      if (RM) dr.style.opacity = p.toFixed(3);
      else dr.style.webkitMaskPosition = dr.style.maskPosition = '0 ' + (19.4 + 51.6 * p).toFixed(2) + '%';
    }
    if (cau) cau.style.opacity = (p * p * 0.3).toFixed(3);
    check();
    if (phase < 2) raf = requestAnimationFrame(tick);
  }
  raf = requestAnimationFrame(tick);
  function check() {
    if (phase > 1 || FREEZE >= 0 || !(capped || (items.indexOf(hold) < 0 && frac() >= 1))) return;
    if (!phase) { phase = 2; el.classList.add('fdl--off'); return reveal(160); }
    if (d.hidden) return reveal(0);
    if (!fullAt) {
      fullAt = api.t.full = now();
      // everything was in before the mark had faded up (a fast connection): no chip, no crunch, the cover dissolves at once
      if (fullAt - shownAt < 150) { phase = 2; api.t.exit = fullAt; api.t.quick = 1; return reveal(240); }
    }
    // The cover is on screen for at least 450 ms so it never flashes. The floor counts from its FIRST PAINT (it paints with
    // the first HTML, ~0.25 s before the mark fades up), not from the mark: a ready page is not kept waiting behind it.
    if (p >= 0.999 && now() - Math.min(shownAt, painted()) >= 450) exit();
  }
  function painted() {
    if (api.t.paint) return api.t.paint;
    var e; try { e = performance.getEntriesByName('first-paint')[0]; } catch (x) {}
    return e ? (api.t.paint = e.startTime) : shownAt;
  }

  /* exit: crunch (squash 4 %, 3-5 crumbs with gravity), then the dissolve */
  function exit() {
    phase = 2; api.t.exit = now();
    if (RM || !chip || !chip.animate) return reveal(RM ? 320 : 420);
    chip.animate([{ transform: 'none' }, { transform: 'scale(1.03,.96)', offset: 0.3 }, { transform: 'scale(.994,1.008)', offset: 0.68 }, { transform: 'none' }],
      { duration: 360, easing: 'cubic-bezier(.3,.7,.4,1)' });
    for (var n = 3 + (Math.random() * 3 | 0), i = 0; i < n; i++) crumb(i, n);
    setTimeout(function () { reveal(270); }, 50); // the dissolve starts under the crunch: the page and its offer (already painted at full strength under the cover) are there ~0.3 s after the fill
  }
  var SHAPES = ['10% 30%,60% 0,100% 45%,70% 100%,15% 80%', '0 50%,40% 5%,95% 20%,80% 90%,30% 100%', '20% 10%,90% 30%,100% 80%,40% 100%,0 60%'];
  var TONES = ['#FFD98A,#F08A2A', '#FBC25A,#E5661D', '#F7A53A,#C9521A'];
  function crumb(i, n) {
    var b = d.createElement('i'), W = chip.offsetWidth, s = W / 200, r = Math.random, kf = [], t = 0, hop = 0;
    var a = (-150 + 120 * (i + 0.5) / n + (r() - 0.5) * 20) * Math.PI / 180, x = Math.cos(a) * 76 * s, y = (3 + Math.sin(a) * 66) * s;
    var vx = Math.cos(a) * (70 + r() * 90) * s * 1.7, vy = -(185 + r() * 85) * s * 1.7, base = 80 * s + r() * 10;
    var spin = (r() < 0.5 ? -1 : 1) * (260 + r() * 420), rot = r() * 90, sz = ((0.75 + r() * 0.7) * W / 110).toFixed(2);
    b.style.background = 'linear-gradient(' + (r() * 360 | 0) + 'deg,' + TONES[i % 3] + ')';
    b.style.clipPath = 'polygon(' + SHAPES[(i + (r() * 3 | 0)) % 3] + ')';
    for (; t <= 0.72; t += 0.025) {
      kf.push({ transform: 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) rotate(' + (rot | 0) + 'deg) scale(' + sz + ')', opacity: t > 0.56 ? (0.72 - t) / 0.16 : 1 });
      vy += 50 * s; x += vx * 0.025; y += vy * 0.025; rot += spin * 0.025;
      if (y > base && vy > 0) { y = base; vy = hop++ ? 0 : -vy * 0.3; vx *= 0.45; spin *= 0.35; }
    }
    chip.appendChild(b);
    b.animate(kf, { duration: t * 1000, fill: 'forwards' });
  }
  function reveal(ms) {
    if (phase > 2) { if (!ms) end(); return; }
    phase = 3; api.t.reveal = now(); cancelAnimationFrame(raf); lock(0);
    el.style.pointerEvents = 'none';
    if (!DEBUG) try { sessionStorage.setItem(KEY, '1'); } catch (e) {}
    settle();
    if (!ms || !el.animate) return end();
    el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, easing: 'cubic-bezier(.45,0,.2,1)', fill: 'forwards' }).onfinish = end;
    setTimeout(end, ms + 250);
  }
  function end() {
    if (!el.parentNode) return;
    el.remove(); if (say) say.remove(); lock(0); goneR();
    setTimeout(function () { keep = []; }, 10000);
  }
})(window, document);
