/* Fruit Delice «Лето хрустит» · INFO LAYER (PLAN-info §8). Vanilla, no dependencies, GSAP never needed.
   Without this file the layer is still complete: all content visible, details/summary native, facts hidden.
   It adds: FD_FACTS (hide-when-empty), the active flavour (follows the book), the shop links from FD_CONFIG,
   the book's paper leaf light under each info page, the I2 reveal (mask wipe ≤ 560 ms, IntersectionObserver)
   and the phone specimen row. Public API: window.FDInfo.setFlavor(f), .setFacts(obj), .refresh(). */
(() => {
  'use strict';

  /* ===== FD_FACTS: client data (PLAN-info 8.4). Every field stays null until the client confirms it;
     an empty fact hides its block with no gap, and nothing here is ever invented.
     To fill it without editing this file, set window.FD_FACTS = {...} before info.js, or call FDInfo.setFacts({...}). */
  const FD_FACTS = {
    nutrition: null,   // per 100 g: { melon: { kcal, protein, fat, carbs }, watermelon: {…}, apricot: {…}, plum: {…} }
    shelf_life: null,  // e.g. '12 месяцев'
    storage: null,     // e.g. 'в сухом прохладном месте'
    maker: null,       // { name, address }
    b2b: null,         // { label, url }: the wholesale contact; wins over FD_CONFIG.buy.b2b
    rating: null,      // { kaspi, ozon, count, url }
    reviews: null      // [ { text, author, source, url } ]
  };
  if (window.FD_FACTS && typeof window.FD_FACTS === 'object') Object.assign(FD_FACTS, window.FD_FACTS);
  window.FD_FACTS = FD_FACTS;

  // the site root, from this script's own URL (asset paths in FD_ASSETS are relative to it)
  const SCRIPT = document.currentScript;
  const SITE = new URL('../', SCRIPT && SCRIPT.src ? SCRIPT.src : document.baseURI);

  const info = document.getElementById('info');
  if (!info && !document.querySelector('.info-foot')) return;

  const root = document.documentElement;
  const FLAVORS = ['melon', 'watermelon', 'apricot', 'plum'];
  const RU = {
    melon:      { name: 'дыня',    with: 'с\u00a0дыней' },
    watermelon: { name: 'арбуз',   with: 'с\u00a0арбузом' },
    apricot:    { name: 'абрикос', with: 'с\u00a0абрикосом' },
    plum:       { name: 'слива',   with: 'со\u00a0сливой' }
  };
  const isF = f => FLAVORS.indexOf(f) >= 0;
  const $$ = (s, r) => Array.prototype.slice.call((r || document).querySelectorAll(s));
  const has = v => v != null && v !== '' && !(typeof v === 'string' && !v.trim()) && !(Array.isArray(v) && !v.length);
  const num = v => (v === null || v === '' || v === undefined || !isFinite(+v)) ? null : +v;
  const fmt = v => new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 }).format(v);
  const mq = q => (window.matchMedia ? matchMedia(q) : { matches: false });
  const PHONE = mq('(max-width: 760px)');
  const SVG_EXT = '<svg class="info-ext" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M5 11 11 5M6.5 5H11v4.5"/></svg>';
  const SVG_STAR = '<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="m8 1.6 1.9 4 4.4.5-3.3 3 .9 4.3L8 11.2l-3.9 2.2.9-4.3-3.3-3 4.4-.5Z"/></svg>';

  /* ===== active flavour =====
     The book (INTERFACES §2) announces it with document 'fd:page' {page, flavor} and <html data-flavor>.
     The title and last pages carry no flavour: the layer keeps the last one the reader saw. */
  let flavor = null;
  function setFlavor(f) {
    if (!isF(f)) return;
    if (wantF) { wantF = null; clearTimeout(wantT); }          // a direct call outruns a queued one
    if (f === flavor) return;
    flavor = f;
    if (info) info.setAttribute('data-f', f);
    $$('[data-info-with]').forEach(el => { el.textContent = RU[f].with; });
    $$('[data-info-name]').forEach(el => { el.textContent = RU[f].name; });
    renderNutrition();
    renderShops();
    leadRow();
  }
  /* The book's page turns reach the layer late: the layer lies below the book, nobody sees it during a turn, and its
     writes (texts, table, shop rows) plus leadRow's layout read would land on the turn's heaviest frame (the edge-on
     swap). The last flavour named wins; it is applied 1.4 s later in idle time, or at once when the layer comes on screen. */
  let wantF = null, wantT = 0;
  const applyWant = () => { clearTimeout(wantT); wantT = 0; const f = wantF; wantF = null; if (f) setFlavor(f); };
  function queueFlavor(f) {
    if (!isF(f)) return;
    wantF = f;
    clearTimeout(wantT);
    wantT = setTimeout(() => { if (window.requestIdleCallback) requestIdleCallback(applyWant, { timeout: 600 }); else applyWant(); }, 1400);
  }
  document.addEventListener('fd:page', e => { if (e.detail) queueFlavor(e.detail.flavor); });
  document.addEventListener('fd:info', e => { if (e.detail && e.detail.visible && wantF) applyWant(); });
  if (window.MutationObserver) {
    new MutationObserver(() => queueFlavor(root.getAttribute('data-flavor')))
      .observe(root, { attributes: true, attributeFilter: ['data-flavor'] });
    // fallback for a book without the contract: the switch's current button
    const sw = document.querySelector('.switch');
    if (sw) {
      const btns = () => $$('button, a', sw);
      new MutationObserver(() => {
        const b = sw.querySelector('[aria-current="true"], [aria-pressed="true"]');
        if (!b) return;
        const f = b.getAttribute('data-flavor') || b.getAttribute('data-f') || FLAVORS[btns().indexOf(b)];
        queueFlavor(f);
      }).observe(sw, { subtree: true, attributes: true, attributeFilter: ['aria-current', 'aria-pressed'] });
    }
  }

  /* ===== shops: labels and URLs from FD_CONFIG.buy (js/config.js, PLAN S9), wholesale from FD_FACTS.b2b.
     A URL becomes a link (new tab, rel=noopener, ↗); no URL stays a muted entry. Never a #buy self-link. */
  function buyEntry(id) {
    const buy = (window.FD_CONFIG && window.FD_CONFIG.buy) || null;
    if (!buy) return {};
    if (Array.isArray(buy)) return buy.filter(b => b && b.id === id)[0] || {};
    return buy[id] || {};
  }
  function shop(id) {
    let e = buyEntry(id);
    if (id === 'b2b' && FD_FACTS.b2b && has(FD_FACTS.b2b.url)) e = FD_FACTS.b2b;
    let url = has(e.url) ? String(e.url).trim() : '';
    if (!url && e.perFlavour && flavor && has(e.perFlavour[flavor])) url = String(e.perFlavour[flavor]).trim();
    if (/^#/.test(url)) url = '';
    const label = id === 'b2b' && FD_FACTS.b2b && has(FD_FACTS.b2b.label) ? String(FD_FACTS.b2b.label).trim() : null;
    return { url, label };
  }
  function renderShops() {
    const rating = FD_FACTS.rating || {};
    $$('[data-shop]').forEach(el => {
      const id = el.getAttribute('data-shop');
      const s = shop(id);
      if (!el.hasAttribute('data-text')) el.setAttribute('data-text', el.textContent.trim());
      const text = (el.hasAttribute('data-shop-label') && s.label) || el.getAttribute('data-text');
      const want = s.url ? 'a' : 'span';
      let node = el;
      if (el.tagName.toLowerCase() !== want) {
        node = document.createElement(want);
        Array.prototype.forEach.call(el.attributes, a => { if (a.name !== 'href' && a.name !== 'target' && a.name !== 'rel' && a.name !== 'aria-label') node.setAttribute(a.name, a.value); });
        el.replaceWith(node);
      }
      const external = /^https?:/i.test(s.url);
      const r = num(rating[id]);
      const isPill = node.classList.contains('info-shop');
      node.innerHTML = '';
      node.appendChild(document.createTextNode(text));
      if (isPill && r !== null) node.insertAdjacentHTML('beforeend', `<span class="info-shop__rate">${SVG_STAR}${fmt(r)}</span>`);
      if (s.url) {
        node.setAttribute('href', s.url);
        if (external) {
          node.setAttribute('target', '_blank');
          node.setAttribute('rel', 'noopener');
          node.setAttribute('aria-label', `${text.replace(/\u00a0/g, ' ')}${r !== null && isPill ? `, оценка ${fmt(r)}` : ''} (откроется в новой вкладке)`);
          node.insertAdjacentHTML('beforeend', SVG_EXT);
        } else {
          node.removeAttribute('target'); node.removeAttribute('rel'); node.removeAttribute('aria-label');
        }
      }
      if (isPill) node.classList.toggle('is-muted', !s.url);
    });
  }

  /* ===== facts ===== */
  function renderNutrition() {
    const box = info && info.querySelector('[data-fact="nutrition"]');
    if (!box) return;
    const n = FD_FACTS.nutrition;
    const ok = k => n && n[k] && ['kcal', 'protein', 'fat', 'carbs'].some(x => num(n[k][x]) !== null);
    const f = ok(flavor) ? flavor : FLAVORS.filter(ok)[0];
    box.hidden = !f;
    if (!f) return;
    const row = n[f];
    const cells = [['Энергия', row.kcal, 'ккал'], ['Белки', row.protein, 'г'], ['Жиры', row.fat, 'г'], ['Углеводы', row.carbs, 'г']]
      .filter(c => num(c[1]) !== null);
    box.querySelector('caption').textContent = `На\u00a0100\u00a0г, ${RU[f].name}`;
    box.querySelector('tbody').innerHTML = cells.map(c =>
      `<tr><th scope="row">${c[0]}</th><td>${fmt(num(c[1]))}\u00a0${c[2]}</td></tr>`).join('');
  }
  function renderFacts() {
    if (info) {
      const shelf = info.querySelector('[data-fact="shelf"]');
      if (shelf) {
        const parts = [FD_FACTS.shelf_life, FD_FACTS.storage].filter(has)
          .map(s => String(s).trim().replace(/\.$/, '')).map(s => s.charAt(0).toUpperCase() + s.slice(1));
        shelf.hidden = !parts.length;
        if (parts.length) {
          shelf.querySelector('[data-fact-text]').textContent = parts.join('. ') + '.';
          shelf.querySelector('.info-qa__q').textContent = has(FD_FACTS.shelf_life) ? 'Сколько хранится?' : 'Как хранить?';
        }
      }
      renderNutrition();
      const rev = info.querySelector('[data-fact="reviews"]');
      if (rev) {
        const items = Array.isArray(FD_FACTS.reviews) ? FD_FACTS.reviews.filter(r => r && has(r.text)).slice(0, 3) : [];
        rev.hidden = !items.length;
        const list = rev.querySelector('.info-reviews__list');
        if (list) {
          list.innerHTML = '';
          items.forEach(r => {
            const li = document.createElement('li');
            const q = document.createElement('blockquote');
            q.textContent = `«${String(r.text).trim().replace(/^[«"]|[»"]$/g, '')}»`;
            li.appendChild(q);
            const by = [r.author, r.source].filter(has);
            if (by.length) {
              const p = document.createElement('p');
              p.className = 'info-reviews__by';
              p.appendChild(document.createTextNode(has(r.author) ? String(r.author).trim() : ''));
              if (has(r.source)) {
                if (has(r.author)) p.appendChild(document.createTextNode(', '));
                const src = String(r.source).trim();
                if (has(r.url) && /^https?:/i.test(r.url)) {
                  const a = document.createElement('a');
                  a.href = r.url; a.target = '_blank'; a.rel = 'noopener';
                  a.textContent = src;
                  a.setAttribute('aria-label', `${src} (откроется в новой вкладке)`);
                  p.appendChild(a);
                } else p.appendChild(document.createTextNode(src));
              }
              li.appendChild(p);
            }
            list.appendChild(li);
          });
        }
      }
    }
    const mk = document.querySelector('[data-fact="maker"]');
    if (mk) {
      const m = FD_FACTS.maker;
      const t = m && [m.name, m.address].filter(has).map(s => String(s).trim()).join(', ');
      mk.hidden = !t;
      mk.textContent = t ? `Производитель: ${t}` : '';
    }
    renderShops();
  }

  /* ===== the page's leaf light: the book's paper light laid under every info page, built like ENGINE's makeLight
     (one multiply group: far canopy + near branch in the paper shade, plus white sunflecks), from the maps in
     FD_ASSETS.light and the live paper values in FDBook.CONFIG. Still, per-page pose, sun pools behind the type (CSS).
     If the engine hosts these pages itself (.fd-light inside), it yields. No maps, no light: plain paper. ===== */
  function buildLight() {
    const A = window.FD_ASSETS || {};
    const L = A.light;
    const near = L && L.near && (L.near.paper || L.near[Object.keys(L.near)[0]]);
    if (!info || !near) return;
    const B = (window.FDBook && window.FDBook.CONFIG) || {};
    const P = (Array.isArray(B.light) && B.light.filter(l => l && l.id === 'paper')[0]) || {};
    const phone = mq('(max-width: 760px), (orientation: portrait) and (max-width: 1024px)');
    const url = o => {
      const p = o && (phone.matches && o.src_m ? o.src_m : o.src);
      return p ? `url("${new URL(p, SITE).href}")` : 'none';
    };
    const maps = () => {
      info.style.setProperty('--info-l-near', url(near));
      info.style.setProperty('--info-l-far', url(L.far));
      info.style.setProperty('--info-l-fleck', L.source === 'fallback' ? 'none' : url(L.fleck));
    };
    maps();
    if (phone.addEventListener) phone.addEventListener('change', maps);
    if (A.grain) info.style.setProperty('--info-l-grain', `url("${new URL(A.grain, SITE).href}")`);
    const set = (k, v) => { if (v != null && v !== '') info.style.setProperty(k, String(v)); };
    set('--info-l-shade', P.shade); set('--info-l-o', P.o);
    set('--info-l-fleck-c', P.fleck); set('--info-l-fo', P.fo);
    set('--info-l-far-o', B.farOpacity);
    $$('.info-page', info).forEach(pg => {
      if (pg.querySelector('.fd-light, .info-light')) return;
      pg.insertAdjacentHTML('afterbegin', '<div class="info-light" aria-hidden="true">' +
        '<div class="info-light__shade"><i class="info-light__far"></i><i class="info-light__near"></i></div>' +
        '<div class="info-light__flecks"><i class="info-light__fleck"></i></div></div>');
    });
    info.classList.add('has-light');
    sunPools();
    let raf = 0;
    const again = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(sunPools); };
    window.addEventListener('resize', again, { passive: true });
    window.addEventListener('load', again, { once: true });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(again);
    if (window.ResizeObserver) { const ro = new ResizeObserver(again); $$('.info-page', info).forEach(pg => ro.observe(pg)); }   // an opened answer moves the type
  }

  /* ===== sun pools (PLAN R4a/b): green type sits in sun, never on leaf shade. Like ENGINE's poolOf: measure every
     heading and caption of a page and cut one soft hole per text out of that page's shade (--info-pool is the mask of
     .info-light__shade; holes intersect). The phone specimen row scrolls sideways, so it gets one band instead. ===== */
  const textBox = el => {
    let r = null;
    try { const g = document.createRange(); g.selectNodeContents(el); r = g.getBoundingClientRect(); } catch (e) { r = null; }
    if (!r || !r.width || !r.height) r = el.getBoundingClientRect();
    return r;
  };
  function sunPools() {
    if (!info) return;
    $$('.info-page', info).forEach(pg => {
      if (!pg.querySelector('.info-light')) return;
      const pr = pg.getBoundingClientRect();
      if (!pr.width || !pr.height) return;
      const holes = [];
      const hole = (cx, cy, rx, ry) => holes.push(
        `radial-gradient(ellipse ${rx.toFixed(0)}px ${ry.toFixed(0)}px at ${(cx - pr.left).toFixed(0)}px ${(cy - pr.top).toFixed(0)}px, transparent 0, transparent 66%, #000 100%)`);
      const of = (el, kx, px, ky, py) => {
        const r = textBox(el);
        if (!r.width || !r.height) return;
        hole(r.left + r.width / 2, r.top + r.height / 2, r.width * kx + px, r.height * ky + py);
      };
      $$('.info-h', pg).forEach(h => of(h, 0.72, 70, 0.78, 60));
      const row = pg.querySelector('.info-specs');
      if (row && PHONE.matches) {
        const c = row.querySelector('.info-spec__cap');
        if (c) { const r = c.getBoundingClientRect(); hole(pr.left + pr.width / 2, r.top + r.height / 2, pr.width * 0.95, r.height * 0.9 + 46); }
      } else $$('.info-spec__cap', pg).forEach(c => of(c, 0.75, 56, 0.9, 50));
      $$('.info-step__cap, .info-tile__cap', pg).forEach(c => of(c, 0.75, 56, 0.9, 50));
      $$('.info-qas, .info-reviews__list', pg).forEach(b => {
        const r = b.getBoundingClientRect();
        if (r.width && r.height) hole(r.left + r.width / 2, r.top + r.height / 2, r.width * 0.72 + 50, r.height * 0.72 + 60);
      });
      if (holes.length) pg.style.setProperty('--info-pool', holes.join(', '));
    });
  }

  /* ===== I1: specimens ===== */
  const one = info && info.querySelector('.info-one');
  const row = info && info.querySelector('.info-specs');
  let rowTouched = false;
  if (row) {
    // a specimen opens its flavour in the book (FDBook.jumpTo); without the book the #flavour link still works
    $$('.info-spec__link', row).forEach(a => a.addEventListener('click', e => {
      const f = a.getAttribute('data-flavor');
      const B = window.FDBook;
      setFlavor(f);
      if (B && typeof B.jumpTo === 'function') {
        e.preventDefault();
        try { Promise.resolve(B.jumpTo(f)).catch(() => {}); } catch (err) { location.hash = f; }
      }
    }));
    ['pointerdown', 'touchstart', 'wheel', 'keydown'].forEach(t => row.addEventListener(t, () => { rowTouched = true; }, { passive: true }));
    // phones: the specimen in view tints the page, as hover does on desktop
    if (window.IntersectionObserver && one) {
      const vio = new IntersectionObserver(es => {
        if (!PHONE.matches) return;
        es.forEach(en => { if (en.isIntersecting) one.setAttribute('data-view', en.target.getAttribute('data-f')); });
      }, { root: row, threshold: 0.6 });
      $$('.info-spec', row).forEach(li => vio.observe(li));
      const clear = () => { if (!PHONE.matches) one.removeAttribute('data-view'); };
      if (PHONE.addEventListener) PHONE.addEventListener('change', clear);
    }
  }
  // phones: the row opens on the book's flavour, set while the reader is elsewhere, never under their eyes
  function leadRow() {
    if (!row || rowTouched || !PHONE.matches || !flavor) return;
    const li = row.querySelector(`.info-spec[data-f="${flavor}"]`);
    if (!li) return;
    const r = row.getBoundingClientRect();
    if (r.bottom > 0 && r.top < innerHeight) return;
    row.scrollLeft = li.offsetLeft - (row.clientWidth - li.offsetWidth) / 2;
  }

  /* ===== I2: the one authored moment. Frames develop in sequence (CSS mask wipe, ≤ 560 ms each);
     what is already on screen at load is shown at once; reduced motion gets a 250 ms fade (CSS). */
  const steps = info ? $$('.info-step', info) : [];
  if (steps.length && window.IntersectionObserver) {
    info.classList.add('info-reveal');
    const done = el => setTimeout(() => el.classList.add('is-done'), 1700);
    const show = (el, instant) => {
      if (instant) el.classList.add('is-instant');
      el.classList.add('is-in');
      done(el);
    };
    const onScreen = el => { const r = el.getBoundingClientRect(); return r.top < innerHeight * 0.9 && r.bottom > 0; };
    const io = new IntersectionObserver(es => es.forEach(en => {
      if (!en.isIntersecting) return;
      io.unobserve(en.target);
      show(en.target, false);
    }), { rootMargin: '0px 0px -4% 0px', threshold: 0.12 });
    steps.forEach(s => (onScreen(s) ? show(s, true) : io.observe(s)));
  }

  /* ===== let the page know when the layer is on screen (e.g. for the pill to step aside) ===== */
  if (info && window.IntersectionObserver) {
    let vis = null;
    new IntersectionObserver(es => es.forEach(en => {
      if (en.isIntersecting === vis) return;
      vis = en.isIntersecting;
      document.dispatchEvent(new CustomEvent('fd:info', { detail: { visible: vis } }));
    })).observe(info);
  }

  /* ===== start ===== */
  try { buildLight(); } catch (e) { /* plain paper */ }
  let start = null;
  try { start = root.getAttribute('data-flavor') || (window.FDBook && window.FDBook.flavor); } catch (e) { start = null; }
  flavor = null;
  setFlavor(isF(start) ? start : (info && info.getAttribute('data-f')) || 'melon');
  renderFacts();
  // FD_CONFIG may arrive late (deferred scripts in a different order): render the shops once more on load
  window.addEventListener('load', renderShops, { once: true });
  // info.css keeps the layer out of layout until the book reports its mode (no early picture downloads); if the engine
  // never does, the layer still appears once the page has loaded
  const showLayer = () => root.classList.add('fd-info-on');
  if (document.readyState === 'complete') showLayer(); else window.addEventListener('load', showLayer, { once: true });

  window.FDInfo = {
    setFlavor: f => setFlavor(f),
    get flavor() { return flavor; },
    facts: FD_FACTS,
    setFacts(patch) { if (patch && typeof patch === 'object') Object.assign(FD_FACTS, patch); renderFacts(); },
    refresh() { renderFacts(); }
  };
})();
