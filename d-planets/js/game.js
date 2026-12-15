/* Fruit Delice · «Набери 50 г» — the mini-game is staged in the planets world:
   the active flavour's planet looms over the field (WebGL2 shader: lit, rotating skin + starfield + atmosphere),
   chips break off its rim like a meteor shower, the player catches them with the open doypack.
   2D canvas: chips, trails, crumbs, fly-ins, the pouch (Blender render: open mouth / zipped pack). */

export function initGame(env) {
  const { A, state, onFlavor, CONFIG, $, $$, clamp } = env;
  const isReduced = () => env.reduced();
  const field = $('#field'), stageEl = $('#fieldStage'), cv = $('#gameCanvas'), ctx = cv.getContext('2d');
  const skyCv = $('#gameSky');
  const gramsEl = $('#grams'), barEl = $('#gramsBar'), timerEl = $('#timer'), comboEl = $('#combo'), live = $('#gameLive');
  const ovStart = $('#ovStart'), ovWin = $('#ovWin'), ovLose = $('#ovLose'), playBtn = $('#playBtn'), soundBtn = $('#soundBtn');
  const flashEl = $('#gameFlash');
  const GOAL = CONFIG.goalGrams, ROUND = CONFIG.roundSeconds;

  /* ---------- images ---------- */
  const imgs = {};
  const img = url => { if (!url) return null; if (!imgs[url]) { const im = new Image(); im.decoding = 'async'; im.onload = () => kick(); im.src = url; imgs[url] = im; } return imgs[url]; };
  const ready = im => im && im.complete && im.naturalWidth > 0;
  const chipList = () => (A.chips[state.flavor] || []).map(img);
  const gp = () => A.gpouch?.[state.flavor];
  function warm(id) { (A.chips[id] || []).forEach(img); img(A.chipst?.[id]); const g = A.gpouch?.[id]; if (g) { img(g.open); img(g.closed); } else img(A.pouch[id]?.srcM); }

  /* ---------- state ---------- */
  let W = 0, H = 0, dpr = 1, mode = 'idle', grams = 0, shown = 0, elapsed = 0, spawnT = 0, countT = 0, lastSec = -1, milestone = 0;
  let combo = 0, goldPlan = [], demoT = 0, zipT = -1, winT = 0;
  let chips = [], parts = [], pops = [], flies = [], dust = [];
  const pouch = { x: 0, tx: 0, v: 0, sq: 0, sv: 0, closed: 0 };
  const keys = { l: 0, r: 0 };
  const planet = { cx: 0, cy: 0, r: 0 };
  let raf = 0, last = 0, visible = false, hudTarget = { x: 60, y: 40 }, sim = false;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const lerp = (a, b, t) => a + (b - a) * t;

  /* ---------- geometry ---------- */
  function P() {
    const g = gp(), mob = W < 700;
    const ph = mob ? clamp(H * .31, 150, 186) : clamp(H * .37, 180, 250);
    const ratio = g ? g.ratio : (A.pouch[state.flavor]?.ratio || .54);
    const pw = ph * ratio, base = H - (mob ? 14 : 18), top = base - ph;
    let mx0, mx1, mTop, mBot;
    if (g) { mx0 = (g.mouth.x0 - .5) * pw; mx1 = (g.mouth.x1 - .5) * pw; mTop = top + g.mouth.top * ph; mBot = top + g.mouth.bottom * ph; }
    else { mx0 = -pw * .42; mx1 = pw * .42; mTop = top + ph * .035; mBot = top + ph * .115; }
    return { ph, pw, base, top, mx0, mx1, mTop, mBot, mouthY: (mTop + mBot) / 2, half: (mx1 - mx0) / 2 * .92 };
  }
  // front lip polyline in pouch-local coordinates (origin = bottom centre, y up is negative)
  function lipPath(p) {
    const g = gp(), path = new Path2D();
    const L = g ? g.lip.map(([x, y]) => [(x - .5) * p.pw, (y - 1) * p.ph]) : (() => {
      const pts = [], n = 16;
      for (let k = 0; k <= n; k++) { const u = k / n, x = lerp(p.mx0, p.mx1, u); pts.push([x, (p.mBot - p.base) - Math.pow(Math.abs(u * 2 - 1), 2) * (p.mBot - p.mTop) * .55]); }
      return pts;
    })();
    path.moveTo(L[0][0], -p.ph * 3); L.forEach(([x, y]) => path.lineTo(x, y)); path.lineTo(L[L.length - 1][0], -p.ph * 3); path.closePath();
    return path;
  }
  let lipCache = { key: '', path: null };
  function lip(p) { const k = state.flavor + p.pw.toFixed(1); if (lipCache.key !== k) lipCache = { key: k, path: lipPath(p) }; return lipCache.path; }

  function layout() {
    const r = field.getBoundingClientRect();
    dpr = Math.min(devicePixelRatio || 1, 2); W = r.width; H = r.height;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const mob = W < 700;
    planet.r = mob ? W * .62 : clamp(W * .3, 220, 360);
    planet.cx = W * .5; planet.cy = -planet.r * (mob ? .43 : .48);
    if (!pouch.x) pouch.x = pouch.tx = W / 2;
    const p = P();
    pouch.tx = clamp(pouch.tx, p.pw / 2 + 6, W - p.pw / 2 - 6); pouch.x = clamp(pouch.x, p.pw / 2 + 6, W - p.pw / 2 - 6);
    field.style.setProperty('--pouch-h', Math.round(p.ph + (mob ? 26 : 36)) + 'px');
    const nr = gramsEl.getBoundingClientRect();
    hudTarget = { x: nr.left - r.left + nr.width / 2, y: nr.top - r.top + nr.height / 2 };
    sky?.resize(W, H, dpr); sky?.setPlanet(planet);
    if (!sky) cssPlanet();
    resetDust();
    kick();
  }

  /* ---------- sky: WebGL2 planet + stars (CSS fallback) ---------- */
  let sky = null;
  function cssPlanet() {
    const el = $('.field__planet', field); if (!el) return;
    const pa = A.planets[state.flavor];
    Object.assign(el.style, { width: planet.r * 2 + 'px', height: planet.r * 2 + 'px', left: planet.cx - planet.r + 'px', top: planet.cy - planet.r + 'px',
      backgroundImage: pa ? `url(${pa.srcM})` : '' });
  }

  /* ---------- spawning ---------- */
  function rimPoint(tx, mouthY) {
    const { cx, cy, r } = planet;
    const lim = Math.acos(clamp((8 - cy) / r, -1, 1)) * .96;
    const phi = clamp(Math.atan2(tx - cx, mouthY - cy), -lim, lim);
    return { x: cx + r * Math.sin(phi) * .985, y: cy + r * Math.cos(phi) * .985, phi };
  }
  function pickTarget(p, bias) {
    const m = Math.max(p.pw * .5, 30);
    const avoid = Math.max(W * .18, p.half * 2.8);
    for (let i = 0; i < 6; i++) {
      const tx = rnd(m, W - m);
      if (!bias || Math.abs(tx - pouch.tx) > avoid) return tx;
    }
    return pouch.tx > W / 2 ? rnd(m, Math.max(m + 1, pouch.tx - avoid)) : rnd(Math.min(W - m - 1, pouch.tx + avoid), W - m);
  }
  function spawn(kind = 'chip', demo = false) {
    const p = P(), red = isReduced(), k = Math.pow(clamp(elapsed / ROUND, 0, 1), 1.35), mob = W < 700;   // gentle warm-up, harder towards the end
    const gold = kind === 'gold';
    const list = chipList();
    const im = gold ? img(A.chipst?.[state.flavor]) : list[(Math.random() * list.length) | 0];
    const size = (mob ? 54 : 76) * rnd(.88, 1.12) * (gold ? 1.12 : 1);
    const tx = pickTarget(p, !demo && (gold || Math.random() < (red ? .34 : .64)));
    let x0, y0, vx, vy, g;
    if (red) {                                        // reduced motion: straight down from the planet (or the sky), constant speed
      const under = Math.abs(tx - planet.cx) < planet.r * .95;
      x0 = tx; y0 = under ? planet.cy + Math.sqrt(Math.max(0, planet.r * planet.r - (tx - planet.cx) ** 2)) - 4 : -size * .5;
      vx = 0; g = 0;
      vy = Math.max(60, p.mouthY - y0) / (demo ? 2.6 : lerp(1.75, 1.4, k));          // same fall time for every chip: a calm, even rhythm
    } else {
      const rp = rimPoint(tx, p.mouthY);
      x0 = rp.x; y0 = rp.y;
      g = H * (demo ? .45 : lerp(.56, .9, k)) * (gold ? 1.12 : 1);
      vy = H * (demo ? .05 : lerp(.05, .12, k));
      const dy = Math.max(20, p.mouthY - y0);
      const tau = (-vy + Math.sqrt(vy * vy + 2 * g * dy)) / g;
      vx = (tx - x0) / tau;
      puff(x0, y0, rp.phi, gold);
    }
    chips.push({ x: x0, y: y0, px: x0, py: y0, vx, vy, g, size, rot: rnd(0, 6.28), vr: red ? 0 : rnd(-2.6, 2.6), img: im, gold, demo,
      grams: gold ? 5 : 1, st: 'fall', t: 0, k: 0, ph: rnd(0, 6.28) });
  }

  /* ---------- feedback ---------- */
  const PAL = {
    melon: ['#FFB52E', '#F08A12', '#FFE08A', '#FFF1C9'], watermelon: ['#FF4B3E', '#C8141B', '#FFB3A1', '#FFF1E6'],
    apricot: ['#FF9330', '#E2560F', '#FFD39A', '#FFF1DC'], plum: ['#B0458F', '#5B1452', '#FFB869', '#FFE7CF'],
  };
  function puff(x, y, phi, gold) {                    // dust where a chip breaks off the planet
    if (isReduced()) return;
    const pal = PAL[state.flavor], n = gold ? 10 : 5;
    for (let i = 0; i < n; i++) {
      const a = Math.PI / 2 - phi + rnd(-.7, .7), sp = rnd(30, 110);
      parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 60, r: rnd(1.2, 3), life: rnd(.35, .7), max: .7, c: gold ? '#FFD86A' : pal[3], dot: 1 });
    }
  }
  function crumbs(x, y, n, gold) {
    if (isReduced()) return;
    const pal = PAL[state.flavor];
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + rnd(-1.1, 1.1), sp = rnd(120, 330);
      parts.push({ x: x + rnd(-10, 10), y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 900, r: rnd(2, 5.5), life: rnd(.45, .8), max: .8,
        c: gold && i % 2 ? '#FFD86A' : pal[i % 3], rot: rnd(0, 6), vr: rnd(-12, 12), poly: 3 + (i % 3) });
    }
    for (let i = 0; i < 5; i++) parts.push({ x: x + rnd(-14, 14), y: y + rnd(-6, 4), vx: rnd(-40, 40), vy: rnd(-90, -30), g: -10, r: rnd(6, 13), life: .45, max: .45, c: `rgb(${env.glowRGB()})`, dot: 1, soft: 1 });
  }
  function resetDust() {
    dust = [];
    if (isReduced()) return;
    const n = W < 700 ? 10 : 18;
    for (let i = 0; i < n; i++) dust.push(newDust(true, i % 3 === 0));
  }
  // motes and tiny chip debris shed by the planet: depth and a constant meteor shower, never catchable
  function newDust(scatter, chip) {
    const phi = rnd(-1.2, 1.2), { cx, cy, r } = planet;
    const list = chipList();
    const d = { x: cx + Math.sin(phi) * r, y: cy + Math.cos(phi) * r, vx: Math.sin(phi) * rnd(30, 100), vy: Math.cos(phi) * rnd(30, 90) + 20,
      a: rnd(.35, .8), s: rnd(1, 2.4), chip: chip && list.length ? list[(Math.random() * list.length) | 0] : null, size: rnd(14, 26) * (W < 700 ? .8 : 1),
      rot: rnd(0, 6.3), vr: rnd(-1.5, 1.5), life: 0 };
    if (scatter) { const t = rnd(0, 3.5); d.x += d.vx * t; d.y += d.vy * t + 25 * t * t; d.vy += 50 * t; d.life = t; }
    return d;
  }

  function setGramsShown(v) {
    shown = Math.min(v, GOAL);
    gramsEl.textContent = shown;
    barEl.style.transform = `scaleX(${shown / GOAL})`;
    gramsEl.classList.remove('bump'); void gramsEl.offsetWidth; gramsEl.classList.add('bump');
  }
  function setCombo(n) {
    const on = n >= 3;
    if (on && comboEl.hidden) { comboEl.hidden = false; comboEl.classList.remove('pop'); void comboEl.offsetWidth; comboEl.classList.add('pop'); if (!isReduced()) live.textContent = 'Комбо: граммы вдвое'; }
    if (!on && !comboEl.hidden) comboEl.hidden = true;
  }
  function setTimer(s) { timerEl.textContent = `0:${String(s).padStart(2, '0')}`; timerEl.classList.toggle('hurry', mode === 'play' && s <= 5); }

  function catchChip(c, p) {
    c.st = 'in'; c.k = 0; c.cx = c.x - pouch.x; c.cy = c.y;
    if (c.demo) { pouch.sv -= isReduced() ? 0 : 4; crumbs(pouch.x, p.mouthY, 5, false); return; }
    combo++; setCombo(combo);
    const mult = combo >= 3 ? 2 : 1, add = c.grams * mult;
    grams += add;
    flies.push({ x0: pouch.x, y0: p.mouthY - 18, t: 0, text: `+${add}`, gold: c.gold, add });
    pouch.sv -= isReduced() ? 0 : (c.gold ? 9 : 5.5);
    crumbs(pouch.x, p.mouthY, c.gold ? 16 : 9, c.gold);
    c.gold ? ding() : crunch();
    if (c.gold) live.textContent = `Золотой чипс: плюс ${add} граммов`;
    const m = Math.floor(Math.min(grams, GOAL) / 10);
    if (m > milestone && grams < GOAL) { milestone = m; live.textContent = `${grams} граммов`; }
    if (grams >= GOAL) win();
  }
  function miss(c) {
    c.missed = true;
    if (c.demo || mode !== 'play') return;
    if (combo >= 3) { comboEl.classList.remove('pop'); }
    combo = 0; setCombo(0);
  }

  /* ---------- round flow ---------- */
  function start() {
    ovStart.hidden = true; ovWin.hidden = true; ovLose.hidden = true;
    grams = 0; combo = 0; setCombo(0); milestone = 0; elapsed = 0; spawnT = .35; lastSec = -1; zipT = -1; pouch.closed = 0;
    shown = 0; gramsEl.textContent = '0'; barEl.style.transform = 'scaleX(0)';
    chips = []; parts = []; pops = []; flies = [];
    const red = isReduced();
    goldPlan = red ? [8, 17] : [rnd(5.5, 7.5), rnd(13, 15), rnd(20, 22.5)];
    setTimer(ROUND);
    mode = 'count'; countT = red ? 1 : 2.1;
    field.classList.add('is-playing'); field.classList.remove('is-won');
    if (sim) return;
    field.focus({ preventScroll: true });
    const r = field.getBoundingClientRect();
    if (r.top < 0 || r.bottom > innerHeight) field.scrollIntoView({ block: 'center', behavior: red ? 'auto' : 'smooth' });
    live.textContent = 'Игра началась. Лови чипсы.';
    kick();
  }
  function stopRound() {
    field.classList.remove('is-playing');
    timerEl.classList.remove('hurry');
    keys.l = keys.r = 0;
    chips.forEach(c => { if (c.st === 'fall') c.st = 'gone'; });
    setCombo(0);
  }
  function win() {
    mode = 'win'; winT = 0; stopRound();
    if (sim) return;
    const hadFocus = field.contains(document.activeElement);
    const red = isReduced();
    live.textContent = '50 граммов! Пакет полный.';
    if (!red) {
      flashEl.animate([{ opacity: 0 }, { opacity: .55, offset: .25 }, { opacity: 0 }], { duration: 300, easing: 'ease-out' });
      shake(9, 420);
    }
    zipT = 0;                                           // the pouch zips shut, then the burst
    setTimeout(() => {
      if (shown < GOAL) { flies = []; setGramsShown(grams); }      // the counter lands on 50 together with the stamp
      ovWin.hidden = false; field.classList.add('is-won');
      if (!red) setTimeout(() => shake(5, 260), 330);
      if (hadFocus) $('.btn', ovWin)?.focus({ preventScroll: true });
    }, red ? 350 : 620);
    kick();
  }
  function lose() {
    mode = 'lose'; stopRound();
    if (sim) return;
    const hadFocus = field.contains(document.activeElement);
    $('#loseGrams').textContent = Math.min(grams, GOAL);
    live.textContent = `Время вышло: ${grams} граммов.`;
    ovLose.hidden = false; if (hadFocus) $('.btn', ovLose)?.focus({ preventScroll: true });
    kick();
  }
  function shake(px, ms) {
    if (isReduced()) return;
    const k = [];
    for (let i = 0; i <= 8; i++) { const d = px * (1 - i / 8); k.push({ transform: `translate(${(Math.random() - .5) * 2 * d}px, ${(Math.random() - .5) * 2 * d}px)` }); }
    k[k.length - 1] = { transform: 'translate(0,0)' };
    stageEl.animate(k, { duration: ms, easing: 'linear' });
  }
  function burst() {
    const p = P(), list = chipList(), n = W < 700 ? 18 : 30;
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + rnd(-1.05, 1.05), sp = (W < 700 ? 520 : 760) * rnd(.55, 1.1);
      parts.push({ x: pouch.x + rnd(-10, 10), y: p.top + p.ph * .08, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 1250, chip: list[i % Math.max(1, list.length)],
        size: (W < 700 ? 38 : 54) * rnd(.75, 1.2), rot: rnd(0, 6.3), vr: rnd(-9, 9), life: rnd(1.6, 2.3), max: 2.3 });
    }
    for (let i = 0; i < 14; i++) {
      const a = rnd(0, 6.28), sp = rnd(140, 320);
      parts.push({ x: pouch.x, y: p.top + p.ph * .05, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 120, g: 260, r: rnd(2, 4), life: rnd(.6, 1), max: 1, c: '#FFF6E0', star: 1, rot: rnd(0, 3) });
    }
  }

  /* ---------- update ---------- */
  function update(dt) {
    const p = P(), red = isReduced();
    if (mode === 'count') { countT -= dt; if (countT <= 0) mode = 'play'; }
    if (mode === 'play') {
      elapsed += dt;
      const left = Math.max(0, ROUND - elapsed), sec = Math.ceil(left);
      if (sec !== lastSec) { lastSec = sec; setTimer(sec); }
      spawnT -= dt;
      if (spawnT <= 0) {
        spawn('chip');
        const k = elapsed / ROUND;
        spawnT = (red ? lerp(.72, .56, k) : lerp(.84, .56, Math.pow(k, 1.2))) * rnd(.85, 1.15);
      }
      if (goldPlan.length && elapsed >= goldPlan[0]) { goldPlan.shift(); spawn('gold'); }
      if (keys.l || keys.r) pouch.tx = clamp(pouch.tx + (keys.r - keys.l) * W * (red ? .62 : 1.0) * dt, p.pw / 2, W - p.pw / 2);
      if (left <= 0) lose();
    }
    if (mode === 'idle' && !red) {                       // attract mode: the pouch catches a few demo chips by itself
      demoT -= dt;
      if (demoT <= 0) { spawn('chip', true); demoT = rnd(1.3, 1.9); }
      const next = chips.filter(c => c.demo && c.st === 'fall' && c.vy > 0).sort((a, b) => b.y - a.y)[0];
      if (next) { const tl = (p.mouthY - next.y) / Math.max(60, next.vy), lx = next.x + next.vx * Math.max(0, tl); pouch.tx += (clamp(lx, p.pw / 2, W - p.pw / 2) - pouch.tx) * Math.min(1, dt * 2.2); }
    }
    if (mode === 'win') {
      winT += dt;
      if (zipT >= 0) { zipT += dt; if (zipT >= .12 && !pouch.closed) { pouch.closed = 1; pouch.sv += red ? 0 : 7; zip(); if (!red) burst(); } }
    }
    pouch.tx = clamp(pouch.tx, p.pw / 2 + 6, W - p.pw / 2 - 6);
    if (red) pouch.x += (pouch.tx - pouch.x) * Math.min(1, dt * 16);
    else { const f = (pouch.tx - pouch.x) * 260 - pouch.v * 24; pouch.v += f * dt; pouch.x += pouch.v * dt; }
    { const f = -pouch.sq * 320 - pouch.sv * 16; pouch.sv += f * dt; pouch.sq += pouch.sv * dt; }

    for (const c of chips) {
      c.t += dt;
      if (c.st === 'fall' || c.st === 'gone') {
        c.px = c.x; c.py = c.y;
        c.vy += c.g * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.rot += c.vr * dt;
        if (c.st === 'gone') { c.fade = (c.fade || 1) - dt * 3; if (c.fade <= 0) c.dead = true; continue; }
        const live_ = (mode === 'play' || (mode === 'idle' && c.demo));
        if (live_ && c.py < p.mouthY && c.y >= p.mouthY - c.size * .1) {
          const u = (p.mouthY - c.py) / Math.max(1e-3, c.y - c.py), xc = c.px + (c.x - c.px) * u;
          if (Math.abs(xc - pouch.x) <= p.half + c.size * .16) { c.x = xc; c.y = p.mouthY; catchChip(c, p); continue; }
        }
        if (!c.missed && c.y > p.mouthY + p.ph * .14) miss(c);
        if (c.y - c.size > H) c.dead = true;
      } else if (c.st === 'in') {
        c.k += dt / .3;
        c.cx *= Math.max(0, 1 - dt * 16);
        if (c.k >= 1) c.dead = true;
      }
    }
    chips = chips.filter(c => !c.dead);
    for (const q of parts) {
      q.vy += (q.g || 0) * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.life -= dt; if (q.vr) q.rot += q.vr * dt;
      if (q.chip && q.vx) q.vx *= 1 - dt * .4;
    }
    parts = parts.filter(q => q.life > 0 && q.y < H + 80);
    for (const f of flies) f.t += dt / .5;
    const arrived = flies.filter(f => f.t >= 1);
    if (arrived.length) { setGramsShown(shown + arrived.reduce((s, f) => s + f.add, 0)); }
    flies = flies.filter(f => f.t < 1);
    for (const d of dust) { d.vy += 50 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.rot += d.vr * dt; d.life += dt; }
    for (let i = 0; i < dust.length; i++) if (dust[i].y > H + 30 || dust[i].x < -40 || dust[i].x > W + 40) dust[i] = newDust(false, !!dust[i].chip);
  }

  /* ---------- draw ---------- */
  const goldGlow = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,226,120,.95)'); gr.addColorStop(.35, 'rgba(255,190,60,.45)'); gr.addColorStop(1, 'rgba(255,170,40,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return c;
  })();
  function sprite(im, x, y, size, rot, alpha = 1) {
    if (!ready(im)) return false;
    const r = im.naturalWidth / im.naturalHeight, w = r >= 1 ? size : size * r, h = r >= 1 ? size / r : size;
    ctx.save(); ctx.globalAlpha = alpha; ctx.translate(x, y); ctx.rotate(rot); ctx.drawImage(im, -w / 2, -h / 2, w, h); ctx.restore();
    return true;
  }
  function star4(x, y, r, rot) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.beginPath();
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, rr = i % 2 ? r * .28 : r; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    ctx.closePath(); ctx.fill(); ctx.restore();
  }
  // soft comet tail, baked once per colour (no per-frame blur): bright cream head fading into the flavour glow
  const tails = {};
  function tailSprite(gold) {
    const key = gold ? 'gold' : state.flavor;
    if (tails[key]) return tails[key];
    const c = document.createElement('canvas'); c.width = 192; c.height = 48; const g = c.getContext('2d');
    const rgb = gold ? '255,200,80' : env.glowRGB();
    for (const [w, al] of [[22, .35], [14, .55], [7, .9]]) {          // three nested wedges = a soft edge
      g.globalAlpha = al; g.fillStyle = '#fff'; g.beginPath();
      g.moveTo(0, 24 - w); g.quadraticCurveTo(70, 24 - w * .55, 192, 24); g.quadraticCurveTo(70, 24 + w * .55, 0, 24 + w); g.closePath(); g.fill();
    }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-in';
    const lg = g.createLinearGradient(0, 0, 192, 0);
    lg.addColorStop(0, 'rgba(255,248,232,1)'); lg.addColorStop(.22, `rgba(${rgb},.75)`); lg.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = lg; g.fillRect(0, 0, 192, 48);
    return (tails[key] = c);
  }
  function drawTrail(c) {
    const sp = Math.hypot(c.vx, c.vy); if (sp < 40) return;
    const len = clamp(sp * .2, 26, 150) * (c.gold ? 1.25 : 1), h = c.size * (c.gold ? .7 : .52);
    ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(Math.atan2(c.vy, c.vx) + Math.PI);
    ctx.globalAlpha = (c.st === 'gone' ? Math.max(0, c.fade || 0) : 1) * (c.gold ? .95 : .6);
    ctx.drawImage(tailSprite(c.gold), -c.size * .12, -h / 2, len, h); ctx.restore();
  }
  function text(str, x, y, size, fill, alpha = 1, scale = 1) {
    ctx.save(); ctx.globalAlpha = alpha; ctx.translate(x, y); ctx.scale(scale, scale);
    ctx.font = `900 ${size}px Nunito, ui-rounded, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(4, size * .16); ctx.strokeStyle = 'rgba(24,6,4,.88)';
    ctx.strokeText(str, 0, 0); ctx.fillStyle = fill; ctx.fillText(str, 0, 0); ctx.restore();
  }

  function drawPouch(p) {
    const g = gp(), red = isReduced();
    const sx = 1 - pouch.sq * .5, sy = 1 + pouch.sq;
    const tilt = red ? 0 : clamp(pouch.v / 2600, -.12, .12);
    // light pool under the pouch
    const lg = ctx.createRadialGradient(pouch.x, p.base, 2, pouch.x, p.base, p.pw * .9);
    lg.addColorStop(0, `rgba(${env.glowRGB()},.32)`); lg.addColorStop(1, `rgba(${env.glowRGB()},0)`);
    ctx.save(); ctx.fillStyle = lg; ctx.scale(1, .22); ctx.beginPath(); ctx.arc(pouch.x, p.base / .22, p.pw * .9, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    ctx.save(); ctx.globalAlpha = .45; ctx.fillStyle = '#0b0203';
    ctx.beginPath(); ctx.ellipse(pouch.x, p.base - 1, p.pw * .46 * (1 - pouch.sq * .4), Math.max(3, p.ph * .022), 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();

    ctx.save(); ctx.translate(pouch.x, p.base); ctx.scale(sx, sy); ctx.rotate(tilt);
    const closedA = red ? clamp(zipT / .35, 0, 1) * (pouch.closed || zipT >= 0 ? 1 : 0) : (pouch.closed ? 1 : 0);
    const openIm = g ? img(g.open) : img(A.pouch[state.flavor]?.srcM);
    const closedIm = g ? img(g.closed) : img(A.pouch[state.flavor]?.srcM);
    if (closedA < 1) {
      ctx.globalAlpha = 1 - (red ? closedA : 0);
      if (g && ready(openIm)) ctx.drawImage(openIm, -p.pw / 2, -p.ph, p.pw, p.ph);
      else if (ready(openIm)) fallbackOpen(openIm, p);
      // the pile inside + chips sinking in, clipped above the front lip
      ctx.save(); ctx.clip(lip(p));
      drawPile(p);
      for (const c of chips) if (c.st === 'in') {
        const k = c.k, yy = (lerp(c.cy, p.mouthY + p.ph * .2, k * k) - p.base) / sy;
        sprite(c.img, c.cx / sx, yy, c.size * (1 - k * .35) * Math.min(1, (p.half * 2.1) / c.size), c.rot + k, 1);
      }
      ctx.restore();
      ctx.globalAlpha = 1;
    }
    if (closedA > 0 && ready(closedIm)) {
      ctx.globalAlpha = closedA;
      if (g) ctx.drawImage(closedIm, -p.pw / 2, -p.ph, p.pw, p.ph);
      else { const r = closedIm.naturalWidth / closedIm.naturalHeight, ph2 = p.ph * 1.06; ctx.drawImage(closedIm, -ph2 * r / 2, -ph2, ph2 * r, ph2); }
      ctx.globalAlpha = 1;
      if (zipT >= 0 && zipT < .55 && !red) {           // the zip seals: a bright line runs across the top seal
        const u = clamp((zipT - .12) / .3, 0, 1), y = -p.ph * (g ? (1 - g.mouth.top) + .015 : .9);
        const x0 = -p.pw * .42, x1 = lerp(x0, p.pw * .42, u);
        ctx.strokeStyle = 'rgba(255,250,235,.95)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
        ctx.fillStyle = '#fff'; star4(x1, y, 9, zipT * 8);
      }
    }
    ctx.restore();
  }
  // fallback when the open-pouch renders are not built: the closed pack cut at the zip + a lens-shaped mouth
  function fallbackOpen(im, p) {
    const cut = .09, sh = im.naturalHeight * cut;
    ctx.drawImage(im, 0, sh, im.naturalWidth, im.naturalHeight - sh, -p.pw / 2, -p.ph * (1 - cut), p.pw, p.ph * (1 - cut));
    const y0 = -p.ph * (1 - cut) + 2, x0 = p.mx0, x1 = p.mx1, up = (p.mBot - p.mTop) * .9;
    const gr = ctx.createLinearGradient(0, y0 - up, 0, y0 + up * .4);
    gr.addColorStop(0, 'rgba(150,150,150,.95)'); gr.addColorStop(.45, 'rgba(40,30,28,1)'); gr.addColorStop(1, 'rgba(12,6,4,1)');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(x0, y0);
    ctx.bezierCurveTo(x0 * .55, y0 - up, x1 * .55, y0 - up, x1, y0);
    ctx.bezierCurveTo(x1 * .5, y0 + up * .35, x0 * .5, y0 + up * .35, x0, y0); ctx.fill();
  }
  // the pile of chips that rises inside the open mouth as the grams grow
  const PILE = [[-.22, .1, .3], [.2, .08, -.5], [0, 0, 1.2], [-.08, .16, 2.4], [.12, .19, .7], [-.28, .24, -1.1], [.27, .22, 2.0], [0, .3, -.3]];
  function drawPile(p) {
    const fill = mode === 'idle' ? 0 : clamp(shown / GOAL, 0, 1);
    if (fill <= 0) return;
    const list = chipList(); if (!list.length) return;
    const lipY = p.mBot - p.base, backY = p.mTop - p.base;
    const level = lerp(lipY + p.ph * .14, backY + p.ph * .045, fill);
    const w = (p.mx1 - p.mx0);
    PILE.forEach(([u, v, r], i) => sprite(list[i % list.length], u * w, level + v * p.ph * .5, Math.min(p.half * 1.25, W < 700 ? 40 : 54), r, 1));
  }

  function draw() {
    const p = P(), red = isReduced();
    ctx.clearRect(0, 0, W, H);
    // ambient meteor dust
    if (dust.length) {
      for (const d of dust) if (d.chip) sprite(d.chip, d.x, d.y, d.size, d.rot, .55 * clamp(d.life * 2, 0, 1));
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const glow = env.glowRGB();
      ctx.lineCap = 'round';
      for (const d of dust) {                          // no per-frame gradients: a faint streak + a bright head
        if (d.chip) continue;
        const sp = Math.hypot(d.vx, d.vy), ux = d.vx / sp, uy = d.vy / sp, al = d.a * clamp(d.life * 2, 0, 1);
        ctx.strokeStyle = `rgba(${glow},${(al * .45).toFixed(3)})`; ctx.lineWidth = d.s;
        ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x - ux * 14, d.y - uy * 14); ctx.stroke();
        ctx.fillStyle = `rgba(255,246,224,${al.toFixed(3)})`; ctx.beginPath(); ctx.arc(d.x, d.y, d.s * .7, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
    // falling chips: trail (additive) then sprite
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const c of chips) if ((c.st === 'fall' || c.st === 'gone') && !red) drawTrail(c);
    for (const c of chips) if (c.gold && c.st === 'fall') { const s = c.size * 2.3 * (1 + .08 * Math.sin(c.t * 9)); ctx.drawImage(goldGlow, c.x - s / 2, c.y - s / 2, s, s); }
    ctx.restore();
    for (const c of chips) if (c.st === 'fall' || c.st === 'gone') {
      sprite(c.img, c.x, c.y, c.size, c.rot, c.st === 'gone' ? Math.max(0, c.fade || 0) : 1);
      if (c.gold && c.st === 'fall') { ctx.fillStyle = '#FFF3C4'; for (let i = 0; i < 3; i++) { const a = c.t * 2.4 + i * 2.09; star4(c.x + Math.cos(a) * c.size * .62, c.y + Math.sin(a) * c.size * .62, 5 + 2 * Math.sin(c.t * 7 + i), c.t * 3); } }
    }
    drawPouch(p);
    // particles
    for (const q of parts) {
      const a = clamp(q.life / (q.max * .5), 0, 1);
      if (q.chip) { sprite(q.chip, q.x, q.y, q.size, q.rot, a); continue; }
      ctx.globalAlpha = a; ctx.fillStyle = q.c;
      if (q.star) star4(q.x, q.y, q.r * 2.2, q.rot);
      else if (q.poly) { ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.rot); ctx.beginPath(); for (let i = 0; i < q.poly; i++) { const an = i / q.poly * 6.283; ctx.lineTo(Math.cos(an) * q.r, Math.sin(an) * q.r * .75); } ctx.fill(); ctx.restore(); }
      else if (q.soft) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a * .28; ctx.beginPath(); ctx.arc(q.x, q.y, q.r * (1.6 - a * .6), 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
      else { ctx.beginPath(); ctx.arc(q.x, q.y, q.r, 0, Math.PI * 2); ctx.fill(); }
    }
    ctx.globalAlpha = 1;
    // fly-ins: +N travels from the mouth to the counter
    for (const f of flies) {
      const t = red ? 0 : f.t, e = 1 - Math.pow(1 - t, 3);
      const cx = lerp(f.x0, hudTarget.x, e), cy = lerp(f.y0, hudTarget.y, e) - Math.sin(e * Math.PI) * 90;
      const s = red ? 1 : (t < .15 ? .6 + t / .15 * .6 : 1.2 - (t - .15) * .5);
      text(f.text + (t < .5 ? ' г' : ''), red ? f.x0 : cx, red ? f.y0 - 20 * f.t : cy, W < 700 ? 22 : 28, f.gold ? '#FFD86A' : '#FFF6E0', red ? 1 - f.t : 1, s);
    }
    // countdown
    if (mode === 'count') {
      const n = Math.ceil(countT / (red ? 1 : .7)), k = red ? 1 : (countT % .7) / .7;
      text(red ? 'Старт' : String(Math.max(1, n)), W / 2, H * .5, W < 700 ? (red ? 64 : 110) : (red ? 90 : 160), '#FFF6E0', 1, red ? 1 : .85 + .45 * k * k);
    }
  }

  /* ---------- loop ---------- */
  function frame(now) {
    raf = 0;
    const dt = Math.min(.04, (now - last) / 1000 || .016); last = now;
    update(dt); draw();
    sky?.render(now / 1000, isReduced());
    const busy = mode === 'play' || mode === 'count' || parts.length || flies.length || chips.length || Math.abs(pouch.x - pouch.tx) > .5 || Math.abs(pouch.sq) > .002;
    if (visible && !document.hidden && (busy || !isReduced())) raf = requestAnimationFrame(frame);
  }
  function kick() { if (!raf && visible && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } else if (!raf) { draw(); } }

  /* ---------- input ---------- */
  const toLocal = e => e.clientX - field.getBoundingClientRect().left;
  const playing = () => mode === 'play' || mode === 'count';
  field.addEventListener('pointerdown', e => {
    if (!playing() || e.target.closest('button, a')) return;
    pouch.tx = toLocal(e); field.setPointerCapture?.(e.pointerId); kick();
  });
  field.addEventListener('pointermove', e => { if (playing() && (e.pointerType === 'mouse' || e.buttons)) { pouch.tx = toLocal(e); kick(); } });
  const L = ['ArrowLeft', 'a', 'A', 'ф', 'Ф'], R = ['ArrowRight', 'd', 'D', 'в', 'В'];
  field.addEventListener('keydown', e => {
    if (playing() && L.includes(e.key)) { keys.l = 1; e.preventDefault(); kick(); }
    else if (playing() && R.includes(e.key)) { keys.r = 1; e.preventDefault(); kick(); }
    else if (e.key === 'Escape' && playing()) { e.preventDefault(); lose(); }
  });
  field.addEventListener('keyup', e => { if (L.includes(e.key)) keys.l = 0; if (R.includes(e.key)) keys.r = 0; });
  field.addEventListener('blur', () => { keys.l = keys.r = 0; });
  playBtn.addEventListener('click', start);
  $$('[data-restart]', field).forEach(b => b.addEventListener('click', start));

  /* ---------- sound: off by default, only after a click on the toggle ---------- */
  let actx = null, soundOn = false;
  soundBtn.addEventListener('click', () => {
    soundOn = !soundOn; soundBtn.setAttribute('aria-pressed', String(soundOn));
    if (soundOn) { try { actx ||= new (window.AudioContext || window.webkitAudioContext)(); actx.resume?.(); crunch(); } catch { soundOn = false; } }
  });
  function noise(len, f0, f1, q, gain) {
    const b = actx.createBuffer(1, Math.floor(actx.sampleRate * len), actx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) { const t = i / d.length; d[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, 2.2) * (Math.random() < .35 ? 1 : .3); }
    const s = actx.createBufferSource(); s.buffer = b;
    const bp = actx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = q;
    bp.frequency.setValueAtTime(f0, actx.currentTime); bp.frequency.exponentialRampToValueAtTime(f1, actx.currentTime + len);
    const g = actx.createGain(); g.gain.value = gain; s.connect(bp).connect(g).connect(actx.destination); s.start();
  }
  function crunch() { if (soundOn && actx) { const f = 1700 + Math.random() * 1800; noise(.11, f, f * .9, .8, .55); } }
  function zip() { if (soundOn && actx) noise(.26, 700, 3600, 2.5, .5); }
  function ding() {
    if (!soundOn || !actx) return;
    [1320, 1980].forEach((fr, i) => { const o = actx.createOscillator(), g = actx.createGain(); o.frequency.value = fr; g.gain.setValueAtTime(.16 / (i + 1), actx.currentTime);
      g.gain.exponentialRampToValueAtTime(.001, actx.currentTime + .45); o.connect(g).connect(actx.destination); o.start(); o.stop(actx.currentTime + .5); });
  }

  /* ---------- lifecycle ---------- */
  onFlavor.add(id => { warm(id); lipCache.key = ''; sky?.setFlavor(id).then(kick); if (!sky) cssPlanet(); resetDust(); kick(); });
  new IntersectionObserver(es => {
    visible = es[es.length - 1].isIntersecting;
    if (visible) { ensureSky(); kick(); }
  }, { rootMargin: '120px' }).observe(field);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });
  new ResizeObserver(() => layout()).observe(field);
  env.onReducedChange(() => { resetDust(); kick(); });
  warm(state.flavor);
  layout();
  if (new URLSearchParams(location.search).has('qa')) {
    // QA only: fixed-step simulation of whole rounds with a bot (no rendering), to measure difficulty independent of frame rate
    const BOTS = { perfect: { speed: 1e9, react: 0 }, human: { speed: .9, react: .3 }, casual: { speed: .55, react: .45 }, idle: null };
    const simulate = (kind, n = 10) => {
      const cfg = BOTS[kind], res = [];
      for (let r = 0; r < n; r++) {
        sim = true; start(); mode = 'play'; flies = [];
        const dt = 1 / 60;
        while (mode === 'play' && elapsed < ROUND + 1) {
          if (cfg) {
            const p = P(); let best = null, bt = 1e9;
            for (const c of chips) {
              if (c.st !== 'fall' || c.y > p.mouthY || c.t < cfg.react || c.vy < 0 && c.g === 0) continue;
              const a = c.g / 2, b = c.vy, cc = c.y - p.mouthY;
              const tr = a > 1e-6 ? (-b + Math.sqrt(Math.max(0, b * b - 4 * a * cc))) / (2 * a) : (p.mouthY - c.y) / Math.max(1, c.vy);
              const lx = c.x + c.vx * tr, need = Math.abs(lx - pouch.x) / (cfg.speed * W), w = c.gold ? .5 : 1;
              if (need <= tr && tr * w < bt) { bt = tr * w; best = lx; }
            }
            if (best !== null) { if (cfg.speed > 1e6) pouch.tx = best; else { const d = best - pouch.tx, st = cfg.speed * W * dt; pouch.tx += Math.sign(d) * Math.min(Math.abs(d), st); } }
          }
          update(dt);
          flies.forEach(f => { f.t = 1; }); setGramsShown(grams);
        }
        res.push({ mode, grams, t: Math.round(elapsed * 10) / 10 });
      }
      sim = false; mode = 'idle'; chips = []; parts = []; flies = []; grams = 0; shown = 0; setGramsShown(0); setCombo(0);
      ovStart.hidden = false; field.classList.remove('is-playing'); setTimer(ROUND); kick();
      const wins = res.filter(x => x.mode === 'win');
      return { kind, runs: n, winRate: wins.length / n, meanWinT: wins.length ? Math.round(wins.reduce((s, x) => s + x.t, 0) / wins.length * 10) / 10 : null,
        meanGrams: Math.round(res.reduce((s, x) => s + Math.min(x.grams, 99), 0) / n * 10) / 10, minG: Math.min(...res.map(x => x.grams)), maxG: Math.max(...res.map(x => x.grams)) };
    };
    window.__fdGame = { chips: () => chips, pouch, mode: () => mode, grams: () => grams, P, simulate };
  }

  let skyLoading = false;
  async function ensureSky() {
    if (sky || skyLoading) return; skyLoading = true;
    sky = makeSky(skyCv, env);
    if (!sky) { field.classList.add('no-gl'); cssPlanet(); return; }
    sky.resize(W, H, dpr); sky.setPlanet(planet); sky.setFlavor(state.flavor).then(kick);
    field.classList.add('gl-sky');
    kick();
  }
}

/* ================= WebGL2 sky: planet + atmosphere + stars ================= */
function makeSky(canvas, env) {
  let gl = null;
  try { gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' }); } catch { gl = null; }
  if (!gl) return null;
  const VS = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;
  const FS = `#version 300 es
precision highp float;
out vec4 o;
uniform vec2 uRes; uniform float uDpr; uniform float uTime; uniform float uMotion;
uniform vec3 uPlanet; uniform sampler2D uTex; uniform float uMode; uniform float uRepeat; uniform float uSpin; uniform float uTilt; uniform float uGloss;
uniform vec3 uGlow; uniform vec3 uDeep; uniform vec3 uDeeper; uniform vec3 uMain; uniform float uHasTex;
float h12(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 h22(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
vec3 stars(vec2 px){
  vec3 acc = vec3(0.);
  for (int l = 0; l < 2; l++){
    float cell = l == 0 ? 30. : 64.;
    vec2 q = px / cell + float(l) * 17.31;
    q.y -= uTime * uMotion * (l == 0 ? .05 : .022);
    vec2 id = floor(q), f = fract(q);
    float h = h12(id);
    if (h > (l == 0 ? .58 : .45)){
      vec2 sp = h22(id + 3.1) * .8 + .1;
      float d = length((f - sp) * cell);
      float size = mix(.5, l == 0 ? 1.15 : 1.9, h12(id + 7.7));
      float tw = .62 + .38 * sin(uTime * uMotion * (1.2 + 2.4 * h12(id + 1.3)) + h * 40.);
      acc += smoothstep(size + .9, 0., d) * tw * mix(.3, 1., h12(id + 9.1)) * mix(vec3(1., .95, .86), uGlow, .3);
    }
  }
  return acc;
}
vec3 skin(vec3 m){
  if (uHasTex < .5) return uMain;
  if (uMode > .5){
    float lon = atan(m.x, m.z) / 6.2831853, lat = asin(clamp(m.y, -1., 1.)) / 3.14159265;
    float u1 = fract(lon), u2 = fract(lon + .5) - .5;
    float u = fwidth(u1) <= fwidth(u2) + 1e-4 ? u1 : u2;
    return texture(uTex, vec2(u * uRepeat, lat * 1.0 + .5)).rgb;
  }
  vec3 w = pow(abs(m), vec3(5.)); w /= dot(w, vec3(1.));
  float k = uRepeat * .5;
  return texture(uTex, m.zy * k + .31).rgb * w.x + texture(uTex, m.xz * k + .57).rgb * w.y + texture(uTex, m.xy * k).rgb * w.z;
}
void main(){
  vec2 px = vec2(gl_FragCoord.x, uRes.y * uDpr - gl_FragCoord.y) / uDpr;
  vec2 uv = px / uRes;
  vec3 col = mix(uDeeper * 1.05, uDeeper * .22, smoothstep(0., 1., uv.y));
  vec2 d = (px - uPlanet.xy) / uPlanet.z;
  float rr = length(d);
  col += uDeep * .55 * exp(-max(rr - 1., 0.) * 1.6);
  col += uGlow * .5 * exp(-max(rr - 1., 0.) * 9.) ;
  col += stars(px) * smoothstep(1.02, 1.25, rr);
  if (rr < 1.003){
    vec3 n = vec3(d.x, -d.y, sqrt(max(1. - rr * rr, 0.)));
    float ct = cos(uTilt), st = sin(uTilt);
    vec3 m = vec3(n.x, ct * n.y - st * n.z, st * n.y + ct * n.z);
    float cs = cos(uSpin), ss = sin(uSpin);
    m = vec3(cs * m.x + ss * m.z, m.y, -ss * m.x + cs * m.z);
    vec3 c = skin(m);
    vec3 L = normalize(vec3(-.42, .12, .9));
    float ndl = dot(n, L);
    float diff = clamp((ndl + .22) / 1.22, 0., 1.);
    vec3 pc = c * (.2 + 1.02 * diff);
    pc = mix(pc, pc * uMain * 1.3, .22 * (1. - diff));
    vec3 Hh = normalize(L + vec3(0., 0., 1.));
    pc += uGloss * pow(max(dot(n, Hh), 0.), 42.) * vec3(1., .96, .88);
    float fr = pow(1. - n.z, 2.6);
    pc += uGlow * fr * (.5 + .7 * clamp(dot(normalize(n.xy + 1e-4), vec2(.45, -.89)), 0., 1.));
    float aa = clamp((1. - rr) * uPlanet.z * uDpr * .7, 0., 1.);
    col = mix(col, pc, aa);
  }
  o = vec4(col, 1.);
}`;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(s)); return null; } return s; };
  const vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, FS);
  if (!vs || !fs) return null;
  const prog = gl.createProgram(); gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.warn(gl.getProgramInfoLog(prog)); return null; }
  gl.useProgram(prog);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = {}; ['uRes', 'uDpr', 'uTime', 'uMotion', 'uPlanet', 'uTex', 'uMode', 'uRepeat', 'uSpin', 'uTilt', 'uGloss', 'uGlow', 'uDeep', 'uDeeper', 'uMain', 'uHasTex']
    .forEach(n => { U[n] = gl.getUniformLocation(prog, n); });
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([200, 120, 60, 255]));
  gl.uniform1i(U.uTex, 0);
  let cur = null, spin = 0, lastT = 0, W = 1, H = 1, D = 1, hasTex = 0, colors = null, props = null;
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  const cache = {};
  function load(url) {
    if (cache[url]) return cache[url];
    return (cache[url] = new Promise(res => { const im = new Image(); im.decoding = 'async'; im.onload = () => res(im); im.onerror = () => res(null); im.src = url; }));
  }
  const api = {
    resize(w, h, dpr) { W = w; H = h; D = dpr; canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); gl.viewport(0, 0, canvas.width, canvas.height); },
    setPlanet(p) { api.p = { ...p }; },
    async setFlavor(id) {
      cur = id; const f = env.FLAVORS[id]; colors = f.c; props = f.sky;
      const pa = env.A.planets[id]; hasTex = 0;
      if (!pa) return;
      const im = await load(W < 700 ? pa.srcM : pa.src);
      if (!im || cur !== id) return;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
      const ext = gl.getExtension('EXT_texture_filter_anisotropic'); if (ext) gl.texParameterf(gl.TEXTURE_2D, ext.TEXTURE_MAX_ANISOTROPY_EXT, 4);
      hasTex = 1;
    },
    render(t, reduced) {
      if (!colors || !api.p) return;
      const dt = Math.min(.05, Math.max(0, t - lastT)); lastT = t;
      if (!reduced) spin += dt * props.spin;
      gl.useProgram(prog);
      gl.uniform2f(U.uRes, W, H); gl.uniform1f(U.uDpr, D); gl.uniform1f(U.uTime, t); gl.uniform1f(U.uMotion, reduced ? 0 : 1);
      gl.uniform3f(U.uPlanet, api.p.cx, api.p.cy, api.p.r);
      gl.uniform1f(U.uMode, props.mode); gl.uniform1f(U.uRepeat, props.repeat); gl.uniform1f(U.uSpin, spin + props.spin0); gl.uniform1f(U.uTilt, props.tilt);
      gl.uniform1f(U.uGloss, props.gloss); gl.uniform1f(U.uHasTex, hasTex);
      gl.uniform3fv(U.uGlow, hex(colors.glow)); gl.uniform3fv(U.uDeep, hex(colors.deep)); gl.uniform3fv(U.uDeeper, hex(colors.deeper)); gl.uniform3fv(U.uMain, hex(colors.main));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
  return api;
}
