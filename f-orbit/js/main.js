// Fruit Delice / F «Невесомость». Edit CONFIG only: buy links, flavours, palettes.
export const CONFIG = {
  buy: [ // labels + urls from sites/_kit/brand.json -> buy_links_PLACEHOLDER (swap urls for the real listings)
    { id: 'wb',   label: 'Wildberries',            url: '#buy' },
    { id: 'ozon', label: 'Ozon',                   url: '#buy' },
    { id: 'b2b',  label: 'Оптом и для магазинов',  url: '#buy', ghost: true },
  ],
  // index 0 = hero, 1..4 = flavour stations (same order as the sections in index.html)
  stops: [
    { id: 'hero',       bg1: '#FFF6E0', bg2: '#FFE0BD', ink: '#1E4602', main: '#F2A622' },
    { id: 'melon',      bg1: '#FFF0D2', bg2: '#FFD09C', ink: '#7A3E00', main: '#F2A622' },
    { id: 'watermelon', bg1: '#FFD2D8', bg2: '#C4EEDA', ink: '#8A0508', main: '#E3342C' },
    { id: 'apricot',    bg1: '#FFE9D2', bg2: '#FFBC90', ink: '#8A2600', main: '#F07423' },
    { id: 'plum',       bg1: '#ECE2FC', bg2: '#C6B1EE', ink: '#45103F', main: '#7B3279' },
  ],
  hold: 0.19,   // share of every scroll leg spent parked at each end: a station holds for about 38% of its section
};

const root = document.documentElement;
const GL = root.classList.contains('gl');
const REDUCED = root.classList.contains('reduced');
const $ = (s, p = document) => p.querySelector(s), $$ = (s, p = document) => [...p.querySelectorAll(s)];
const sections = CONFIG.stops.map(s => s.id === 'hero' ? $('#top') : $('#' + s.id));
const buy = $('#buy'), dock = $('#dock'), pill = $('#buyPill'), scrim = $('#scrim'), words = $('#words');
const dockBtns = $$('button', dock);
const themeMeta = $('meta[name=theme-color]');

// buy buttons
const ARROW = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M7 17 17 7m0 0H8.5M17 7v8.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
$('#shops').innerHTML = CONFIG.buy.map(b => `<a class="shop${b.ghost ? ' ghost' : ''}" href="${b.url}" data-shop="${b.id}"${/^https?:/.test(b.url) ? ' target="_blank" rel="noopener"' : ''}>${b.label}${ARROW}</a>`).join('');

// giant outline words (pseudo-element text: decoration, kept out of the reading order)
words.innerHTML = sections.map(s => `<span data-w="${s.dataset.word}" style="--n:${s.dataset.word.length}"></span>`).join('');
const wordEls = $$('span', words);

// ---------- scroll -> t (0 hero, 1..4 flavour stations, 4..5 the packs gather for the closing band) ----------
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const PAL = CONFIG.stops.map(s => ({ bg1: hex(s.bg1), bg2: hex(s.bg2), ink: hex(s.ink), main: hex(s.main) }));
const mix = (a, b, f) => a.map((v, i) => Math.round(v + (b[i] - v) * f));
const css = c => `rgb(${c[0]},${c[1]},${c[2]})`;
export const state = { t: 0, active: -1, bg1: PAL[0].bg1, bg2: PAL[0].bg2 };
let anchors = [], buyTop = 1e9;
function measure() {
  const vh = innerHeight;
  // WebGL: a station is centred in its (tall) section. Static: a flavour takes over when its heading reaches the upper third.
  anchors = sections.map((s, i) => i === 0 ? 0 : Math.max(0, root.classList.contains('gl') ? s.offsetTop + s.offsetHeight / 2 - vh / 2 : s.offsetTop - vh * .3));
  buyTop = buy.offsetTop;
}
const FORCE = /[?&]at=([\d.]+)/.test(location.search) ? +RegExp.$1 : null;   // QA hook: park the flight at a given t
const clamp01 = x => Math.min(1, Math.max(0, x));
function tick() {
  const y = scrollY, vh = innerHeight, n = anchors.length - 1, H = CONFIG.hold; let t = 0;
  if (y >= anchors[n]) { // last station holds, then the finale runs until the band's top edge is near mid-screen
    const s0 = anchors[n] + H * (anchors[n] - anchors[n - 1]), s1 = Math.max(s0 + 1, buyTop - vh * .42);
    t = n + clamp01((y - s0) / (s1 - s0));
  } else for (let i = 0; i < n; i++) if (y < anchors[i + 1]) {
    const u = (y - anchors[i]) / (anchors[i + 1] - anchors[i]), h0 = i ? H : .03;
    t = i + clamp01((u - h0) / (1 - h0 - H)); break;
  }
  if (FORCE !== null) t = FORCE;
  state.t = t;
  const a = Math.min(n, Math.round(t));
  // palette: continuous blend on scroll (snaps per section when motion is reduced)
  const f = REDUCED ? a : Math.min(n, t), i0 = Math.floor(f), i1 = Math.min(n, i0 + 1), k = f - i0, ke = k * k * (3 - 2 * k);
  const P = PAL[i0], Q = PAL[i1];
  const bg1 = state.bg1 = mix(P.bg1, Q.bg1, ke), bg2 = state.bg2 = mix(P.bg2, Q.bg2, ke);
  root.style.setProperty('--bg1', css(bg1)); root.style.setProperty('--bg2', css(bg2));
  root.style.setProperty('--ink', css(mix(P.ink, Q.ink, ke))); root.style.setProperty('--main', css(mix(P.main, Q.main, ke)));
  if (a !== state.active) {
    state.active = a;
    if (!live) wordEls.forEach((w, i) => w.classList.toggle('on', i === a));
    dockBtns.forEach((b, i) => i + 1 === a ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current'));
    themeMeta.content = CONFIG.stops[a].bg1;
  }
  const top = buy.getBoundingClientRect().top;
  dock.classList.toggle('away', top < vh);            // the dock leaves the moment the band enters
  pill.classList.toggle('away', top < vh * .55); scrim.classList.toggle('away', top < vh * .55 || y < vh * .45);
}
export function go(i) { // i = stop index
  measure();
  const y = root.classList.contains('gl') || !i ? anchors[i] + (i ? 1 : 0) : sections[i].offsetTop - 64;
  scrollTo({ top: y, behavior: REDUCED ? 'auto' : 'smooth' });
}
document.addEventListener('click', e => {
  const el = e.target.closest('[data-go]'); if (!el) return;
  const i = CONFIG.stops.findIndex(s => s.id === el.dataset.go); if (i < 0) return;
  e.preventDefault(); go(i);
});
let raf = 0, live = false;
const onScroll = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; tick(); }); };
addEventListener('scroll', onScroll, { passive: true });
addEventListener('resize', () => { measure(); tick(); });
addEventListener('load', () => { measure(); tick(); });
if (document.fonts?.ready) document.fonts.ready.then(() => { measure(); tick(); });
measure(); tick();

// ---------- WebGL flight (desktop) ----------
// The scene reports the smoothed camera parameter every frame: the copy appears only once the pack has settled,
// and the outline words sweep across the sky with the flight instead of cross-fading.
let lastOn = -2;
function onPose(ts) {
  let on = -1;
  for (let i = 1; i < sections.length; i++) if (Math.abs(ts - i) < .07) on = i;
  if (on !== lastOn) { lastOn = on; sections.forEach((s, i) => i && s.classList.toggle('on', i === on)); }
  for (let i = 0; i < wordEls.length; i++) {
    const d = i - Math.min(ts, 4.6), ad = Math.abs(d), st = wordEls[i].style;
    if (ad > 1.05) { if (st.opacity !== '0') st.opacity = '0'; continue; }
    st.opacity = Math.max(0, 1 - ad * 1.45).toFixed(3);
    st.transform = `translate3d(${(d * 105).toFixed(2)}vw,${(d * (i % 2 ? 10 : -10)).toFixed(2)}vh,0) scale(${(1 + ad * .25).toFixed(3)})`;
  }
}
function toStatic(err) {
  console.warn('WebGL scene unavailable, static layout', err);
  live = false; root.classList.remove('gl', 'live'); root.classList.add('static');
  wordEls.forEach(w => w.removeAttribute('style')); state.active = -1; measure(); tick(); staticPlay();
}
if (GL) {
  import('./scene.js')
    .then(m => m.start({ canvas: $('#gl'), row: $('#row'), state, go, onPose, assets: window.FD_ASSETS || {},
      onLive: () => { live = true; root.classList.add('live'); wordEls.forEach(w => w.classList.remove('on')); } }))
    .catch(toStatic);
} else staticPlay();

// ---------- static composition: touch zero-g (tap a pack: spin + chip burst; the collage leans after the finger) ----------
function staticPlay() {
  if (REDUCED) return;
  const ease = 'cubic-bezier(.16,1,.3,1)';
  document.addEventListener('click', e => {
    const fl = e.target.closest('.static .tap'); if (!fl) return;
    const still = fl.parentElement, img = $('img', fl), fr = fl.getBoundingClientRect(), sr = still.getBoundingClientRect();
    const cx = fr.left + fr.width / 2 - sr.left, cy = fr.top + fr.height / 2 - sr.top;
    img.animate([{ transform: 'perspective(900px) rotateY(0) scale(1)' }, { transform: 'perspective(900px) rotateY(200deg) scale(1.1)', offset: .5 }, { transform: 'perspective(900px) rotateY(360deg) scale(1)' }],
      { duration: 1100, easing: 'cubic-bezier(.3,.1,.2,1)' });
    // neighbours are pushed away and drift back
    for (const o of still.children) {
      if (o === fl || !o.classList.contains('fl')) continue;
      const r = o.getBoundingClientRect(), dx = r.left + r.width / 2 - sr.left - cx, dy = r.top + r.height / 2 - sr.top - cy, l = Math.hypot(dx, dy) || 1, push = Math.min(70, 9000 / l);
      $('img', o).animate([{ translate: '0 0' }, { translate: `${dx / l * push}px ${dy / l * push}px`, offset: .22 }, { translate: '0 0' }], { duration: 1500, easing: ease, composite: 'add' });
    }
    // a burst of loose chips from behind the pack
    const src = $$('img', still).map(i => i.getAttribute('src')).filter(s => /chip/.test(s));
    if (!src.length) return;
    for (let i = 0; i < 9; i++) {
      const s = document.createElement('img'), a = i / 9 * 6.283 + Math.random() * .6, d = sr.width * (.34 + Math.random() * .3), rot = (Math.random() - .5) * 500;
      s.src = src[i % src.length]; s.alt = ''; s.className = 'spark'; s.style.width = 9 + Math.random() * 9 + '%';
      still.append(s);
      s.animate([{ transform: `translate(${cx}px,${cy}px) translate(-50%,-50%) scale(.3) rotate(0deg)`, opacity: 0 },
        { opacity: 1, offset: .15 },
        { transform: `translate(${cx + Math.cos(a) * d}px,${cy + Math.sin(a) * d - 20}px) translate(-50%,-50%) scale(1) rotate(${rot}deg)`, opacity: 1, offset: .7 },
        { transform: `translate(${cx + Math.cos(a) * d * 1.12}px,${cy + Math.sin(a) * d * 1.12 - 34}px) translate(-50%,-50%) scale(.9) rotate(${rot * 1.2}deg)`, opacity: 0 }],
        { duration: 1300 + Math.random() * 500, easing: ease }).onfinish = () => s.remove();
    }
  });
  // lean: finger or mouse position inside a collage shifts its layers by depth
  let cur = null;
  const lean = (x, y, target) => {
    const still = target.closest?.('.static .still'); if (cur && cur !== still) { cur.style.removeProperty('--mx'); cur.style.removeProperty('--my'); }
    cur = still; if (!still) return;
    const r = still.getBoundingClientRect();
    still.style.setProperty('--mx', ((x - r.left) / r.width - .5).toFixed(3)); still.style.setProperty('--my', ((y - r.top) / r.height - .5).toFixed(3));
  };
  const hit = (x, y) => $$('.static .still').find(s => { const r = s.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; });
  addEventListener('touchmove', e => { const t = e.touches[0], s = hit(t.clientX, t.clientY); lean(t.clientX, t.clientY, s || document.body); }, { passive: true });
  addEventListener('touchend', () => lean(0, 0, document.body), { passive: true });
  addEventListener('mousemove', e => { const s = hit(e.clientX, e.clientY); lean(e.clientX, e.clientY, s || document.body); }, { passive: true });
}
