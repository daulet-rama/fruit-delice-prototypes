/* Fruit Delice · «Четыре планеты» — hero planets (three.js, lazy) + mini-game «Набери 50 г» (canvas 2D). */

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

const FLAVORS = {
  melon:      { name: 'Дыня',    from: 'из дыни',     line: 'Янтарный хруст, сладкий как июль', deep: '#A45500', glow: 0xffc45a, size: 1.05, shape: [1.1, .93, 1.1], rough: .62, tilt: .35 },
  watermelon: { name: 'Арбуз',   from: 'из арбуза',   line: 'Сочное лето, сухой хруст',         deep: '#9E0608', glow: 0xff7a52, size: 1.16, shape: [1, 1, 1],        rough: .34, tilt: -.25 },
  apricot:    { name: 'Абрикос', from: 'из абрикоса', line: 'Солнечный хруст с кислинкой',      deep: '#A82E00', glow: 0xffae57, size: .9,  shape: [1.02, .98, 1],   rough: .8,  tilt: .2 },
  plum:       { name: 'Слива',   from: 'из сливы',    line: 'Глубокий вкус, тёмный хруст',      deep: '#45103F', glow: 0xd27ac4, size: .86, shape: [.94, 1.08, .94], rough: .42, tilt: -.3 },
};
const ORDER = ['melon', 'watermelon', 'apricot', 'plum'];
const A = Object.assign({ pouch: {}, chips: {}, planets: {}, stickers: {} }, window.FD_ASSETS || {});

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const RM = matchMedia('(prefers-reduced-motion: reduce)');
let reduced = RM.matches;
RM.addEventListener?.('change', e => { reduced = e.matches; });
const state = { flavor: 'melon' };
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
function pouchUrl(id) { const p = A.pouch[id]; return p ? (innerWidth <= 760 ? p.srcM : p.src) : null; }
function preload(id) {
  const u = pouchUrl(id); if (!u || preloaded[u]) return preloaded[u];
  const im = new Image(); im.src = u; preloaded[u] = im.decode().catch(() => {}); return preloaded[u];
}
let swapToken = 0;
async function swapPouch(id) {
  const p = A.pouch[id]; if (!p) return;
  const token = ++swapToken;
  const apply = () => {
    pouchEl.srcset = `${p.srcM} 334w, ${p.src} 560w`; pouchEl.src = p.src;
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
  $('meta[name="theme-color"]').setAttribute('content', f.deep);
  $$('.picker__btn').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.flavor === id)));
  swapPouch(id);
  fName.textContent = f.name; fLine.textContent = f.line; fDesc.textContent = `Фруктовые чипсы ${f.from}, 50 г`;
  fBox.classList.remove('is-in'); void fBox.offsetWidth; fBox.classList.add('is-in');
  fLive.textContent = `${f.name}. ${f.line}`;
  onFlavor.forEach(fn => fn(id));
}
$('#picker').addEventListener('click', e => { const b = e.target.closest('.picker__btn'); if (b) setFlavor(b.dataset.flavor); });
addEventListener('load', () => { setTimeout(() => ORDER.forEach(preload), 400); });

/* ======== «Где купить» floating button hides over the buy band ======== */
const fab = $('#buyFab');
new IntersectionObserver(es => fab.classList.toggle('is-hidden', es[es.length - 1].isIntersecting), { threshold: .15 }).observe($('#buy'));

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
  const rim = new THREE.DirectionalLight(FLAVORS[state.flavor].glow, 2.4); rim.position.set(1.1, .15, -.5); scene.add(rim);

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
    mesh.rotation.set(f.tilt, i * 1.7, f.tilt * .5);
    const pivot = new THREE.Group(); pivot.add(mesh); scene.add(pivot);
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
    rim.color.setHex(FLAVORS[id].glow);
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

/* ======== mini-game «Набери 50 г» ======== */
function initGame() {
  const field = $('#field'), cv = $('#gameCanvas'), ctx = cv.getContext('2d');
  const gramsEl = $('#grams'), barEl = $('#gramsBar'), timerEl = $('#timer'), live = $('#gameLive');
  const ovStart = $('#ovStart'), ovWin = $('#ovWin'), ovLose = $('#ovLose'), playBtn = $('#playBtn'), soundBtn = $('#soundBtn');
  field.tabIndex = 0;
  const imgs = {};
  const img = url => { if (!url) return null; if (!imgs[url]) { const im = new Image(); im.decoding = 'async'; im.src = url; imgs[url] = im; } return imgs[url]; };
  let W = 0, H = 0, dpr = 1, mode = 'idle', grams = 0, elapsed = 0, spawnT = 0, countT = 0, lastSec = -1, milestone = 0;
  let chips = [], parts = [], pops = [];
  const pouch = { x: 0, tx: 0, v: 0, sq: 0, sv: 0 };
  const keys = { l: 0, r: 0 };
  let raf = 0, last = 0, visible = false;
  const P = () => {
    const ph = clamp(H * .34, 130, 220), pw = ph * (A.pouch[state.flavor]?.ratio || .54);
    return { ph, pw, top: H - ph - 22, mouthY: H - ph - 22 + ph * .085 };
  };
  const chipList = () => A.chips[state.flavor] || [];

  function resize() {
    const r = field.getBoundingClientRect();
    dpr = Math.min(devicePixelRatio || 1, 2); W = r.width; H = r.height;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!pouch.x) pouch.x = pouch.tx = W / 2;
    pouch.x = pouch.tx = clamp(pouch.tx, 40, W - 40);
    kick();
  }

  /* idle teaser chips hanging in the air */
  function teaser() {
    chips = [];
    const list = chipList(), n = W < 600 ? 5 : 8;
    for (let k = 0; k < n; k++) {
      const size = (W < 600 ? 60 : 86) * (.85 + Math.random() * .3);
      chips.push({ x: W * (.1 + .8 * ((k + .5) / n)) + (Math.random() - .5) * 30, y: H * (.3 + Math.random() * .32), size, rot: Math.random() * 6.28, vr: 0, vy: 0,
        sway: 0, ph: Math.random() * 6.28, t: 0, img: img(list[k % Math.max(1, list.length)]), st: 'idle' });
    }
  }

  function spawn() {
    const list = chipList();
    const size = (W < 600 ? 58 : 80) * (.85 + Math.random() * .35);
    const k = elapsed / CONFIG.roundSeconds;
    chips.push({ x: size / 2 + Math.random() * (W - size), y: -size, size, rot: Math.random() * 6.28, vr: reduced ? 0 : (Math.random() - .5) * 3.2,
      vy: H * (reduced ? .3 : .5) * (1 + k * .55) * (.85 + Math.random() * .3), sway: reduced ? 0 : 18 + Math.random() * 34, ph: Math.random() * 6.28, t: 0,
      img: img(list[(Math.random() * list.length) | 0]), g: 3 + ((Math.random() * 3) | 0), st: 'fall' });
  }

  function setGrams(v) {
    grams = v;
    gramsEl.textContent = Math.min(v, CONFIG.goalGrams);
    barEl.style.width = Math.min(100, (v / CONFIG.goalGrams) * 100) + '%';
    gramsEl.classList.remove('bump'); void gramsEl.offsetWidth; gramsEl.classList.add('bump');
  }
  function setTimer(s) { timerEl.textContent = `0:${String(s).padStart(2, '0')}`; timerEl.classList.toggle('hurry', mode === 'play' && s <= 5); }

  function start() {
    ovStart.hidden = true; ovWin.hidden = true; ovLose.hidden = true;
    grams = 0; setGrams(0); gramsEl.classList.remove('bump'); elapsed = 0; spawnT = .2; lastSec = -1; milestone = 0;
    chips = []; parts = []; pops = [];
    setTimer(CONFIG.roundSeconds);
    mode = 'count'; countT = reduced ? 1 : 2.1;
    field.classList.add('is-playing');
    field.focus({ preventScroll: true });
    const r = field.getBoundingClientRect();
    if (r.top < 0 || r.bottom > innerHeight) field.scrollIntoView({ block: 'center', behavior: reduced ? 'auto' : 'smooth' });
    live.textContent = 'Игра началась. Ловите чипсы.';
    kick();
  }
  function end(won) {
    mode = won ? 'win' : 'lose';
    field.classList.remove('is-playing');
    timerEl.classList.remove('hurry');
    keys.l = keys.r = 0;
    const hadFocus = field.contains(document.activeElement);
    if (won) {
      if (!reduced) burst();
      live.textContent = '50 граммов хруста! Победа.';
      setTimeout(() => { ovWin.hidden = false; if (hadFocus) $('.btn', ovWin)?.focus({ preventScroll: true }); }, reduced ? 150 : 650);
    } else {
      $('#loseGrams').textContent = grams;
      live.textContent = `Время вышло: ${grams} граммов.`;
      ovLose.hidden = false; if (hadFocus) $('.btn', ovLose)?.focus({ preventScroll: true });
      chips.forEach(c => { if (c.st === 'fall') c.st = 'gone'; });
    }
    kick();
  }

  function burst() {
    const { mouthY } = P(), list = chipList(), n = W < 600 ? 34 : 56;
    for (let k = 0; k < n; k++) {
      const ang = -Math.PI / 2 + (Math.random() - .5) * 2.3, sp = (W < 600 ? 520 : 760) * (.55 + Math.random() * .6);
      parts.push({ x: pouch.x, y: mouthY, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, rot: Math.random() * 6.28, vr: (Math.random() - .5) * 10,
        size: (W < 600 ? 40 : 58) * (.7 + Math.random() * .5), img: img(list[k % Math.max(1, list.length)]), life: 2.2 + Math.random() * .8 });
    }
    pouch.sv -= 9;
  }

  function catchChip(c) {
    c.st = 'in'; c.k = 0;
    setGrams(grams + c.g);
    const { mouthY } = P();
    pops.push({ x: c.x, y: mouthY - 26, t: 0, text: `+${c.g} г` });
    pouch.sv -= reduced ? 0 : 5.5;
    crunch();
    const m = Math.floor(Math.min(grams, 50) / 10);
    if (m > milestone && grams < CONFIG.goalGrams) { milestone = m; live.textContent = `${grams} граммов`; }
    if (grams >= CONFIG.goalGrams) end(true);
  }

  function update(dt) {
    const { pw, mouthY, ph } = P();
    if (mode === 'count') { countT -= dt; if (countT <= 0) { mode = 'play'; } }
    if (mode === 'play') {
      elapsed += dt;
      const left = Math.max(0, CONFIG.roundSeconds - elapsed), sec = Math.ceil(left);
      if (sec !== lastSec) { lastSec = sec; setTimer(sec); }
      spawnT -= dt;
      if (spawnT <= 0) { spawn(); const k = elapsed / CONFIG.roundSeconds; spawnT = reduced ? .8 : (.5 - .2 * k) * (.8 + Math.random() * .4); }
      if (keys.l || keys.r) pouch.tx = clamp(pouch.tx + (keys.r - keys.l) * W * (reduced ? .6 : .95) * dt, pw / 2, W - pw / 2);
      if (left <= 0) end(false);
    }
    pouch.tx = clamp(pouch.tx, pw / 2 + 6, W - pw / 2 - 6);
    if (reduced) { pouch.x += (pouch.tx - pouch.x) * Math.min(1, dt * 16); }
    else { const f = (pouch.tx - pouch.x) * 260 - pouch.v * 24; pouch.v += f * dt; pouch.x += pouch.v * dt; }
    { const f = -pouch.sq * 320 - pouch.sv * 16; pouch.sv += f * dt; pouch.sq += pouch.sv * dt; }

    for (const c of chips) {
      c.t += dt;
      if (c.st === 'idle') { if (!reduced) { c.rot += dt * .25 * Math.sin(c.ph); } continue; }
      if (c.st === 'fall' || c.st === 'gone') {
        c.y += c.vy * dt; c.x += Math.cos(c.t * 2.1 + c.ph) * c.sway * dt; c.rot += c.vr * dt;
        if (c.st === 'fall' && mode === 'play' && Math.abs(c.x - pouch.x) < pw * .5 && c.y > mouthY - c.size * .35 && c.y < mouthY + ph * .28) catchChip(c);
        else if (c.y - c.size > H) c.dead = true;
      } else if (c.st === 'in') {
        c.k += dt / .24; c.x += (pouch.x - c.x) * Math.min(1, dt * 14); c.y += (mouthY - c.y) * Math.min(1, dt * 20);
        if (c.k >= 1) c.dead = true;
      }
    }
    if (mode === 'idle') { /* keep teaser */ } else chips = chips.filter(c => !c.dead);
    for (const p of parts) { p.vy += 1500 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; p.life -= dt;
      if (p.y > H - p.size * .3 && p.vy > 0) { p.y = H - p.size * .3; p.vy *= -.32; p.vx *= .7; p.vr *= .6; } }
    parts = parts.filter(p => p.life > 0);
    for (const p of pops) p.t += dt;
    pops = pops.filter(p => p.t < .9);
  }

  function drawChip(c, x, y, size, rot, alpha = 1) {
    ctx.save(); ctx.globalAlpha = alpha; ctx.translate(x, y); ctx.rotate(rot);
    const im = c.img;
    if (im && im.complete && im.naturalWidth) {
      const r = im.naturalWidth / im.naturalHeight, w = r >= 1 ? size : size * r, h = r >= 1 ? size / r : size;
      ctx.shadowColor = 'rgba(40, 12, 0, .38)'; ctx.shadowBlur = size * .16; ctx.shadowOffsetY = size * .08;
      ctx.drawImage(im, -w / 2, -h / 2, w, h);
    } else {
      ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--main') || '#f2a622';
      ctx.beginPath(); ctx.ellipse(0, 0, size * .45, size * .32, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    const { ph, pw, top, mouthY } = P();
    const pim = img(A.pouch[state.flavor]?.srcM);
    // floor shadow
    ctx.save(); ctx.globalAlpha = .28; ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.ellipse(pouch.x, H - 18, pw * .62 * (1 - pouch.sq * .4), 9, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    const idleBob = (c) => (c.st === 'idle' && !reduced) ? Math.sin(c.t * 1.4 + c.ph) * 6 : 0;
    // falling chips (behind the pouch)
    for (const c of chips) if (c.st !== 'in') drawChip(c, c.x, c.y + idleBob(c), c.size, c.rot);
    // pouch body (squash & stretch anchored at the bottom)
    const sx = 1 - pouch.sq * .5, sy = 1 + pouch.sq;
    ctx.save(); ctx.translate(pouch.x, H - 22); ctx.scale(sx, sy);
    const tilt = reduced ? 0 : clamp(pouch.v / 2600, -.12, .12); ctx.rotate(tilt);
    const yTop = -ph, mY = -ph + ph * .085;
    const mrx = pw * .46, mry = Math.max(6, pw * .09);
    if (pim && pim.complete && pim.naturalWidth) {
      const cropY = pim.naturalHeight * .085;
      ctx.drawImage(pim, 0, cropY, pim.naturalWidth, pim.naturalHeight - cropY, -pw / 2, mY, pw, ph - ph * .085);
    } else { ctx.fillStyle = '#fff6e0'; ctx.beginPath(); ctx.roundRect(-pw / 2, mY, pw, ph * .915, 14); ctx.fill(); }
    // open top of the bag: dark inside, thin back rim, bright front lip
    const g = ctx.createLinearGradient(0, mY - mry, 0, mY + mry);
    g.addColorStop(0, 'rgba(18,6,0,.96)'); g.addColorStop(1, 'rgba(70,30,8,.92)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, mY, mrx, mry, 0, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255,240,215,.45)';
    ctx.beginPath(); ctx.ellipse(0, mY, mrx, mry, 0, Math.PI, Math.PI * 2); ctx.stroke();
    // chips sinking in: visible above the front lip only
    ctx.save(); ctx.beginPath(); ctx.rect(-W, mY - 4000, W * 2, 4000); ctx.ellipse(0, mY, mrx, mry, 0, 0, Math.PI * 2); ctx.clip();
    for (const c of chips) if (c.st === 'in') drawChip(c, (c.x - pouch.x) / sx, (c.y - (H - 22)) / sy + c.k * c.size * .7, c.size * (1 - c.k * .3), c.rot, 1);
    ctx.restore();
    ctx.lineCap = 'round'; ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(255,252,245,.98)';
    ctx.beginPath(); ctx.ellipse(0, mY, mrx, mry, 0, Math.PI * .02, Math.PI * .98); ctx.stroke();
    ctx.restore();
    void yTop;
    // burst
    for (const p of parts) drawChip(p, p.x, p.y, p.size, p.rot, clamp(p.life / .6, 0, 1));
    // +g pops
    ctx.textAlign = 'center'; ctx.font = `900 ${W < 600 ? 22 : 28}px Nunito, sans-serif`;
    for (const p of pops) { ctx.globalAlpha = 1 - p.t / .9; ctx.fillStyle = '#FFF6E0'; ctx.fillText(p.text, p.x, p.y - p.t * 60); }
    ctx.globalAlpha = 1;
    // countdown
    if (mode === 'count') {
      const n = Math.ceil(countT / (reduced ? 1 : .7));
      const k = (countT % .7) / .7;
      ctx.save(); ctx.translate(W / 2, H * .45); const s = reduced ? 1 : .8 + .5 * k; ctx.scale(s, s);
      ctx.globalAlpha = reduced ? 1 : clamp(k * 1.6, 0, 1); ctx.fillStyle = '#FFF6E0'; ctx.font = `900 ${W < 600 ? 110 : 160}px Nunito, sans-serif`;
      ctx.textBaseline = 'middle'; ctx.fillText(reduced ? 'Старт' : String(Math.max(1, n)), 0, 0); ctx.restore(); ctx.globalAlpha = 1;
    }
  }

  function frame(now) {
    raf = 0;
    const dt = Math.min(.04, (now - last) / 1000 || .016); last = now;
    update(dt); draw();
    const busy = mode === 'play' || mode === 'count' || parts.length || pops.length || chips.some(c => c.st === 'in' || c.st === 'gone') || Math.abs(pouch.x - pouch.tx) > .5 || Math.abs(pouch.sq) > .002;
    if (visible && !document.hidden && (busy || (mode === 'idle' && !reduced))) raf = requestAnimationFrame(frame);
  }
  function kick() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } }

  /* input */
  const toLocal = e => e.clientX - field.getBoundingClientRect().left;
  field.addEventListener('pointerdown', e => {
    if (mode !== 'play' && mode !== 'count') return;
    if (e.target.closest('button, a')) return;
    pouch.tx = toLocal(e); field.setPointerCapture?.(e.pointerId); kick();
  });
  field.addEventListener('pointermove', e => {
    if (mode !== 'play' && mode !== 'count') return;
    if (e.pointerType === 'mouse' || e.buttons) { pouch.tx = toLocal(e); kick(); }
  });
  field.addEventListener('keydown', e => {
    const k = e.key;
    if ((mode === 'play' || mode === 'count') && (k === 'ArrowLeft' || k === 'a' || k === 'ф')) { keys.l = 1; e.preventDefault(); kick(); }
    else if ((mode === 'play' || mode === 'count') && (k === 'ArrowRight' || k === 'd' || k === 'в')) { keys.r = 1; e.preventDefault(); kick(); }
    else if (k === 'Escape' && (mode === 'play' || mode === 'count')) { e.preventDefault(); end(false); }
  });
  field.addEventListener('keyup', e => {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'ф') keys.l = 0;
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'в') keys.r = 0;
  });
  field.addEventListener('blur', () => { keys.l = keys.r = 0; });
  playBtn.addEventListener('click', start);
  $$('[data-restart]', field).forEach(b => b.addEventListener('click', start));

  /* optional crunch sound: off by default, only after a click on the toggle */
  let actx = null, soundOn = false;
  soundBtn.addEventListener('click', () => {
    soundOn = !soundOn; soundBtn.setAttribute('aria-pressed', String(soundOn));
    if (soundOn) { try { actx ||= new (window.AudioContext || window.webkitAudioContext)(); actx.resume?.(); crunch(); } catch { soundOn = false; } }
  });
  function crunch() {
    if (!soundOn || !actx) return;
    const len = .11, buf = actx.createBuffer(1, Math.floor(actx.sampleRate * len), actx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) { const t = i / d.length; d[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, 2.4) * (Math.random() < .35 ? 1 : .3); }
    const src = actx.createBufferSource(); src.buffer = buf;
    const bp = actx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1700 + Math.random() * 1800; bp.Q.value = .8;
    const g = actx.createGain(); g.gain.value = .55;
    src.connect(bp).connect(g).connect(actx.destination); src.start();
  }

  onFlavor.add(() => { if (mode === 'idle') teaser(); kick(); });
  new IntersectionObserver(es => { visible = es[es.length - 1].isIntersecting; if (visible) kick(); }, { rootMargin: '80px' }).observe(field);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });
  new ResizeObserver(() => { resize(); if (mode === 'idle') teaser(); }).observe(field);
  resize(); teaser();
  if (new URLSearchParams(location.search).has('qa')) window.__fdGame = { chips: () => chips, pouch, mode: () => mode, grams: () => grams, P };
  // warm the sprite cache for every flavor once the page is idle
  (window.requestIdleCallback || setTimeout)(() => ORDER.forEach(id => { (A.chips[id] || []).forEach(img); img(A.pouch[id]?.srcM); }));
}

/* ======== boot ======== */
initGame();
const startGL = () => initPlanets();
if (document.readyState === 'complete') startGL(); else addEventListener('load', startGL, { once: true });
