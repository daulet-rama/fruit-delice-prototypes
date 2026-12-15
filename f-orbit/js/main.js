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
};

const root = document.documentElement;
const GL = root.classList.contains('gl');
const REDUCED = root.classList.contains('reduced');
const $ = (s, p = document) => p.querySelector(s), $$ = (s, p = document) => [...p.querySelectorAll(s)];
const sections = CONFIG.stops.map(s => s.id === 'hero' ? $('#top') : $('#' + s.id));
const buy = $('#buy'), dock = $('#dock'), pill = $('#buyPill'), words = $('#words');
const themeMeta = $('meta[name=theme-color]');

// buy buttons
const ARROW = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M7 17 17 7m0 0H8.5M17 7v8.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
$('#shops').innerHTML = CONFIG.buy.map(b => `<a class="shop${b.ghost ? ' ghost' : ''}" href="${b.url}" data-shop="${b.id}"${/^https?:/.test(b.url) ? ' target="_blank" rel="noopener"' : ''}>${b.label}${ARROW}</a>`).join('');

// giant outline words (pseudo-element text: decoration, kept out of the reading order)
words.innerHTML = sections.map(s => `<span data-w="${s.dataset.word}" style="--n:${s.dataset.word.length}"></span>`).join('');
const wordEls = $$('span', words);

// ---------- scroll -> t (0 hero, 1..4 flavours) ----------
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const PAL = CONFIG.stops.map(s => ({ bg1: hex(s.bg1), bg2: hex(s.bg2), ink: hex(s.ink), main: hex(s.main) }));
const mix = (a, b, f) => a.map((v, i) => Math.round(v + (b[i] - v) * f));
const css = c => `rgb(${c[0]},${c[1]},${c[2]})`;
export const state = { t: 0, active: -1, fog: [1, .93, .82], covered: false };
let anchors = [], buyTop = 1e9;
function measure() {
  const vh = innerHeight;
  anchors = sections.map((s, i) => i === 0 ? 0 : Math.max(0, s.offsetTop + s.offsetHeight / 2 - vh / 2));
  buyTop = buy.offsetTop;
}
function tick() {
  const y = scrollY; let t = 0;
  const n = anchors.length - 1;
  if (y >= anchors[n]) t = n + Math.min(1, (y - anchors[n]) / Math.max(1, buyTop - anchors[n]));
  else for (let i = 0; i < n; i++) if (y < anchors[i + 1]) { t = i + (y - anchors[i]) / (anchors[i + 1] - anchors[i]); break; }
  state.t = t;
  state.covered = buy.getBoundingClientRect().top <= 0;
  const a = Math.min(n, Math.round(t));
  // palette: continuous blend on scroll (snaps per section when motion is reduced)
  const f = REDUCED ? a : Math.min(n, t), i0 = Math.floor(f), i1 = Math.min(n, i0 + 1), k = f - i0, ke = k * k * (3 - 2 * k);
  const P = PAL[i0], Q = PAL[i1];
  const bg1 = mix(P.bg1, Q.bg1, ke), bg2 = mix(P.bg2, Q.bg2, ke);
  root.style.setProperty('--bg1', css(bg1)); root.style.setProperty('--bg2', css(bg2));
  root.style.setProperty('--ink', css(mix(P.ink, Q.ink, ke))); root.style.setProperty('--main', css(mix(P.main, Q.main, ke)));
  state.fog = mix(bg1, bg2, .55).map(v => v / 255);
  if (a !== state.active) {
    state.active = a;
    wordEls.forEach((w, i) => w.classList.toggle('on', i === a));
    $$('button', dock).forEach((b, i) => b.setAttribute('aria-pressed', String(i + 1 === a)));
    themeMeta.content = CONFIG.stops[a].bg1;
  }
  sections.forEach((s, i) => s.classList.toggle('on', Math.abs(t - i) < .42));
  const near = buy.getBoundingClientRect().top < innerHeight * .78;
  dock.classList.toggle('away', near); pill.classList.toggle('away', near);
}
export function go(i) { // i = stop index
  measure();
  scrollTo({ top: anchors[i] + (i ? 1 : 0), behavior: REDUCED ? 'auto' : 'smooth' });
}
document.addEventListener('click', e => {
  const el = e.target.closest('[data-go]'); if (!el) return;
  const i = CONFIG.stops.findIndex(s => s.id === el.dataset.go); if (i < 0) return;
  e.preventDefault(); go(i);
});
let raf = 0;
const onScroll = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; tick(); }); };
addEventListener('scroll', onScroll, { passive: true });
addEventListener('resize', () => { measure(); tick(); });
addEventListener('load', () => { measure(); tick(); });
if (document.fonts?.ready) document.fonts.ready.then(() => { measure(); tick(); });
measure(); tick();

// ---------- WebGL flight (desktop) ----------
if (GL) {
  import('./scene.js')
    .then(m => m.start({ canvas: $('#gl'), state, go, stops: CONFIG.stops, assets: window.FD_ASSETS || {} }))
    .catch(err => { console.warn('WebGL scene unavailable, static layout', err); root.classList.replace('gl', 'static'); measure(); tick(); });
}
