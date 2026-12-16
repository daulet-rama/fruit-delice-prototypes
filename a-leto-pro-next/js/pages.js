/* Fruit Delice — «Лето хрустит» (a-leto-pro) — PAGES: the DOM side of the book.
   - choreography of the title page, the four plates (name, line, print, heap) and the last page, as a pure function
     of the book progress u (window.FDBook.onUpdate, so ?u= freezes it too). Transforms and opacity only;
   - the buy pill and its sheet (a non-modal popover), shop links from FD_CONFIG.buy;
   - the flavour switch (aria-current + sliding thumb), the status region, deep links;
   - the static book: opacity reveals, the open page, the pill stepping aside.
   The pack, the light, the walls, the flood, snapping, the intro and the sound are js/main.js and js/sound.js. */
(() => {
  'use strict';

  const W = window, D = document, root = D.documentElement;
  const CFG = W.FD_CONFIG || {};
  const A = W.FD_ASSETS || {};
  const COPY = CFG.copy || {};
  const FLAVORS = CFG.flavors || ['melon', 'watermelon', 'apricot', 'plum'];
  const $ = (s, r = D) => r.querySelector(s);
  const $$ = (s, r = D) => [...r.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const seg = (t, a, b) => clamp((t - a) / (b - a));
  const easeOut3 = t => 1 - Math.pow(1 - t, 3);
  const easeOut4 = t => 1 - Math.pow(1 - t, 4);
  const easeIn3 = t => t * t * t;
  const easeIn2 = t => t * t;
  const easeInOut = t => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  const backOut = (t, s = 1.6) => 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2);
  const FROZEN = /[?&]u=/.test(location.search);

  const el = {
    top: $('.top'), ui: $('.ui'), pill: $('#pill'), pillLabel: $('.pill__label'), sheet: $('#sheet'), sheetTitle: $('#sheet-title'),
    status: $('#status'), title: $('.title'), h1: $('.title__h'), slot: $('.title__slot'),
    plates: FLAVORS.map(f => $(`.plate[data-flavor="${f}"]`)), finale: $('.finale'), sw: $('.switch'),
    swBtns: $$('.switch__btn'), cells: $$('.finale__cell'), theme: $('meta[name="theme-color"]')
  };
  if (!el.title || el.plates.some(p => !p) || !el.finale) return;

  const pinned = () => root.classList.contains('is-pinned');

  /* write a custom property only when it changes (the style cache) */
  const touched = new Set();
  const put = (node, key, val) => {
    const c = node._fd || (node._fd = {});
    if (c[key] === val) return;
    c[key] = val; node.style.setProperty(key, val); touched.add(node);
  };
  const num = v => (Math.abs(v) < 0.0005 ? '0' : v.toFixed(3));
  const cls = (node, name, on) => { const k = '_c' + name; if (node[k] !== on) { node[k] = on; node.classList.toggle(name, on); } };

  /* ===== numbers from the asset build (sizes and the sun are never hard-coded) ===== */
  (() => {
    const s = A.sun || {};
    if (s.pack_shadow && Array.isArray(s.pack_shadow.offset)) {
      root.style.setProperty('--pack-cast-x', String(s.pack_shadow.offset[0]));
      root.style.setProperty('--pack-cast-y', String(s.pack_shadow.offset[1]));
    }
    const hb = A.hero && A.hero.shadowBox;
    if (hb) {
      el.title.style.setProperty('--hs-ox', hb.ox); el.title.style.setProperty('--hs-oy', hb.oy);
      el.title.style.setProperty('--hs-sw', hb.sw); el.title.style.setProperty('--hs-sh', hb.sh);
      if (hb.sw > 1.05) el.title.style.setProperty('--hs-wall', 1);     // the pass carries the wall shadow itself
    }
    FLAVORS.forEach((f, i) => {
      const h = A.heaps && A.heaps[f], img = $('.plate__heap img', el.plates[i]);
      if (h && img && h.w && h.h) { img.width = h.w; img.height = h.h; }
      const p = A.photo && A.photo[f];
      if (p && p.aspect && f === 'apricot') el.plates[i].style.setProperty('--pa', String(p.aspect));
    });
    // the chips of the title spill leave away from the pack
    $$('.title__spill .chip').forEach(c => {
      const cs = getComputedStyle(c);
      const x = parseFloat(cs.getPropertyValue('--x')) + parseFloat(cs.getPropertyValue('--w')) / 2;
      const y = parseFloat(cs.getPropertyValue('--y'));
      c.style.setProperty('--fx', ((x < 50 ? -1 : 1) * (9 + Math.abs(x - 50) * 0.12)).toFixed(1) + 'vw');
      c.style.setProperty('--fy', (y < 50 ? -9 : 5) + 'vh');
    });
  })();

  /* =====================================================================
     BUY: shop entries from FD_CONFIG.buy, the pill, the sheet
     ===================================================================== */
  const BUY = CFG.buy || {};
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const arrow = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8"/></svg>';
  const shopHTML = flavor => ['kaspi', 'ozon', 'b2b'].map(key => {
    const b = BUY[key]; if (!b || !b.label) return '';
    const url = (flavor && b.perFlavour && b.perFlavour[flavor]) || b.url || '';
    const text = key === 'b2b' ? ' shop--text' : '';
    if (!/^(https?:|mailto:|tel:)/i.test(url)) return `<span class="shop shop--off${text}">${esc(b.label)}</span>`;
    const plain = b.label.replace(/ /g, ' ');
    return `<a class="shop${text}" href="${esc(url)}" target="_blank" rel="noopener" data-shop="${key}" aria-label="${esc(plain)} (${esc(COPY.newTab || 'откроется в новой вкладке')})">${esc(b.label)}${arrow}</a>`;
  }).join('');
  const shopBox = $('.finale__shop'), sheetBox = $('.sheet__list');
  if (shopBox) shopBox.innerHTML = shopHTML(null);

  let pageNow = -1, flavorNow = null, opener = null, sheetFlavor;
  const hasPopover = !!el.sheet && typeof el.sheet.showPopover === 'function';
  const sheetOpen = () => !!el.sheet && (hasPopover ? el.sheet.matches(':popover-open') : el.sheet.classList.contains('is-open'));
  const fillSheet = flavor => {
    if (flavor === sheetFlavor) return;
    sheetFlavor = flavor;
    const names = COPY.sheet || {};
    if (el.sheetTitle) el.sheetTitle.textContent = names[flavor] || names.default || '';
    if (sheetBox) sheetBox.innerHTML = shopHTML(flavor);
  };
  const closeSheet = () => {
    if (!sheetOpen()) return;
    if (hasPopover) el.sheet.hidePopover(); else { el.sheet.classList.remove('is-open'); sheetClosed(); }
  };
  const sheetClosed = () => {
    el.pill && el.pill.setAttribute('aria-expanded', 'false');
    el.cells.forEach(c => c.setAttribute('aria-expanded', 'false'));
    const a = D.activeElement;
    if (opener && (!a || a === D.body || el.sheet.contains(a))) opener.focus({ preventScroll: true });   // focus returns, nothing scrolls
  };
  const openSheet = (flavor, from) => {
    if (!el.sheet) return;
    fillSheet(flavor || null);
    opener = from;
    if (hasPopover) { try { el.sheet.showPopover({ source: from }); } catch (e) { try { el.sheet.showPopover(); } catch (e2) {} } }
    else el.sheet.classList.add('is-open');
    from.setAttribute('aria-expanded', 'true');
  };
  if (el.sheet) {
    fillSheet(null);
    // with JS the sheet is opened in code, so that it carries the flavour on screen (the attributes are the no-JS path)
    [el.pill, ...el.cells].forEach(b => { if (b) { b.removeAttribute('popovertarget'); b.setAttribute('aria-expanded', 'false'); } });
    const wire = (btn, flavorOf) => {
      let wasOpen = false;
      btn.addEventListener('pointerdown', () => { wasOpen = sheetOpen() && opener === btn; });
      btn.addEventListener('click', () => {
        const mine = sheetOpen() && opener === btn;
        if (wasOpen || mine) { wasOpen = false; closeSheet(); return; }     // a second press closes it (light dismiss already did)
        if (sheetOpen()) closeSheet();
        openSheet(flavorOf(), btn);
      });
    };
    if (el.pill) wire(el.pill, () => (pillFlavor !== undefined ? pillFlavor : flavorNow));
    el.cells.forEach(c => wire(c, () => c.dataset.buy));
    el.sheet.addEventListener('toggle', e => { if (e.newState === 'closed') sheetClosed(); });
    const x = $('.sheet__close', el.sheet);
    if (x && !hasPopover) x.addEventListener('click', closeSheet);
    if (!hasPopover) {
      D.addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); });
      D.addEventListener('pointerdown', e => { if (sheetOpen() && !el.sheet.contains(e.target) && !(opener && opener.contains(e.target))) closeSheet(); });
    }
  }

  /* =====================================================================
     THE OPEN PAGE: pill label, switch, status region, hash, browser surfaces
     ===================================================================== */
  const HASH = CFG.hashes || {};
  const hashKey = () => { try { return decodeURIComponent(location.hash.slice(1)).toLowerCase(); } catch (e) { return ''; } };
  let deepDone = true;                 // false while a deep link from the opened URL is still on its way to its page
  const idOf = p => (p >= 1 && p <= 4 ? FLAVORS[p - 1] : p === 5 ? 'buy' : '');
  let announced = false, pillFlavor;
  const showPill = flavor => {
    if (flavor === pillFlavor) return;
    pillFlavor = flavor;
    const labels = COPY.pill || {};
    if (el.pillLabel) el.pillLabel.textContent = labels[flavor] || labels.default || 'Где купить';
    if (sheetOpen() && opener === el.pill) fillSheet(flavor);
  };
  const setPage = (page, quiet) => {
    if (page === pageNow) return;
    const first = pageNow < 0;
    pageNow = page;
    flavorNow = page >= 1 && page <= 4 ? FLAVORS[page - 1] : null;
    showPill(flavorNow);
    el.swBtns.forEach((b, i) => { if (i === page - 1) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
    if (el.sw) { if (flavorNow) el.sw.dataset.i = String(page - 1); else if (!pinned()) el.sw.removeAttribute('data-i'); }
    // screen readers hear the page that opens (not the title page on load)
    if (el.status && !(first && page === 0)) { el.status.textContent = (COPY.status || [])[page] || ''; announced = true; }
    // the URL does not follow the pages (PLAN-info 12.1): a reload or a shared address never lands mid-book.
    // A deep link that was opened stays in the address bar only while its own page is open.
    if (!FROZEN && !quiet && !first && location.hash && deepDone) {
      const t = HASH[hashKey()];
      if (t && t !== idOf(page)) { try { history.replaceState(history.state, '', location.pathname + location.search); } catch (e) {} }
    }
    if (!pinned()) {
      root.dataset.page = String(Math.min(page, 5)); root.dataset.flavor = flavorNow || '';
      if (el.theme) el.theme.setAttribute('content', (CFG.walls || {})[flavorNow || 'paper'] || '#FFF6E0');
    }
    near(page); near(page + 1);
  };

  /* pictures of far pages wait until the book gets near them (first screen stays light) */
  /* .is-near shows a page's pictures (ENGINE also sets it for a moment on every page while it measures); .is-pics is
     PAGES' own mark and carries the heap shadow's mask, so that file is fetched only for a page the reader gets near.
     On phones the first plate waits for the first touch, key or scroll, or for a quiet moment after the intro: the
     first screen stays inside its byte budget and the next page is still there before the first swipe ends. */
  const PHONE_MQ = W.matchMedia('(max-width: 760px)');
  let warm1 = !PHONE_MQ.matches;
  const setNear = n => { cls(n, 'is-near', true); cls(n, 'is-pics', true); };
  const near = page => {
    if (page === 1 && !warm1 && pinned()) return;
    if (page >= 1 && page <= 4) setNear(el.plates[page - 1]);
    if (page >= 5) setNear(el.finale);
  };
  const warmFirst = () => {
    if (warm1) return;
    warm1 = true; near(1); if (pageNow >= 0) near(pageNow + 1);
    ['touchstart', 'pointerdown', 'wheel', 'keydown', 'scroll'].forEach(t => W.removeEventListener(t, warmFirst));
  };
  if (!warm1) ['touchstart', 'pointerdown', 'wheel', 'keydown', 'scroll'].forEach(t => W.addEventListener(t, warmFirst, { passive: true }));

  /* =====================================================================
     CHOREOGRAPHY: every moving part as a function of u (PLAN 4.0 windows)
     ===================================================================== */
  const K = () => {
    const b = W.FDBook || {};
    const E = Array.isArray(b.E) && b.E.length >= 5 ? b.E : [0.4, 1.8, 3.2, 4.6, 6.0];
    return { E, D: b.D || 1.4, FIN: b.FIN || 1 };
  };
  let lastU = null;
  /* A flavour jump (switch, CTA, deep link) is a time-based cut. If its landing frame is not decoded yet, ENGINE holds the
     pack edge-on and keeps reporting the same u, just short of the swap. The page being left must not freeze half-gone
     there: from 400 ms after the cut began (the pack is edge-on at 380 ms) its exit finishes on its own clock, 300 ms. */
  let hold = null, jumpTo = -1, jumpAt = 0, goSeq = 0;
  /* While the pack waits edge-on, the page it is going to is not empty: its print (already decoded, warmTo) slides in from
     the edge it bleeds off until about a third of it shows, and goes on from there when the frames arrive. In any cut the incoming
     print travels (at most its whole way in 260 ms), it never appears in place. */
  const shownK = [1, 1, 1, 1], shownH = [1, 1, 1, 1];
  /* The page a jump leaves clears the stage before the pack is edge-on (ENGINE's swap is at 0.45 x 850 ms = 382 ms): the name
     and the line go first, the print and the heap slide off the page after them and are off it by EXIT_MS. Nothing of the
     old page is left on the stage when the name of the new one comes in, so no print ever lies over a name.
     The stage is not left empty around the edge-on pack either: from PRE_MS on, the print of the page to come is already
     travelling in from the edge it bleeds off (PRE_K of its way by the swap), on the side away from its own name. The
     same in a backward jump, where the name of the page to come waits for the flood (see tx). */
  const EXIT_MS = 350, PRE_MS = 200, PRE_K = 0.55, W2_END = 1.30;
  /* A plate's windows, in t (0 = the pack edge-on before the page, 1 = edge-on after it). The print and the heap of the
     page being left are off the page (OBJ_OUT) before the name of the next one starts to rise (NAME_IN of its own t, that
     is 1 + NAME_IN of this one): in a step no print slides over a name either. */
  const NAME_IN = 0.06, OBJ_OUT = 1.05, OBJ_OUT_LAST = 1.12;      // (the plum plate hands over to the lineup, whose first pack needs longer to reach the page)
  let lastT = 0;
  const render = (u, st) => {
    if (!pinned()) return;
    lastU = u;
    const { E, D: DD } = K();
    const E0 = E[0];
    const now = performance.now(), dtR = Math.min(0.05, Math.max(0, (now - lastT) / 1000)); lastT = now;
    if (st && st.cut) { if (!hold) { hold = { t0: now, from: pageNow, to: now - jumpAt < 2500 ? jumpTo : -1 }; jumpTo = -1; } } else hold = null;   // to: known for jumps asked through go()
    const xb = hold ? clamp((now - hold.t0 - 400) / 300) : 0;
    const xe = hold ? clamp((now - hold.t0) / EXIT_MS) : 0;          // the page being left: its exit on PAGES' own clock
    const still = hold && hold.u === u ? hold.still + dtR : 0;       // how long the cut has stood on one u (a held jump)
    if (hold) { hold.u = u; hold.still = still; if (still > 0.12 || hold.in) hold.in = Math.min(1, (hold.in || 0) + dtR / 0.55); }
    const preIn = hold && hold.to >= 1 && hold.to <= 4 && hold.to !== hold.from ? PRE_K * easeOut3(seg(now - hold.t0, PRE_MS, PRE_MS + 130)) : 0;
    const heldIn = Math.max(preIn, hold && hold.in ? 0.62 * easeOut3(hold.in) : 0);   // the incoming print: most of its travel, about a third of it on the page, while the pack waits
    const RESTS = (W.FDBook && W.FDBook.REST) || [];

    /* title page: copy and stamp go first, then the chips, then the two words, as the pack turns edge-on */
    let t0 = u / E0;
    if (hold && hold.from === 0) {
      // a jump off the title page: its words leave on PAGES' own clock and are gone when the pack is edge-on, whatever
      // page the cut opens (they never vanish in place at the swap)
      if (hold.x0 == null) hold.x0 = Math.max(0.2, Math.min(t0, 1));
      t0 = hold.x0 + (W2_END + 0.02 - hold.x0) * xe;
    }
    /* a jump back to the title page: its type would stand on the wall of the page being left until the cream reaches it.
       The two words wait for the flood around the pack, the copy and the stamp in the corners a little longer; then
       they come in the way they left. The chips are objects: they keep to the u path. */
    let tW = t0, tC = t0;
    if (hold && hold.to === 0 && hold.from > 0) {
      if (hold.sw == null && st && st.page === 0 && t0 < 1.0001) hold.sw = now;
      const since = hold.sw == null ? -1 : now - hold.sw;
      tW = Math.max(t0, (W2_END + 0.02) * (1 - easeInOut(seg(since, 150, 400))));
      tC = Math.max(t0, 1 - easeInOut(seg(since, 230, 440)));
    }
    const tCopy = easeInOut(seg(tC, 0.22, 0.62));
    put(el.title, '--t-copy', num(tCopy));
    put(el.top, '--t-copy', num(tCopy));
    put(el.title, '--t-spill', num(easeIn2(seg(t0, 0.34, 0.92))));
    put(el.title, '--t-w1', num(easeIn3(seg(tW, 0.52, 1.06))));
    put(el.title, '--t-w2', num(easeIn3(seg(tW, 0.66, W2_END))));     // «хрустит.» is still leaving when the first print shows its corner
    put(el.title, '--t-pool', num(1 - seg(t0, 0.5, 1.2)));
    put(el.title, '--t-pack', u > 0.015 ? '0' : '1');
    put(el.title, '--t-sh', num(0.92 * (1 - seg(u, 0.015, 0.1))));
    cls(el.title, 'is-out', tC > 0.6); cls(el.top, 'is-out', tC > 0.6);

    /* four plates */
    for (let i = 0; i < 4; i++) {
      const p = el.plates[i];
      let t = (u - E[i]) / DD;
      const objOut = i < 3 ? OBJ_OUT : OBJ_OUT_LAST;
      if (hold && hold.from === i + 1 && hold.to > hold.from) {
        // a forward jump: this page leaves on its own clock (see EXIT_MS); the exit windows (0.84 to OBJ_OUT) are run through in time
        if (hold.x0 == null) hold.x0 = clamp(t, 0.82, objOut + 0.01);
        t = hold.x0 + (objOut + 0.01 - hold.x0) * xe;
      } else if (xb && hold.from === i + 1 && t > 0.84) t = Math.max(t, 1 + 0.15 * xb);
      const coming = hold && hold.to === i + 1;
      /* A backward jump opens its page at the end of that page's u (t = 1), where the name would stand at full size on the
         wall of the page being left until the flood reaches it. The name and the line wait instead until the new colour
         has covered their place, then come in as they do going forward, on PAGES' own clock (tx). The print and the heap
         keep to the u path: they travel in from the page edge. */
      const back = coming && hold.to < hold.from;
      let tx = t;
      if (back) {
        if (hold.sw == null && st && st.page === hold.to && t < 1.0001) hold.sw = now;       // ENGINE's swap: u is at this page's end
        if (hold.sw == null) tx = -1;
        else {
          const wait = clamp((hold.sw - hold.t0) * 0.52, 200, 235), tr = RESTS[i + 1] != null ? (RESTS[i + 1] - E[i]) / DD : 0.5;
          const x = seg(now - hold.sw, wait, wait + 260);
          tx = tr * (1 - (1 - x) * (1 - x));
        }
      }
      // a jump over several pages: the pages in between stay shut (their prints never flash by on the way)
      if (hold && hold.to >= 0 && !coming && hold.from !== i + 1) t = t < 0.5 ? -2 : 3;
      if (coming && heldIn && (t < 0 || t > 1.14)) {                // held jump: only the print of the page to come, part of the way in
        setNear(p); cls(p, 'is-on', true);
        const s = t < 0 ? '1' : '-1';
        put(p, '--n', s); put(p, '--no', '0'); put(p, '--l1', s); put(p, '--l2', s); put(p, '--l1o', '0'); put(p, '--l2o', '0');
        put(p, '--hv', s); put(p, '--hk', '1'); put(p, '--ho', '0'); put(p, '--to', '0');
        shownK[i] = 1 - heldIn; shownH[i] = 1;
        put(p, '--pv', '1'); put(p, '--pa-k', num(shownK[i])); put(p, '--po', '1');
        continue;
      }
      if (t > -1 && (i || warm1 || u > 0.004)) setNear(p);        // from the previous edge-on moment on (the first plate: see near())
      if (t < 0 || t > 1.14) {                                       // off stage: everything at its start or end state
        const s = t < 0 ? '1' : '-1';
        put(p, '--n', s); put(p, '--no', '0'); put(p, '--l1', s); put(p, '--l2', s); put(p, '--l1o', '0'); put(p, '--l2o', '0');
        put(p, '--pv', s); put(p, '--pa-k', '1'); put(p, '--po', '0'); put(p, '--hv', s); put(p, '--hk', '1'); put(p, '--ho', '0'); put(p, '--to', '0');   // off stage and off the page: not painted
        cls(p, 'is-on', false);
        shownK[i] = 1; shownH[i] = 1;
        continue;
      }
      cls(p, 'is-on', true);
      const nIn = easeOut4(seg(tx, NAME_IN, 0.27)), nOut = easeIn3(seg(tx, 0.84, 1.02));
      put(p, '--n', num(1 - nIn - nOut)); put(p, '--no', nIn > 0 && nOut < 1 ? '1' : '0');
      put(p, '--to', num(Math.min(seg(tx, 0.04, 0.2), 1 - seg(tx, 0.86, 1.0))));
      const aIn = easeOut3(seg(tx, 0.10, 0.28)), aOut = easeIn2(seg(tx, 0.84, 0.98));
      const bIn = easeOut3(seg(tx, 0.16, 0.32)), bOut = easeIn2(seg(tx, 0.88, 1.02));
      put(p, '--l1', num(1 - aIn - aOut)); put(p, '--l1o', num(Math.min(aIn, 1 - aOut)));
      put(p, '--l2', num(1 - bIn - bOut)); put(p, '--l2o', num(Math.min(bIn, 1 - bOut)));
      const pInR = seg(t, 0.0, 0.27), pOutR = seg(t, 0.88, objOut);   // the print starts with the flood: no frame shows the pack alone (R5c)
      const pIn = easeOut4(pInR), pOut = easeIn3(pOutR);              // (a quick start: its edge is on the page while «хрустит.» is still leaving)
      let paK = 1 - pIn + pOut;
      if (coming) paK = Math.max(Math.min(paK, 1 - heldIn), shownK[i] - dtR / 0.26);   // a cut: the print keeps travelling from where it stood
      shownK[i] = paK;
      put(p, '--pa-k', num(paK));
      put(p, '--pv', num((1 - backOut(pInR, 1.2)) - pOut));           // the 1-2 degree settle
      put(p, '--po', '1');                                            // a print is paper: it slides in from beyond its bleeding edge, it never cross-fades
      const hInR = seg(t, 0.03, 0.30), hOutR = seg(t, 0.88, objOut);
      let hk = 1 - backOut(hInR, 1.1) + easeIn3(hOutR);
      if (coming) hk = Math.max(hk, shownH[i] - dtR / 0.26);         // a cut: the heap rises all its way too, it never appears in place
      shownH[i] = hk;
      put(p, '--hk', num(hk));
      put(p, '--hv', num((1 - easeOut3(hInR)) - easeIn2(hOutR)));
      put(p, '--ho', '1');                                            // the heap rises from below the page edge, opaque
    }

    /* the switch is the dock of the four plates */
    if (el.sw) cls(el.sw, 'is-on', u > E0 + 0.1 * DD && u < E[4] - 0.02);

    finale(u, now);
  };

  /* last page: the lineup, the heading, the reassurance. A function of u; in a jump to the last page (End, «Где купить»
     on the title page, #buy) the packs follow the jump's own clock instead (cutPlan), because the pack of the book then
     flies on ENGINE's timed path, not on the u path that lineupStarts() copies. */
  let fin = null, finRaf = 0;
  const finale = (u, now) => {
    const { E } = K();
    const tf = u - E[4], f = el.finale;
    if (u > E[3] + 0.5 * (K().D)) setNear(f);
    if (hold && hold.to === 5 && hold.from !== 5 && !hold.fin) { hold.fin = cutPlan(hold.from) || {}; fin = hold.fin.s ? hold.fin : null; if (fin) fin.t0 = hold.t0; }
    if (fin && ((hold && hold.fin !== fin) || (!hold && Math.abs(tf - 0.85) > 0.02))) fin = null;   // another jump, or the reader moved on
    let fu = easeOut3(seg(tf, 0.62, 0.80));
    if (fin) {
      const ms = now - fin.t0, MS = fin.ms;
      fu = easeOut3(seg(ms, fin.last, fin.last + 220));               // the claims and the shops come up once the last pack stands: no pack rises through them
      for (let k = 0; k < 3; k++) {
        const kind = fin.kinds[k], r = seg(ms, fin.s[k], fin.s[k] + fin.dur[k]);
        if (kind) { put(f, '--a' + (k + 1), '0'); put(f, '--x' + (k + 1), num(1 - backOut(r, 0.5))); }
        else { put(f, '--a' + (k + 1), num(1 - backOut(r, 0.9))); if (k < 2) put(f, '--x' + (k + 1), '0'); }
        put(f, '--a' + (k + 1) + 'o', num(seg(r, 0.7, 1)));
      }
      put(f, '--f-land', num(seg(ms, MS * 0.84, MS * 0.97)));
      put(f, '--f-nudge', num(fin.s[2] + fin.dur[2] > MS * 0.9 ? 0 : Math.sin(Math.PI * seg(ms, MS * 0.92, MS * 0.92 + 170))));
      put(f, '--f-h', num(1 - easeOut4(seg(ms, fin.h0, fin.h0 + 320))));
      if (ms > fin.end) fin = null;
      else if (!finRaf) finRaf = requestAnimationFrame(() => { finRaf = 0; if (fin && pinned() && lastU != null) finale(lastU, performance.now()); });
    } else {
      const st0 = tf > -0.05 && tf < 0.9 ? lineupStarts() : null;
      const side = st0 && st0.side, sideR = st0 && st0.sideR;         // phones: the top row comes in from the page's side edges
      for (let k = 0; k < 3; k++) {
        const a0 = st0 ? st0[k] : 0.02 + k * 0.08;                    // after the travelling pack has cleared this pack's way up
        const sd = !k ? side : k === 1 ? sideR : null;
        if (sd) {
          const r = seg(tf, sd.s, sd.s + sd.d);
          put(f, '--a' + (k + 1), '0'); put(f, '--x' + (k + 1), num(1 - backOut(r, 0.5))); put(f, '--a' + (k + 1) + 'o', num(seg(r, 0.7, 1)));
          continue;
        }
        if (k < 2) put(f, '--x' + (k + 1), '0');
        const r = seg(tf, a0, a0 + (a0 > 0.3 ? 0.2 : 0.25));
        put(f, '--a' + (k + 1), num(1 - backOut(r, 0.9)));            // rises from below the stage (100vh), opaque, and lands with a visible overshoot
        put(f, '--a' + (k + 1) + 'o', num(seg(r, 0.7, 1)));           // only the contact shadow fades in, as the pack lands
      }
      put(f, '--f-land', num(seg(tf, 0.50, 0.60)));
      put(f, '--f-nudge', num(st0 && st0[2] > 0.34 ? 0 : Math.sin(Math.PI * seg(tf, 0.55, 0.72))));   // the landing nudges a neighbour that already stands there
      // the heading: on phones it rises first (it stands above the flight, nothing crosses it), so the pack is never alone on the page (R5c)
      const h0 = st0 && st0.grid ? 0.03 : 0.36;
      put(f, '--f-h', num(1 - easeOut4(seg(tf, h0, h0 + 0.26))));
    }
    put(f, '--f-u', num(fu));
    cls(f, 'is-live', tf > 0.6);
    put(root, '--fd-foot', num(seg(tf, 0.62, 0.82)));               // the leaf light fades into the paper at the stage's bottom edge
  };

  /* A jump to the last page. ENGINE flies the pack from where it stands to the fourth place in a straight line, eased
     in-out over the whole cut (850 ms), turning edge-on at 45 % of it. Each lineup pack starts at the first moment, after
     the swap, from which its whole way in never meets the flying pack (rectangles sampled every 10 ms): the three packs
     hold until the travelling pack has left their way, and the last of them lands just after it does. */
  const cutPlan = from => {
    const b = W.FDBook;
    if (!b || typeof b.slotRect !== 'function') return null;
    let a, z;
    try { a = b.slotRect(from); z = b.slotRect(5); } catch (e) { return null; }
    if (!a || !z || !a.height || !z.height) return null;
    const cells = el.cells.slice(0, 3).map(c => c.getBoundingClientRect());
    if (cells.some(c => !c.width)) return null;
    const MS = (b.CONFIG && b.CONFIG.cutMs) || 850, SW = MS * 0.45;
    const VW = W.innerWidth, VH = W.innerHeight, lerp = (p, q, k) => p + (q - p) * k;
    const grid = cells[2].top > cells[0].top + cells[0].height * 0.3;
    const zTop = z.bottom - z.height * 0.932;
    const fly = [];
    for (let ms = 0; ms <= MS + 400; ms += 10) {
      const k = clamp(ms / MS), e = easeInOut(k);
      const h = lerp(a.height, z.height, e), cx = lerp(a.left + a.width / 2, z.left + z.width / 2, e);
      const fb = lerp(a.bottom, z.bottom, e) - Math.sin(Math.PI * k) * 14;
      fly.push({ ms, left: cx - h * 0.235, right: cx + h * 0.235, top: fb - h * 0.932, bottom: fb - h * 0.052 });
    }
    const kinds = grid ? [-1, 1, 0] : [0, 0, 0];                     // -1 from the left edge, 1 from the right edge, 0 from below
    const dur = kinds.map(q => (q ? 340 : 300));
    const s = cells.map((c, k) => {
      // where two rows overlap at rest (phones), that much overlap is the composition, not a collision
      const bot = c.bottom - (grid && k < 2 ? Math.max(0, c.bottom - zTop) : 0);
      const hit = s0 => fly.some(q => {
        if (q.ms < s0) return false;
        const r = seg(q.ms, s0, s0 + dur[k]), off = 1 - backOut(r, kinds[k] ? 0.5 : 0.9);
        const dx = kinds[k] * off * VW * 0.62, dy = kinds[k] ? 0 : off * VH;
        return c.left + dx < q.right - 3 && c.right + dx > q.left + 3 && c.top + dy < q.bottom - 3 && bot + dy > q.top + 3;
      });
      let s0 = SW + 20 + k * 50;
      while (s0 < MS * 0.95 && hit(s0)) s0 += 10;
      return s0;
    });
    [0, 1, 2].sort((p, q) => s[p] - s[q]).forEach((k, n, all) => { if (n && s[k] < s[all[n - 1]] + 50) s[k] = s[all[n - 1]] + 50; });
    el.cells.slice(0, 3).forEach((c, k) => put(el.finale, '--d' + (k + 1), '1'));
    lsKey = '';                                                       // (--d is lineupStarts' too: it writes its own again)
    const last = Math.max(...s.map((v, k) => v + dur[k]));
    return { s, kinds, dur, ms: MS, h0: SW + 80, last, end: Math.max(MS + 240, last + 260) };
  };

  /* Last page. The pack of the book flies from the plum plate into the fourth place (ENGINE: centre and base ease in-out
     over tf -0.02..0.55, the size settles by 0.35, a hop of 7 % of the stage). The three other packs rise from below the
     page; each waits until the flying pack has left the column it rises through, so two packs never pass through each
     other. Geometry is read once per viewport size (never inside a frame of a transition that already has it). */
  let lsKey = '', lsVal = null;
  const lineupStarts = () => {
    const key = W.innerWidth + 'x' + W.innerHeight + '|' + adjNow;
    if (key === lsKey) return lsVal;
    lsKey = key; lsVal = null;
    const b = W.FDBook;
    if (!b || typeof b.slotRect !== 'function') return null;
    let a, z;
    try { a = b.slotRect(4); z = b.slotRect(5); } catch (e) { return null; }
    if (!a || !z || !a.height || !z.height) { lsKey = ''; return null; }
    const cells = el.cells.slice(0, 3).map(c => c.getBoundingClientRect());
    if (cells.some(c => !c.width)) { lsKey = ''; return null; }
    const SH = W.innerHeight, lerp = (p, q, k) => p + (q - p) * k;
    // last moment the flying pack stands in the way of pack k rising from below (B) or dropping in from above (A).
    // Where two rows overlap at rest (phones: 2 x 2), that much overlap is the composition, not a collision.
    const zTop = z.bottom - z.height * 0.932;
    const clearB = cells.map(() => -1), clearA = cells.map(() => -1);
    const grid = cells[2].top > cells[0].top + cells[0].height * 0.3;   // phones: 2 x 2
    const fly = [];
    for (let tf = -0.02; tf <= 0.56; tf += 0.01) {
      const ks = easeInOut(clamp((tf + 0.02) / 0.37)), kp = clamp((tf + 0.02) / 0.57), e = easeInOut(kp);
      const h = lerp(a.height, z.height, ks), half = h * 0.2;      // the pack itself is 0.4 of its frame's height wide
      const cx = lerp(a.left + a.width / 2, z.left + z.width / 2, e);
      const fb = lerp(a.bottom, z.bottom, e) - Math.sin(Math.PI * kp) * SH * 0.07;
      const bottom = fb - h * 0.052, top = fb - h * 0.932;
      fly.push({ tf, left: cx - h * 0.235, right: cx + h * 0.235, top, bottom });
      cells.forEach((c, k) => {
        if (cx + half <= c.left + 3 || cx - half >= c.right - 3) return;
        if (bottom > c.top + 3) clearB[k] = tf;
        if (top < c.bottom - Math.max(0, c.bottom - zTop) - 3) clearA[k] = tf;
      });
    }
    // each pack starts once its way is free: from below when that way opens in time, else from above; a beat apart
    const plan = cells.map((c, k) => {
      const above = clearB[k] > 0.4 && clearA[k] < clearB[k];
      const free = above ? clearA[k] : clearB[k];
      return { k, dir: above ? -1 : 1, s: Math.min(0.5, Math.max(0.02 + k * 0.08, free < 0 ? 0 : free + 0.02)) };
    });
    plan.slice().sort((p, q) => p.s - q.s).forEach((p, n, all) => { if (n && p.s < all[n - 1].s + 0.04) p.s = Math.min(0.52, all[n - 1].s + 0.04); });
    /* Phones. The flight starts over the left column, so nothing can rise through it for the first third of the step,
       and the page would stand empty around the pack. The top left pack comes in from the left edge instead (62 vw of
       travel): it starts as early as it can without ever touching the flying pack, which leaves that corner as it goes. */
    let sideIn = null, sideR = null;
    if (grid) {
      const c = cells[0], travel = W.innerWidth * 0.62, d = 0.32;
      const hit = s => fly.some(q => q.tf >= s && q.top < c.bottom - 3 && q.bottom > c.top + 3 &&
        c.right - (1 - backOut(seg(q.tf, s, s + d), 0.5)) * travel > q.left + 2);
      let s = 0.04;
      while (s < 0.3 && hit(s)) s += 0.01;
      sideIn = { s, d };
      plan[0].s = s; plan[0].dir = 1;
      /* The top right pack mirrors it from the right edge (it used to drop in from above, across the heading). The part
         of its place that the plum pack covers at rest is composition; above that line the two never touch. */
      const c2 = cells[1], bot2 = c2.bottom - Math.max(0, c2.bottom - zTop);
      const hit2 = s2 => fly.some(q => q.tf >= s2 && q.top < bot2 - 3 && q.bottom > c2.top + 3 &&
        c2.left + (1 - backOut(seg(q.tf, s2, s2 + d), 0.5)) * travel < q.right - 2);
      let s2 = Math.max(0.1, s + 0.08);
      while (s2 < 0.5 && hit2(s2)) s2 += 0.01;
      sideR = { s: s2, d };
      plan[1].s = s2; plan[1].dir = 1;
    }
    plan.forEach(p => put(el.finale, '--d' + (p.k + 1), String(p.dir)));
    lsVal = plan.map(p => p.s);
    lsVal.grid = grid; lsVal.side = sideIn; lsVal.sideR = sideR;
    return lsVal;
  };

  /* leaving the pinned book: drop every inline property the choreography wrote */
  const clearInline = () => {
    touched.forEach(n => { Object.keys(n._fd || {}).forEach(k => n.style.removeProperty(k)); n._fd = {}; });
    touched.clear(); lsKey = '';
    [el.title, el.top, el.finale, el.sw, ...el.plates].forEach(n => { if (!n) return; ['is-on', 'is-out', 'is-live'].forEach(c => { n.classList.remove(c); n['_c' + c] = undefined; }); });
    lastU = null;
  };

  /* =====================================================================
     TITLE: the pack's top edge sits 0.34 x-height above the baseline of «хрустит.» (measured from the real font):
     the pack overlaps the word (R4c: 0.3-0.6 x-height) and never hides it
     ===================================================================== */
  const OVERLAP = 0.34;
  let fitRaf = 0, adjNow = 0;
  const fitTitle = () => {
    const w2 = $('.title__w2', el.h1);
    if (!w2 || !el.slot || !el.slot.offsetHeight) return;
    const cs = getComputedStyle(w2), fs = parseFloat(cs.fontSize) || 0;
    if (!fs) return;
    const probe = D.createElement('span');
    probe.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline';
    w2.appendChild(probe);
    const base = probe.getBoundingClientRect().bottom;
    probe.remove();
    let xh = fs * 0.452;
    try {
      const ctx = D.createElement('canvas').getContext('2d');
      ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${fs}px ${cs.fontFamily}`;
      const m = ctx.measureText('х');
      if (m.actualBoundingBoxAscent > fs * 0.3 && m.actualBoundingBoxAscent < fs * 0.7) xh = m.actualBoundingBoxAscent;
    } catch (e) {}
    const r = el.slot.getBoundingClientRect();
    const it = parseFloat(getComputedStyle(el.title).getPropertyValue('--pk-it')) || 0.068;
    const adj = clamp(adjNow + (base - OVERLAP * xh) - (r.top + it * r.height), -fs * 0.3, fs * 0.3);
    if (Math.abs(adj - adjNow) < 0.6) return;
    adjNow = adj;
    el.title.style.setProperty('--pk-adj', adj.toFixed(1) + 'px');
    if (W.FDBook && typeof W.FDBook.refresh === 'function') { try { W.FDBook.refresh(); } catch (e) {} }
  };
  const queueFit = () => { cancelAnimationFrame(fitRaf); fitRaf = requestAnimationFrame(fitTitle); };
  if (D.fonts && D.fonts.ready) D.fonts.ready.then(queueFit); else W.addEventListener('load', queueFit);
  W.addEventListener('resize', queueFit, { passive: true });

  /* =====================================================================
     STATIC BOOK: opacity reveals, the open page, the pill stepping aside while the title passes under it
     ===================================================================== */
  let io = null, scRaf = 0;
  const pagesList = [el.title, ...el.plates, el.finale];
  const stepAside = () => {
    scRaf = 0;
    if (pinned() || !el.ui || !el.h1) return;
    const a = el.h1.getBoundingClientRect(), b = el.ui.getBoundingClientRect();
    // the words, not the full-width heading box
    const words = $$('.title__w', el.h1).map(w => w.getBoundingClientRect());
    const hit = words.some(w => w.left < b.right && w.right > b.left && w.top < b.bottom + 4 && w.bottom > b.top - 4) && a.bottom > 0;
    cls(el.ui, 'is-hidden', hit);
  };
  /* the open page is the one under the middle of the window, whatever way the reader got there (an instant jump, a
     dragged scrollbar, a restored position). Below the book (the info pages and the footer) no flavour is open:
     the pill says «Где купить» and the browser colour goes back to the paper. */
  const pickPage = () => {
    if (pinned()) return;
    const mid = W.innerHeight / 2;
    let found = -1;
    for (let i = 0; i < pagesList.length; i++) { const r = pagesList[i].getBoundingClientRect(); if (r.top <= mid && r.bottom > mid) { found = i; break; } }
    if (found < 0 && el.finale.getBoundingClientRect().bottom <= mid) found = 6;
    if (found >= 0) setPage(found);
  };
  const onScroll = () => { if (!scRaf) scRaf = requestAnimationFrame(() => { stepAside(); pickPage(); }); };
  const staticOn = () => {
    if (io) return;
    if (!('IntersectionObserver' in W)) pagesList.forEach(p => p.classList.add('is-in'));
    else {
      io = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); } }),
        { rootMargin: '0px 0px -12% 0px', threshold: 0.08 });
      pagesList.forEach(p => io.observe(p));
    }
    W.addEventListener('scroll', onScroll, { passive: true });
    W.addEventListener('scrollend', pickPage, { passive: true });
    W.addEventListener('resize', onScroll, { passive: true });
    stepAside(); pickPage();
  };
  const staticOff = () => {
    if (io) { io.disconnect(); io = null; }
    W.removeEventListener('scroll', onScroll); W.removeEventListener('scrollend', pickPage); W.removeEventListener('resize', onScroll);
    if (el.ui) cls(el.ui, 'is-hidden', false);
  };

  /* =====================================================================
     NAVIGATION: switch, CTA, deep links
     ===================================================================== */
  const go = target => {
    const b = W.FDBook;
    closeSheet();
    hold = null; fin = null;
    if (b && typeof b.jumpTo === 'function' && (pinned() || b.mode === 'static')) {
      // the switch answers the tap itself: its thumb slides now, not when the pack has turned (the page opens at the swap)
      // ... and so do the buy pill and the browser colour: the whole chrome names the flavour that was asked for
      const i = FLAVORS.indexOf(target);
      jumpTo = target === 'buy' ? 5 : i + 1; jumpAt = performance.now();
      const seq = ++goSeq;
      if (pinned() && i >= 0) {
        if (el.sw) {
          el.sw.dataset.i = String(i);
          el.swBtns.forEach((x, k) => { if (k === i) x.setAttribute('aria-current', 'true'); else x.removeAttribute('aria-current'); });
        }
        showPill(target);
        if (el.theme) el.theme.setAttribute('content', (CFG.walls || {})[target] || '#FFF6E0');
      }
      const pr = Promise.resolve(b.jumpTo(target));
      if (!pinned()) pr.then(() => requestAnimationFrame(pickPage));
      else pr.then(() => setTimeout(() => { if (seq === goSeq) showPill(flavorNow); }, 120));   // whatever became of the jump, the pill names the open page
      return pr;
    }
    const node = target === 'buy' ? el.finale : el.plates[FLAVORS.indexOf(target)] || el.title;
    node.scrollIntoView({ behavior: 'auto', block: 'start' });
    pickPage();
    return Promise.resolve();
  };
  D.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('[data-jump]');
    if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    e.preventDefault();
    go(a.dataset.jump);
  });
  /* intent: as soon as a pointer, a finger or the focus reaches a control that opens another page, that page's pictures
     and the pack frame it lands on start downloading, so the page turn that follows has something to land on (PLAN-info
     10.4: a tap answers at once). One small request per flavour, once; nothing on save-data connections. */
  const warmed = new Set();
  const warmTo = target => {
    if (!target || warmed.has(target) || !pinned()) return;
    warmed.add(target);
    const i = FLAVORS.indexOf(target);
    near(target === 'buy' ? 5 : i + 1);
    const c = navigator.connection;
    if (i < 0 || (c && c.saveData)) return;
    const q = A.seq && A.seq[target], dir = q && q.sd && q.sd.dir;
    if (!dir) return;
    // the frame the pack lands on, then the edge-on frame (13 KB): what a jump that has to wait can show of its target
    const get = src => { try { const im = new Image(); im.decoding = 'async'; im.src = src; if (im.decode) im.decode().catch(() => {}); } catch (e) {} };
    get(dir + '01.webp');
    if (q.edge && Array.isArray(q.edge.src) && q.edge.src[0]) get(q.edge.src[0]);   // ENGINE draws frame 19 only
  };
  const intent = e => { const a = e.target.closest && e.target.closest('[data-jump]'); if (a) warmTo(a.dataset.jump); };
  ['pointerover', 'touchstart', 'focusin'].forEach(t => D.addEventListener(t, intent, { passive: true }));
  const fromHash = () => HASH[hashKey()];
  W.addEventListener('hashchange', () => {
    const t = fromHash();
    if (!t || idOf(pageNow) === t) return;
    deepDone = false;
    go(t).then(() => { deepDone = true; }, () => { deepDone = true; });
  });

  /* =====================================================================
     BOOT
     ===================================================================== */
  let unsub = null;
  const applyMode = () => {
    if (pinned()) {
      staticOff();
      pagesList.forEach(p => p.classList.remove('is-in'));
      const b = W.FDBook;
      if (b && typeof b.onUpdate === 'function') { if (!unsub) unsub = b.onUpdate((u, st) => render(u, st)); if (lastU == null) render(b.u || 0); }
      else render(0);
    } else {
      clearInline();
      warm1 = true; pagesList.forEach((p, i) => { if (i) setNear(p); });
      staticOn();
    }
    queueFit();
  };
  // below the book the sound toggle has nothing to do: it steps aside, the buy pill stays
  D.addEventListener('fd:info', e => { if (el.ui) cls(el.ui, 'is-info', !!(e.detail && e.detail.visible)); });
  D.addEventListener('fd:mode', applyMode);
  D.addEventListener('fd:page', e => {
    if (!e.detail || typeof e.detail.page !== 'number') return;
    // ENGINE names the target on the first frame of every cut (early): the pill, the sheet and the status answer at the tap,
    // and the choreography knows where the cut is going (the pages in between stay shut, the target's print travels in)
    if (e.detail.early && hold && pinned()) hold.to = e.detail.page;
    if (pinned()) setPage(e.detail.page); else pickPage();          // static book: the middle of the window decides
  });
  W.addEventListener('pageshow', e => { if (e.persisted) { applyMode(); if (pinned() && W.FDBook) render(W.FDBook.u || 0); } });

  const b0 = W.FDBook;
  setPage(b0 && typeof b0.page === 'number' ? b0.page : 0, true);
  applyMode();

  // a deep link in the URL that was opened opens its page: #dynya or #melon, #arbuz or #watermelon, #abrikos or #apricot,
  // #sliva or #plum, #kupit or #buy. Without one the book opens on the title page (the inline boot script in index.html
  // drops the hash on a reload and never lets the browser restore a scroll offset).
  const target = !FROZEN && fromHash();
  if (target) {
    deepDone = false;
    // ENGINE's layout-family reload passes the open page in the hash: it is the book's own state, not an address to keep
    const own = !!(W.FD_BOOT && W.FD_BOOT.reflow);
    const settled = () => {
      deepDone = true;
      if (own && location.hash) { try { history.replaceState(history.state, '', location.pathname + location.search); } catch (e) {} }
    };
    const want = target === 'buy' ? 5 : FLAVORS.indexOf(target) + 1;
    warmFirst(); near(want);
    const ready = b0 && b0.ready && typeof b0.ready.then === 'function' ? b0.ready : Promise.resolve();
    const loaded = new Promise(r => { if (D.readyState === 'complete') r(); else W.addEventListener('load', r, { once: true }); });
    // open it once the book is ready, and make sure it stuck (smooth scroll may still be settling right after load)
    let tries = 0;
    const openIt = () => {
      if (pageNow === want || ++tries > 3) { settled(); return; }
      go(target).then(() => setTimeout(openIt, 700));
    };
    Promise.all([ready, loaded]).then(() => requestAnimationFrame(() => requestAnimationFrame(openIt)));
  }
  // the first plate's pictures load once the title page has painted
  const warm = () => {
    if (warm1) { near(1); return; }
    const c = navigator.connection;
    if (c && c.saveData) return;                                   // data saver: only the reader's own first move
    // phones: once the intro has played (ENGINE's fd:intro carries its length) and the page has been quiet for a moment
    setTimeout(warmFirst, 4800);
  };
  if (D.readyState === 'complete') setTimeout(warm, 600); else W.addEventListener('load', () => setTimeout(warm, 600), { once: true });
})();
