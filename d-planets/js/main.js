/* Fruit Delice · «Четыре планеты» — hero planets (three.js, lazy) + mini-game «Набери 50 г» (js/game.js). */
import { initGame } from './game.js';

/* ======== CONFIG: buy buttons (labels + urls from brand.json → buy_links_PLACEHOLDER) ======== */
const CONFIG = {
  buy: {
    wb:   { label: 'Wildberries', url: '#buy' },
    ozon: { label: 'Ozon', url: '#buy' },
    b2b:  { label: 'Оптом и для магазинов', url: '#buy' },
  },
  roundSeconds: 30,
  goalGrams: 50,
};

/* c = page palette (mirrors the CSS ramps), sky = the looming planet in the game shader, the rest = hero planet */
const FLAVORS = {
  melon:      { name: 'Дыня',    from: 'из дыни',     line: 'Янтарный хруст, сладкий как июль', glow3: 0xffd75a, size: 1.05, shape: [1.08, .95, 1.08], rough: .62, tilt: .32,
                c: { main: '#FFB000', deep: '#D96400', deeper: '#8F3A00', glow: '#FFE066', ink: '#8F3A00' },
                sky: { mode: 0, repeat: 2.2, spin: .07, spin0: .6, tilt: -.2, gloss: .16 } },
  watermelon: { name: 'Арбуз',   from: 'из арбуза',   line: 'Сочное лето, сухой хруст',         glow3: 0xff7a52, size: 1.16, shape: [1, 1, 1],          rough: .34, tilt: -.26,
                c: { main: '#E8402F', deep: '#9E0608', deeper: '#560306', glow: '#FF7A52', ink: '#9E0608' },
                sky: { mode: 1, repeat: 3, spin: .06, spin0: .4, tilt: -.22, gloss: .4 } },
  apricot:    { name: 'Абрикос', from: 'из абрикоса', line: 'Солнечный хруст с кислинкой',      glow3: 0xffae57, size: .9,  shape: [1.02, .98, 1],     rough: .8,  tilt: .2,
                c: { main: '#F07423', deep: '#A82E00', deeper: '#5C1A00', glow: '#FFAE57', ink: '#A82E00' },
                sky: { mode: 0, repeat: 1.5, spin: .06, spin0: 1.1, tilt: -.2, gloss: .1 } },
  plum:       { name: 'Слива',   from: 'из сливы',    line: 'Глубокий вкус, тёмный хруст',      glow3: 0xd27ac4, size: .86, shape: [.95, 1.06, .95],   rough: .42, tilt: -.3,
                c: { main: '#8E3D8A', deep: '#45103F', deeper: '#230721', glow: '#C566B4', ink: '#45103F' },
                sky: { mode: 0, repeat: 1.6, spin: .06, spin0: 2.2, tilt: -.2, gloss: .5 } },
};
const ORDER = ['melon', 'watermelon', 'apricot', 'plum'];
const A = Object.assign({ pouch: {}, chips: {}, planets: {}, stickers: {}, chipst: {}, gpouch: {} }, window.FD_ASSETS || {});

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const RM = matchMedia('(prefers-reduced-motion: reduce)');
let reduced = RM.matches;
const reducedFns = new Set();
RM.addEventListener?.('change', e => { reduced = e.matches; reducedFns.forEach(fn => fn(reduced)); });
const state = { flavor: FLAVORS[document.documentElement.dataset.flavor] ? document.documentElement.dataset.flavor : 'watermelon' };
const onFlavor = new Set();

/* ======== buy buttons from CONFIG ======== */
$$('[data-buy]').forEach(a => { const c = CONFIG.buy[a.dataset.buy]; if (c) { a.textContent = c.label; a.href = c.url; } });

/* ======== picker orbs (CSS spheres with the skin texture) ======== */
$$('.orb[data-orb]').forEach(o => {
  const p = A.planets[o.dataset.orb];
  if (p) { o.style.backgroundImage = `url(${p.srcM})`; if (p.tile) o.style.backgroundSize = 'cover'; }
});

/* ======== flavor switching ======== */
const pouchEl = $('#pouch');
const stage = $('#stage');
const preloaded = {};
function pouchUrl(id) { const p = A.pouch[id]; if (!p) return null; const need = pouchEl.getBoundingClientRect().width * Math.min(devicePixelRatio || 1, 2);
  return need <= p.wM ? p.srcM : (need <= p.w || !p.src2x ? p.src : p.src2x); }
const srcsetOf = p => `${p.srcM} ${p.wM}w, ${p.src} ${p.w}w` + (p.src2x ? `, ${p.src2x} ${p.w2x}w` : '');
function preload(id) {
  const u = pouchUrl(id); if (!u || preloaded[u]) return preloaded[u];
  const im = new Image(); im.src = u; preloaded[u] = im.decode().catch(() => {}); return preloaded[u];
}
let swapToken = 0;
async function swapPouch(id) {
  const p = A.pouch[id]; if (!p) return;
  const token = ++swapToken;
  const apply = () => {
    pouchEl.srcset = srcsetOf(p); pouchEl.src = p.src;
    pouchEl.alt = `Пакет Fruit Delice «Фруктовые снеки ${FLAVORS[id].from}», 50 г`;
  };
  if (reduced) { await preload(id); if (token === swapToken) { apply(); pouchEl.animate([{ opacity: .35 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' }); } return; }
  const out = pouchEl.animate([{ transform: 'perspective(900px) rotateY(0deg) scale(1)' }, { transform: 'perspective(900px) rotateY(88deg) scale(.92)' }],
    { duration: 170, easing: 'cubic-bezier(.5,0,.9,.4)', fill: 'forwards' });
  await Promise.all([out.finished.catch(() => {}), preload(id)]);
  if (token !== swapToken) return;
  apply();
  out.cancel();
  pouchEl.animate([
    { transform: 'perspective(900px) rotateY(-88deg) scale(.92)' },
    { transform: 'perspective(900px) rotateY(10deg) scale(1.05)', offset: .55 },
    { transform: 'perspective(900px) rotateY(-3deg) scale(.99)', offset: .8 },
    { transform: 'perspective(900px) rotateY(0deg) scale(1)' }], { duration: 640, easing: 'cubic-bezier(.2,.7,.3,1)' });
}

const fName = $('#fName'), fLine = $('#fLine'), fDesc = $('#fDesc'), fBox = $('#flavorText'), fLive = $('#flavorLive');
function setFlavor(id) {
  if (!FLAVORS[id] || id === state.flavor) return;
  state.flavor = id;
  const f = FLAVORS[id];
  document.documentElement.dataset.flavor = id;
  $('meta[name="theme-color"]').setAttribute('content', f.c.deep);
  $$('.picker__btn').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.flavor === id)));
  swapPouch(id);
  fName.textContent = f.name; fLine.textContent = f.line; fDesc.textContent = `Фруктовые чипсы ${f.from}, 50 г`;
  fBox.classList.remove('is-in'); void fBox.offsetWidth; fBox.classList.add('is-in');
  fLive.textContent = `${f.name}. ${f.line}`;
  onFlavor.forEach(fn => fn(id));
}
$('#picker').addEventListener('click', e => { const b = e.target.closest('.picker__btn'); if (b) setFlavor(b.dataset.flavor); });
addEventListener('load', () => { setTimeout(() => ORDER.forEach(preload), 400); });

/* ======== «Где купить» floating button: hidden while the game sits under it and over the buy band ======== */
const fab = $('#buyFab');
const hideFor = { game: false, buy: false };
const syncFab = () => fab.classList.toggle('is-hidden', hideFor.game || hideFor.buy);
new IntersectionObserver(es => { hideFor.game = es[es.length - 1].isIntersecting; syncFab(); }, { rootMargin: '0px 0px -80% 0px' }).observe($('#game'));
new IntersectionObserver(es => { hideFor.buy = es[es.length - 1].isIntersecting; syncFab(); }, { threshold: .12 }).observe($('#buy'));

/* ======== orbit geometry shared by WebGL and the CSS fallback ======== */
const hero = $('.hero');
const FRONT = 0.56;                 // radians: the "forward" slot (front, right of the pouch)
const TILT = 0.14;                  // orbit plane tilt on screen
const geo = { W: 0, H: 0, cx: 0, cy: 0, pw: 0, ph: 0, Rx: 0, Ry: 0, base: 0, mobile: false };
function measure() {
  const hr = hero.getBoundingClientRect(), sr = stage.getBoundingClientRect();
  geo.W = hr.width; geo.H = hr.height; geo.mobile = hr.width <= 760;
  geo.cx = sr.left - hr.left + sr.width / 2; geo.cy = sr.top - hr.top + sr.height / 2;
  geo.pw = sr.width; geo.ph = sr.height;
  geo.Rx = geo.mobile ? Math.min(geo.W * .39, 168) : Math.min(geo.W * .33, 480, geo.ph * .8);
  geo.Ry = geo.Rx * (geo.mobile ? .3 : .26);
  geo.base = geo.mobile ? clamp(geo.W * .085, 26, 38) : clamp(geo.H * .071, 44, 66);
}
function orbitPos(a, rScale = 1) {
  const ex = geo.Rx * rScale * Math.sin(a), ey = geo.Ry * rScale * Math.cos(a), c = Math.cos(TILT), s = Math.sin(TILT);
  return { x: geo.cx + ex * c - ey * s, y: geo.cy + ex * s + ey * c, z: Math.cos(a) };
}
const wrapPI = a => Math.atan2(Math.sin(a), Math.cos(a));

/* ======== WebGL planets ======== */
async function initPlanets() {
  const canvas = $('#planets');
  let THREE, renderer;
  try {
    THREE = await import('three');
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  } catch (err) { console.warn('planets: WebGL unavailable, CSS fallback', err); return fallbackOrbs(); }
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 6000); cam.position.z = 3000;
  scene.add(new THREE.HemisphereLight(0xfff4e0, 0x4a2010, 1.25));
  const key = new THREE.DirectionalLight(0xfff0da, 2.7); key.position.set(-.9, 1.1, 1.2); scene.add(key);
  const rim = new THREE.DirectionalLight(FLAVORS[state.flavor].glow3, 2.4); rim.position.set(1.1, .15, -.5); scene.add(rim);

  const loader = new THREE.TextureLoader();
  const small = innerWidth <= 760;
  const texCache = {};
  const tex = (url, srgb = true) => {
    if (texCache[url]) return texCache[url];
    const t = loader.load(url, () => requestRender());
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    return (texCache[url] = t);
  };

  /* planets */
  const sphere = new THREE.SphereGeometry(1, 72, 48);
  const planets = ORDER.map((id, i) => {
    const f = FLAVORS[id], pa = A.planets[id];
    const opts = { roughness: f.rough, metalness: 0, color: 0xffffff };
    if (id === 'apricot') Object.assign(opts, { sheen: 1, sheenColor: new THREE.Color(0xffd2a8), sheenRoughness: .55 });
    if (id === 'plum' || id === 'watermelon') Object.assign(opts, { clearcoat: .55, clearcoatRoughness: .35 });
    const mat = new THREE.MeshPhysicalMaterial(opts);
    if (pa) {
      const t = tex(small ? pa.srcM : pa.src);
      if (pa.tile) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 1); }
      mat.map = t;
      if (pa.bump && !small) { mat.bumpMap = tex(pa.bump, false); mat.bumpScale = 2; }
    }
    const mesh = new THREE.Mesh(sphere, mat);
    mesh.rotation.y = i * 1.7;                                   // spins about its own axis
    // the axis leans only in the screen plane (plus a hair away from the camera), so both poles sit on the silhouette:
    // the UV-sphere pinch never faces the viewer
    const axis = new THREE.Group(); axis.rotation.set(-.05, 0, f.tilt * .55); axis.add(mesh);
    const pivot = new THREE.Group(); pivot.add(axis); scene.add(pivot);
    return { id, i, f, pivot, mesh, act: { x: id === state.flavor ? 1 : 0, v: 0 }, hov: { x: 0, v: 0 } };
  });

  /* depth-only occluder = the pouch silhouette, so planets pass behind the DOM <img> */
  const occTex = loader.load(pouchEl.currentSrc || pouchEl.src, () => requestRender());
  const occ = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: occTex, alphaTest: .5, colorWrite: false }));
  occ.renderOrder = -1; scene.add(occ);

  /* orbit ring (dashed, depth-tested so the back half hides behind the pouch) */
  const RING_N = 240;
  const ringGeo = new THREE.BufferGeometry();
  ringGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((RING_N + 1) * 3), 3));
  const ring = new THREE.Line(ringGeo, new THREE.LineDashedMaterial({ color: 0xfff6e0, dashSize: 7, gapSize: 9, transparent: true, opacity: .42 }));
  scene.add(ring);

  /* chip asteroids along the orbit */
  const NCHIP = small ? 7 : 12;
  const chipMats = [];
  const asteroids = Array.from({ length: NCHIP }, (_, k) => {
    const m = new THREE.SpriteMaterial({ transparent: true, depthWrite: false });
    chipMats.push(m);
    const s = new THREE.Sprite(m); scene.add(s);
    return { s, m, a: (k / NCHIP) * Math.PI * 2 + Math.random() * .3, r: 1 + (Math.random() - .5) * .26, size: (small ? 17 : 30) + Math.random() * (small ? 9 : 18),
      spin: (Math.random() - .5) * 1.4, rot: Math.random() * 6.28, ph: Math.random() * 6.28, lift: (Math.random() - .5) * (small ? 16 : 34) };
  });
  function setChipTextures(id) {
    const list = A.chips[id] || [];
    asteroids.forEach((ast, k) => { if (list.length) { ast.m.map = tex(list[k % list.length]); ast.m.needsUpdate = true; ast.s.visible = true; } else ast.s.visible = false; });
  }
  setChipTextures(state.flavor);

  /* state */
  const idx = id => ORDER.indexOf(id);
  const orbit = { x: FRONT - idx(state.flavor) * Math.PI / 2, v: 0 };
  let orbitTarget = orbit.x;
  let t = 0, raf = 0, last = 0, visible = true, hovered = null, settleT = 0;

  function layout() {
    measure();
    renderer.setSize(geo.W, geo.H, false);
    cam.left = -geo.W / 2; cam.right = geo.W / 2; cam.top = geo.H / 2; cam.bottom = -geo.H / 2; cam.updateProjectionMatrix();
    const pos = ringGeo.attributes.position;
    for (let k = 0; k <= RING_N; k++) {
      const p = orbitPos((k / RING_N) * Math.PI * 2);
      pos.setXYZ(k, p.x - geo.W / 2, geo.H / 2 - p.y, p.z * 600);
    }
    pos.needsUpdate = true; ringGeo.computeBoundingSphere(); ring.computeLineDistances();
    requestRender();
  }

  const spring = (o, target, dt, k, d) => { const f = (target - o.x) * k - o.v * d; o.v += f * dt; o.x += o.v * dt; };
  function update(dt) {
    t += dt;
    const still = reduced;
    if (still) { orbit.x = orbitTarget; orbit.v = 0; } else spring(orbit, orbitTarget, dt, 70, 12);
    const wob = still ? 0 : Math.sin(t * .35) * .05;
    const bob = still ? 0 : Math.sin(t * 1.1) * (geo.mobile ? 4 : 7);
    pouchEl.style.translate = `0 ${bob.toFixed(2)}px`;
    occ.position.set(geo.cx - geo.W / 2, geo.H / 2 - (geo.cy + bob), 0);
    occ.scale.set(geo.pw, geo.ph, 1);
    for (const p of planets) {
      const target = p.id === state.flavor ? 1 : 0;
      if (still) { p.act.x = target; p.hov.x = hovered === p ? 1 : 0; }
      else { spring(p.act, target, dt, 160, 13); spring(p.hov, hovered === p ? 1 : 0, dt, 260, 18); }
      const a = orbit.x + wob + p.i * Math.PI / 2;
      const q = orbitPos(a);
      const depth = .8 + .3 * (q.z * .5 + .5);
      const r = geo.base * p.f.size * depth * (1 + .26 * p.act.x + .08 * p.hov.x);
      const lift = still ? 0 : Math.sin(t * 1.3 + p.i * 1.9) * (geo.mobile ? 3 : 6);
      p.pivot.position.set(q.x - geo.W / 2, geo.H / 2 - q.y + lift, q.z * 600);
      p.pivot.scale.set(r * p.f.shape[0], r * p.f.shape[1], r * p.f.shape[2]);
      if (!still) p.mesh.rotation.y += dt * (.22 + .5 * p.act.x);
    }
    for (const ast of asteroids) {
      if (!still) { ast.a += dt * .045; ast.rot += dt * ast.spin; }
      const q = orbitPos(ast.a + orbit.x * .15, ast.r);
      const depth = .78 + .32 * (q.z * .5 + .5);
      ast.s.position.set(q.x - geo.W / 2, geo.H / 2 - q.y + ast.lift + (still ? 0 : Math.sin(t * .9 + ast.ph) * 5), q.z * 600 + 1);
      ast.s.scale.set(ast.size * depth, ast.size * depth, 1);
      ast.m.rotation = ast.rot;
    }
  }

  function frame(now) {
    raf = 0;
    if (!visible || document.hidden) return;
    const dt = Math.min(.05, (now - last) / 1000 || .016); last = now;
    update(dt);
    renderer.render(scene, cam);
    settleT -= dt;
    if (!reduced || settleT > 0) raf = requestAnimationFrame(frame);
  }
  function requestRender() { settleT = Math.max(settleT, .6); if (!raf && visible && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } }

  /* interaction: click a planet = choose flavor; hover = pointer */
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function pick(e) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, cam);
    const hit = ray.intersectObjects(planets.map(p => p.mesh), false)[0];
    return hit ? planets.find(p => p.mesh === hit.object) : null;
  }
  canvas.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    const p = pick(e); if (p !== hovered) { hovered = p; canvas.style.cursor = p ? 'pointer' : ''; requestRender(); }
  });
  canvas.addEventListener('pointerleave', () => { hovered = null; canvas.style.cursor = ''; requestRender(); });
  canvas.addEventListener('click', e => { const p = pick(e); if (p) setFlavor(p.id); });

  onFlavor.add(id => {
    const cur = orbit.x;
    orbitTarget = cur + wrapPI((FRONT - idx(id) * Math.PI / 2) - cur);
    rim.color.setHex(FLAVORS[id].glow3);
    setChipTextures(id);
    requestRender();
  });

  new IntersectionObserver(es => { visible = es[es.length - 1].isIntersecting; requestRender(); }).observe(hero);
  document.addEventListener('visibilitychange', requestRender);
  let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(layout, 120); });
  RM.addEventListener?.('change', requestRender);
  layout();
  document.documentElement.classList.add('gl-ready');
}

function fallbackOrbs() {
  document.documentElement.classList.add('no-gl');
  const box = $('#orbs');
  const draw = () => {
    measure(); box.innerHTML = '';
    ORDER.forEach((id, i) => {
      const q = orbitPos(FRONT - ORDER.indexOf(state.flavor) * Math.PI / 2 + i * Math.PI / 2);
      const o = document.createElement('span'); o.className = 'orb'; const pa = A.planets[id];
      if (pa) o.style.backgroundImage = `url(${pa.srcM})`;
      const s = geo.base * 2 * FLAVORS[id].size * (.8 + .3 * (q.z * .5 + .5)) * (id === state.flavor ? 1.3 : 1);
      Object.assign(o.style, { left: q.x + 'px', top: q.y + 'px', zIndex: q.z > 0 ? 4 : 1, pointerEvents: 'auto', cursor: 'pointer' });
      o.style.setProperty('--s', s + 'px');
      o.addEventListener('click', () => setFlavor(id));
      box.appendChild(o);
    });
  };
  draw(); onFlavor.add(draw); addEventListener('resize', draw);
}

/* ======== boot ======== */
const hexRGB = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)).join(',');
initGame({ A, FLAVORS, ORDER, state, onFlavor, CONFIG, $, $$, clamp,
  reduced: () => reduced, onReducedChange: fn => reducedFns.add(fn), glowRGB: () => hexRGB(FLAVORS[state.flavor].c.glow) });
const startGL = () => initPlanets();
if (document.readyState === 'complete') startGL(); else addEventListener('load', startGL, { once: true });
