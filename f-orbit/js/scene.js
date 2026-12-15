// Zero-gravity collage: 4 pouches, Meshy fruits, instanced chips. Scroll flies the camera cluster to cluster.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const FLAVORS = ['melon', 'watermelon', 'apricot', 'plum'];
const GAP = 10;                       // distance between flavour clusters along -z
const SIDE = [1, -1, 1, -1];          // which side of the frame the pouch sits on at its station
const CHIPS_PER_FLAVOR = 46;
const HERO_Z = 8.3;                  // hero camera distance
const FRUIT_SIZE = { melon: [1.3, 1.05], watermelon: [1.45, 1.05], apricot: [.82, .74], plum: [.82, .74] }; // [whole, cut] world units
const HERO = [ // pouch poses on the first screen: x, y, z, yaw, roll
  [1.0, -0.1, 2.3, 0.36, -0.14], [2.7, 0.62, 0.2, -0.34, 0.2], [-0.35, 1.22, -2.0, 0.5, -0.3], [3.45, -0.98, -0.9, -0.5, 0.3],
];
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, f) => a + (b - a) * f;
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

export async function start({ canvas, state, go, assets }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  let dpr = Math.min(devicePixelRatio || 1, 2);
  renderer.setPixelRatio(dpr);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xffeacc, 7.5, 25);
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.62;
  pm.dispose();

  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 60);
  scene.add(camera);
  const key = new THREE.DirectionalLight(0xfff4e2, 1.25); key.position.set(-2.5, 3.5, 2.5);
  const keyT = new THREE.Object3D(); keyT.position.set(0, 0, -6); camera.add(key, keyT); key.target = keyT;
  scene.add(new THREE.HemisphereLight(0xffffff, 0xffd9b8, 0.7));

  let k = 1, W = 1, H = 1;           // k: horizontal squeeze for narrow frames
  const C = FLAVORS.map((_, i) => new THREE.Vector3(SIDE[i] * 1.25, 0, -i * GAP));
  const tl = new THREE.TextureLoader();
  const tex = async (url, flipY = true) => { const t = await tl.loadAsync('a/' + url); t.colorSpace = THREE.SRGBColorSpace; t.flipY = flipY; t.anisotropy = 8; return t; };

  // ---------- chips (instanced) ----------
  const chipSets = [];
  function chipGeometry(i) {
    const g = new THREE.PlaneGeometry(1, 1, 14, 14), p = g.attributes.position, r = rng(11 + i * 7);
    const a = .07 + r() * .05, f1 = 2.4 + r() * 2, f2 = 2 + r() * 2.5, ph = r() * 6, curl = (i === 0 ? .34 : .16) * (r() > .5 ? 1 : -1);
    for (let v = 0; v < p.count; v++) {
      const x = p.getX(v), y = p.getY(v);
      p.setZ(v, a * Math.sin(x * f1 * 2 + ph) * Math.cos(y * f2 + ph * .7) + curl * (x * x - y * y * .6) + .05 * Math.sin((x + y) * 7 + ph));
    }
    g.computeVertexNormals(); return g;
  }
  async function chipSource(i) {
    const f = FLAVORS[i];
    if (assets.chips3d?.[f]) { // final Blender chips, when they land
      try {
        const g = await new GLTFLoader().loadAsync('a/' + assets.chips3d[f]); const out = [];
        g.scene.updateMatrixWorld(true);
        g.scene.traverse(m => {
          if (!m.isMesh || out.length >= 4) return;
          const geo = m.geometry.clone(); geo.computeBoundingBox();
          const s = new THREE.Vector3(), c = new THREE.Vector3(); geo.boundingBox.getSize(s); geo.boundingBox.getCenter(c);
          const u = 1 / Math.max(s.x, s.y, s.z); geo.translate(-c.x, -c.y, -c.z); geo.scale(u, u, u);
          out.push({ geo, mat: m.material });
        });
        if (out.length) return out;
      } catch (e) { console.warn('chips glb', f, e); }
    }
    const url = assets.still?.[f]?.chip;
    const mat = new THREE.MeshStandardMaterial({ roughness: .62, metalness: 0, side: THREE.DoubleSide, color: url ? 0xffffff : [0xF2A622, 0xE3342C, 0xF07423, 0x7B3279][i] });
    if (url) { mat.map = await tex(url); mat.alphaTest = .5; mat.alphaToCoverage = true; mat.emissive = new THREE.Color(0xffffff); mat.emissiveMap = mat.map; mat.emissiveIntensity = .22; if (i === 0) mat.color.setRGB(1, .88, .6); }
    return [{ geo: url ? chipGeometry(i) : new THREE.CircleGeometry(.5, 20), mat }];
  }
  const dummy = new THREE.Object3D();
  async function buildChips(i) {
    const vars = await chipSource(i), V = vars.length;   // 1 procedural chip or up to 4 modelled variants
    const n = CHIPS_PER_FLAVOR, r = rng(101 + i * 31), s = SIDE[i];
    const meshes = vars.map((v, vi) => { const m = new THREE.InstancedMesh(v.geo, v.mat, Math.ceil((n - vi) / V)); m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); return m; });
    const d = { meshes, V, n, home: new Float32Array(n * 3), hero: new Float32Array(n * 3), off: new Float32Array(n * 3), vel: new Float32Array(n * 3), par: new Float32Array(n * 6) };
    for (let j = 0; j < n; j++) {
      let x, y, z, guard = 0;
      do { // home: a shell around the cluster, stretched along the flight axis, thinner where the copy sits
        const th = r() * Math.PI * 2, rad = 1.25 + Math.pow(r(), .8) * 3.1;
        x = Math.cos(th) * rad * 1.3 + C[i].x * .25; y = Math.sin(th) * rad * .78; z = C[i].z + lerp(-5.2, 4.4, r());
        const nearPouch = Math.hypot(x - C[i].x, y) < 1.0 && Math.abs(z - C[i].z) < 1.3;
        const dz = 5.5 - (z - C[i].z), sx = x / dz, sy = y / dz;   // as seen from the station camera
        const onCopy = dz > .5 && sx * -s > .04 && sx * -s < .5 && Math.abs(sy) < .15;
        const onPath = Math.hypot(x, y - .05) < .75;
        if (!nearPouch && !onPath && !(onCopy && r() < .94)) break;
      } while (++guard < 30);
      d.home.set([x, y, z], j * 3);
      guard = 0;
      do { // hero: one loose cloud around the four packs, clear of the headline
        x = lerp(-6.5, 6.5, r()); y = lerp(-3.4, 3.4, r()); z = lerp(-9, 3.4, Math.pow(r(), .8));
        const dz = HERO_Z - z, sx = x / dz, sy = y / dz;
        const onHead = (sx < .03 && sy < .05) || (sx < -.3 && sy > .17);   // headline block + logo corner                              // headline block, bottom left
        const onPack = HERO.some(p => Math.abs(x - p[0]) < .75 && Math.abs(y - p[1]) < 1.15 && z > p[2] - .4);
        const lens = Math.hypot(x, y) < 1.3 && z > 2.4;
        if (!lens && !onPack && !(onHead && r() < .95)) break;
      } while (++guard < 30);
      d.hero.set([x, y, z], j * 3);
      d.par.set([.26 + r() * .24, r() * 6.28, r() * 6.28, (.12 + r() * .3) * (r() > .5 ? 1 : -1), (.1 + r() * .28) * (r() > .5 ? 1 : -1), r() * 6.28], j * 6); // scale, rx0, ry0, wx, wy, phase
    }
    scene.add(...meshes); chipSets[i] = d;
  }

  // ---------- pouches ----------
  const pouches = [], proxies = [];
  for (let i = 0; i < 4; i++) {
    const g = new THREE.Group(); g.scale.setScalar(0.0001); scene.add(g);
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.12, 2.06, .5)); box.visible = false; box.userData.i = i; g.add(box); proxies.push(box);
    pouches.push({ g, born: -1, spin: 0, spinT: 0, off: new THREE.Vector3(), vel: new THREE.Vector3() });
  }
  async function loadPouches() {
    if (!assets.pouch) return;
    const gltf = await new GLTFLoader().loadAsync('a/' + assets.pouch);
    const src = gltf.scene.getObjectByName('Pouch') || gltf.scene;
    for (let i = 0; i < 4; i++) {
      const f = FLAVORS[i], m = src.clone(true);
      m.scale.setScalar(10); m.position.set(0, -1, -.115);
      const jobs = [];
      m.traverse(o => {
        if (!o.isMesh) return;
        o.material = o.material.clone(); o.material.clearcoat = .32;
        const side = o.material.name === 'PouchFront' ? 'front' : 'back', url = assets.tex?.[f]?.[side];
        if (i > 0 && url) jobs.push(tex(url, false).then(t => { o.material.map = t; o.material.needsUpdate = true; }));
      });
      await Promise.all(jobs).catch(e => console.warn('pouch texture', f, e));
      pouches[i].g.add(m); pouches[i].born = clock.getElapsedTime() + i * .09;
    }
  }

  // ---------- fruits (Meshy GLB, or a billboard cut-out until the GLB lands) ----------
  const fruits = [];
  async function loadFruit(i, kind) {
    const f = FLAVORS[i], s = SIDE[i], size = FRUIT_SIZE[f][kind === 'whole' ? 0 : 1];
    const holder = new THREE.Group(); let billboard = false;
    try {
      if (!assets.fruits?.[f]?.[kind]) throw 0;
      const g = await new GLTFLoader().loadAsync('a/' + assets.fruits[f][kind]);
      const b = new THREE.Box3().setFromObject(g.scene), sz = new THREE.Vector3(), c = new THREE.Vector3(); b.getSize(sz); b.getCenter(c);
      const sc = size / Math.max(sz.x, sz.y, sz.z); g.scene.scale.setScalar(sc); g.scene.position.set(-c.x * sc, -c.y * sc, -c.z * sc);
      holder.add(g.scene);
    } catch (e) {
      const url = assets.still?.[f]?.[kind]; if (!url) return;
      const t = await tex(url), ar = t.image.width / t.image.height;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(size * Math.min(1, ar), size / Math.max(1, ar)), new THREE.MeshBasicMaterial({ map: t, transparent: true, alphaTest: .08, toneMapped: false }));
      holder.add(m); billboard = true;
    }
    const whole = kind === 'whole';
    const home = whole ? new THREE.Vector3(C[i].x + s * 1.3, .95, C[i].z - 1.9) : new THREE.Vector3(C[i].x - s * .62, -.86, C[i].z + .75);
    const HW = [[2.1, 2.45, -5], [5.6, 1.9, -4.6], [0.7, 2.05, -1.4], [5.3, -2.3, -3.4]];   // whole fruits stay small and peripheral on the first screen
    const hero = whole ? new THREE.Vector3(...HW[i]) : new THREE.Vector3(HERO[i][0] + (i % 2 ? -.8 : .75), HERO[i][1] - 1.15, HERO[i][2] + (i ? .5 : -.9));
    holder.scale.setScalar(.0001); scene.add(holder);
    fruits.push({ o: holder, i, home, hero, billboard, born: clock.getElapsedTime(), ph: i * 1.7 + (whole ? 0 : 2.1), off: new THREE.Vector3(), vel: new THREE.Vector3(),
      w: new THREE.Vector3(.13 + i * .02, .21 - i * .015, .08).multiplyScalar(whole ? 1 : -1.25) });
  }

  // ---------- pointer ----------
  const ptr = new THREE.Vector2(0, 0), ptrS = new THREE.Vector2(0, 0); let ptrOn = false, hover = -1;
  const ray = new THREE.Raycaster();
  addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; ptr.set(e.clientX / W * 2 - 1, -(e.clientY / H) * 2 + 1); ptrOn = true; }, { passive: true });
  document.addEventListener('pointerleave', () => { ptrOn = false; });
  function pick() { ray.setFromCamera(ptr, camera); const h = ray.intersectObjects(proxies, false)[0]; return h ? h.object.userData.i : -1; }
  canvas.addEventListener('click', e => {
    ptr.set(e.clientX / W * 2 - 1, -(e.clientY / H) * 2 + 1);
    const i = pick(); if (i < 0) return;
    pouches[i].spinT += Math.PI * 2; burst(i);
    if (Math.abs(state.t - (i + 1)) > .12) go(i + 1);
  });
  function burst(i) { // chips jump away from the picked pouch
    const p = pouches[i].g.position;
    for (const d of chipSets) { if (!d) continue;
      for (let j = 0; j < d.n; j++) {
        const dx = d._x[j * 3] - p.x, dy = d._x[j * 3 + 1] - p.y, dz = d._x[j * 3 + 2] - p.z, l = Math.hypot(dx, dy, dz) || 1;
        if (l > 5) continue; const f = 7 / (1 + l * l * .5);
        d.vel[j * 3] += dx / l * f; d.vel[j * 3 + 1] += dy / l * f; d.vel[j * 3 + 2] += dz / l * f;
      }
    }
  }

  // ---------- camera path ----------
  const camP = new THREE.Vector3(), camL = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3();
  function keyframe(n, pos, look) { // 0 hero, 1..4 stations, 5 lift-off into the closing band
    if (n <= 0) { pos.set(0, 0, HERO_Z); look.set(0, 0, 0); return; }
    const i = Math.min(n, 4) - 1, x = C[i].x * k - SIDE[i] * 1.25 * k;
    pos.set(x, .05, C[i].z + 5.5); look.set(x, 0, C[i].z);
    if (n >= 5) { pos.y += 2.1; pos.z -= .8; look.y += 1.1; }
  }
  const P0 = new THREE.Vector3(), L0 = new THREE.Vector3(), P1 = new THREE.Vector3(), L1 = new THREE.Vector3();
  function placeCamera(t, time) {
    const n = Math.min(4, Math.floor(t)), f = t - n, e = f * f * f * (f * (f * 6 - 15) + 10);
    keyframe(n, P0, L0); keyframe(n + 1, P1, L1);
    camP.lerpVectors(P0, P1, e); camL.lerpVectors(L0, L1, e);
    const arc = Math.sin(Math.PI * e), dir = n % 2 ? 1 : -1;
    if (n >= 1 && n < 4) { camP.x += arc * dir * .55; camP.y += arc * .42; }
    camP.x += ptrS.x * .22; camP.y += ptrS.y * .14 + Math.sin(time * .35) * .04;
    camera.position.copy(camP); camera.lookAt(camL);
    camera.rotateZ((n >= 1 && n < 4 ? arc * dir * .07 : 0) + Math.sin(time * .22) * .008);
  }

  // ---------- frame ----------
  const clock = new THREE.Clock(); let tS = state.t, slow = 0, frames = 0;
  const v = new THREE.Vector3(), q = new THREE.Vector3(), fogC = new THREE.Color();
  function resize() {
    W = innerWidth; H = innerHeight; renderer.setSize(W, H, false);
    camera.aspect = W / H; camera.updateProjectionMatrix(); k = Math.min(1.08, Math.max(.5, camera.aspect / 1.6));
  }
  addEventListener('resize', resize); resize();
  const pop = (time, born) => { if (born < 0) return .0001; const x = Math.min(1, Math.max(0, (time - born) / .9)); if (x <= 0) return .0001; const c = 1 - x; return 1 - c * c * c * Math.cos(x * 5.5); };

  function repel(px, py, pz, off, vel, j, dt, R, F, K, D) { // spring back + push away from the pointer ray
    let fx = -K * off[j], fy = -K * off[j + 1], fz = -K * off[j + 2];
    if (ptrOn) {
      v.set(px + off[j], py + off[j + 1], pz + off[j + 2]).sub(ray.ray.origin);
      const along = v.dot(ray.ray.direction);
      if (along > 0) {
        q.copy(ray.ray.direction).multiplyScalar(along); v.sub(q); const dist = v.length();
        if (dist < R) { const s = (1 - dist / R); const m = s * s * F / (dist || 1e-3); fx += v.x * m; fy += v.y * m; fz += v.z * m; }
      }
    }
    vel[j] = (vel[j] + fx * dt) * D; vel[j + 1] = (vel[j + 1] + fy * dt) * D; vel[j + 2] = (vel[j + 2] + fz * dt) * D;
    off[j] += vel[j] * dt; off[j + 1] += vel[j + 1] * dt; off[j + 2] += vel[j + 2] * dt;
  }
  const o3 = [0, 0, 0], v3 = [0, 0, 0];

  function frame() {
    requestAnimationFrame(frame);
    if (document.hidden || state.covered) { clock.getDelta(); return; }
    const dt = Math.min(.05, clock.getDelta()), time = clock.elapsedTime;
    tS += (state.t - tS) * (1 - Math.exp(-dt * 4.2));
    ptrS.lerp(ptrOn ? ptr : v.set(0, 0, 0), 1 - Math.exp(-dt * 3));
    const h = sstep(.04, .96, Math.min(1, tS));       // hero formation -> clusters
    placeCamera(Math.min(tS, 4.999), time); camera.updateMatrixWorld();
    fogC.setRGB(state.fog[0], state.fog[1], state.fog[2], THREE.SRGBColorSpace); scene.fog.color.lerp(fogC, .2);
    ray.setFromCamera(ptr, camera);
    const D = Math.exp(-dt * 3.2);

    for (let i = 0; i < 4; i++) {
      const p = pouches[i], a = sstep(0, 1, 1 - Math.min(1, Math.abs(tS - (i + 1)) * 1.35)), hp = HERO[i];
      const bob = Math.sin(time * .62 + i * 1.9) * .07;
      const aside = SIDE[i] * k * 1.5 * sstep(.05, .7, tS - (i + 1));   // swings clear of the lens as the camera flies past
      p.g.position.set(lerp(hp[0] * k, C[i].x * k, h) + aside, lerp(hp[1], C[i].y, h) + bob, lerp(hp[2], C[i].z, h) + a * .75);
      p.spin += (p.spinT - p.spin) * (1 - Math.exp(-dt * 3.4));
      const idleYaw = lerp(hp[3], -SIDE[i] * .2, h) + Math.sin(time * .33 + i * 2.3) * lerp(.3, .5, h) * (1 - a * .6);
      const yaw = lerp(idleYaw, -SIDE[i] * .26 + Math.sin(time * .5) * .1, a) + p.spin + (hover === i ? ptrS.x * .25 : 0);
      const roll = lerp(hp[4], SIDE[i] * .1, h) * (1 - a * .55) + Math.sin(time * .41 + i) * .06;
      p.g.rotation.set(Math.sin(time * .37 + i * 1.3) * .1 - (hover === i ? ptrS.y * .14 : 0), yaw, roll);
      const sc = pop(time, p.born) * (1 + a * .06) * (hover === i ? 1.03 : 1);
      p.g.scale.setScalar(sc);
    }
    for (const fr of fruits) {
      const b = Math.sin(time * .5 + fr.ph) * .1;
      const bx = lerp(fr.hero.x * k, fr.home.x * k, h), by = lerp(fr.hero.y, fr.home.y, h) + b, bz = lerp(fr.hero.z, fr.home.z, h);
      fr.off.toArray(o3); fr.vel.toArray(v3); repel(bx, by, bz, o3, v3, 0, dt, 1.1, 9, 14, D); fr.off.fromArray(o3); fr.vel.fromArray(v3);
      fr.o.position.set(bx + o3[0], by + o3[1], bz + o3[2]);
      if (fr.billboard) { fr.o.quaternion.copy(camera.quaternion); fr.o.rotateZ(Math.sin(time * .3 + fr.ph) * .22); }
      else fr.o.rotation.set(fr.ph + time * fr.w.x, fr.ph * 1.7 + time * fr.w.y, time * fr.w.z);
      fr.o.scale.setScalar(pop(time, fr.born));
    }
    for (let i = 0; i < 4; i++) {
      const d = chipSets[i]; if (!d) continue; d._x = d._x || new Float32Array(d.n * 3);
      for (let j = 0, a = 0, b = 0; j < d.n; j++, a += 3, b += 6) {
        const ph = d.par[b + 5];
        const bx = lerp(d.hero[a] * k, d.home[a] * k, h) + Math.sin(time * .23 + ph) * .12, by = lerp(d.hero[a + 1], d.home[a + 1], h) + Math.sin(time * .41 + ph * 1.7) * .16, bz = lerp(d.hero[a + 2], d.home[a + 2], h);
        repel(bx, by, bz, d.off, d.vel, a, dt, 1.25, 26, 11, D);
        const x = bx + d.off[a], y = by + d.off[a + 1], z = bz + d.off[a + 2];
        d._x[a] = x; d._x[a + 1] = y; d._x[a + 2] = z;
        const stir = (Math.abs(d.vel[a]) + Math.abs(d.vel[a + 1])) * .35;
        dummy.position.set(x, y, z);
        dummy.rotation.set(d.par[b + 1] + time * d.par[b + 3] + stir, d.par[b + 2] + time * d.par[b + 4] + d.off[a] * 1.4, ph + d.off[a + 1] * 1.2);
        dummy.scale.setScalar(d.par[b]); dummy.updateMatrix(); d.meshes[j % d.V].setMatrixAt((j / d.V) | 0, dummy.matrix);
      }
      for (const m of d.meshes) m.instanceMatrix.needsUpdate = true;
    }
    if (ptrOn && (frames & 3) === 0) { const hv = pick(); if (hv !== hover) { hover = hv; canvas.style.cursor = hv >= 0 ? 'pointer' : ''; } }
    renderer.render(scene, camera);
    // adaptive resolution on slow GPUs
    frames++; if (dt > .034) slow++; if (frames % 90 === 0) { if (slow > 55 && dpr > 1) { dpr = Math.max(1, dpr - .5); renderer.setPixelRatio(dpr); renderer.setSize(W, H, false); } slow = 0; }
  }

  // progressive: chips first (small), then the packs, then fruits one by one
  await Promise.all([0, 1, 2, 3].map(i => buildChips(i).catch(e => console.warn('chips', FLAVORS[i], e))));
  frame(); canvas.classList.add('ready');
  await loadPouches();
  if (/[?&]debugpick=1/.test(location.search)) setTimeout(() => { // QA hook: runs the real picking path for every pouch, reports via console
    const res = pouches.map(p => { const c = p.g.position.clone().project(camera); ptr.set(c.x, c.y); return pick(); });
    console.error('DEBUGPICK ' + res.join(','));
  }, 1000);
  for (const kind of ['cut', 'whole']) for (let i = 0; i < 4; i++) await loadFruit(i, kind).catch(e => console.warn('fruit', FLAVORS[i], kind, e));
}
