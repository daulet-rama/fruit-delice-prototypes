// Zero-gravity collage: 4 pouches, Meshy fruits, instanced chips. Scroll flies the camera cluster to cluster.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const FLAVORS = ['melon', 'watermelon', 'apricot', 'plum'];
const GAP = 10;                       // distance between flavour clusters along -z
const SIDE = [1, -1, 1, -1];          // which side of the frame the pouch sits on at its station
const CHIPS_PER_FLAVOR = 46, RING = 14; // the first RING chips of a flavour orbit its pack
const HERO_Z = 8.3;                   // hero camera distance
const FOV = 32, TAN = Math.tan(FOV * Math.PI / 360);
const FRUIT_SIZE = { melon: [1.3, 1.1], watermelon: [1.45, 1.1], apricot: [.82, .66], plum: [.82, .7] }; // [whole, cut] world units
const HERO = [ // pouch poses on the first screen: x, y, z, yaw, roll. No pack covers another pack's logo; all four stay in frame from 1280 to 1920 px.
  [0.62, -0.09, 2.2, 0.3, -0.12], [2.08, 0.82, 0.6, -0.3, 0.16], [3.62, -1.0, -2.4, -0.42, 0.24], [-0.1, 1.5, -2.5, 0.45, -0.2],
];
const HERO_WHOLE = [[1.9, 2.6, -5], [5.4, 2.3, -5], [5.9, -0.3, -4.6], [-2.4, 2.7, -6]];   // whole fruits stay small and peripheral on the first screen
// how the cut GLBs must be turned so the flesh faces the camera (+z): rotation x, y
const CUT_FACE = { melon: [.12, .1], watermelon: [0, .12], apricot: [.92, 0], plum: [1.28, 0] };
// per-flavour look of the chips: saturation, gain, glow amount, glow tint (a sun-through warmth)
const CHIP_LOOK = { melon: [1.28, 1.12, .3, 1, .72, .25], watermelon: [1.3, 1.28, .34, 1, .22, .2], apricot: [1.26, 1.1, .3, 1, .5, .14], plum: [1.4, 1.55, .44, 1, .36, .22] };
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, f) => a + (b - a) * f;
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

// The CSS sky (css/style.css .sky), per pixel, in display sRGB. Objects fog toward exactly the colour that is behind them.
const SKY_GLSL = /* glsl */`
uniform vec3 uBg1; uniform vec3 uBg2; uniform vec2 uRes; uniform vec4 uLook; uniform vec3 uGlow;
vec3 fdSky(vec2 fc){
  vec2 p = vec2(fc.x, uRes.y - fc.y), d = vec2(0.42262, 0.90631);
  float t = clamp(0.5 + dot(p - 0.5 * uRes, d) / (abs(uRes.x * d.x) + abs(uRes.y * d.y)), 0., 1.);
  vec3 c = mix(uBg1, uBg2, t);
  float vm = max(uRes.x, uRes.y);
  c = mix(c, uBg2, clamp(1. - length((p - uRes * vec2(.08, .96)) / (vm * vec2(.8, .7))) / .68, 0., 1.));
  c = mix(c, vec3(1.), .62 * clamp(1. - length((p - uRes * vec2(.82, .12)) / (vm * vec2(.7, .6))) / .62, 0., 1.));
  return c;
}`;

export async function start({ canvas, row, state, go, assets, onPose, onLive }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  let dpr = Math.min(devicePixelRatio || 1, 2);
  renderer.setPixelRatio(dpr);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xffeacc, 8.5, 27);   // colour unused: the patched materials fog toward the sky gradient
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.6;
  pm.dispose();

  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 60);
  scene.add(camera);
  const key = new THREE.DirectionalLight(0xfff4e2, 1.2); key.position.set(-2.5, 3.5, 2.5);
  const keyT = new THREE.Object3D(); keyT.position.set(0, 0, -6); camera.add(key, keyT); key.target = keyT;
  // warm sun from behind the subject: rim on the packs and fruit, light through the chips
  const rim = new THREE.DirectionalLight(0xffc98a, 2.6); rim.position.set(3.2, 3.4, -11);
  const rimT = new THREE.Object3D(); rimT.position.set(0, 0, -5.5); camera.add(rim, rimT); rim.target = rimT;
  const rim2 = new THREE.DirectionalLight(0xffe2c4, 1.1); rim2.position.set(-4, -1.5, -10); camera.add(rim2); rim2.target = rimT;
  scene.add(new THREE.HemisphereLight(0xffffff, 0xffd9b8, 0.72));

  const sky = { uBg1: { value: new THREE.Vector3(1, .96, .88) }, uBg2: { value: new THREE.Vector3(1, .88, .74) }, uRes: { value: new THREE.Vector2(1, 1) } };
  function patch(mat, look, id) { // look: [saturation, gain, glow, r, g, b]
    const L = look || [1, 1, 0, 1, 1, 1];
    mat.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, sky, { uLook: { value: new THREE.Vector4(L[0], L[1], L[2], 0) }, uGlow: { value: new THREE.Vector3(L[3], L[4], L[5]) } });
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\n' + SKY_GLSL)
        .replace('#include <map_fragment>', `#include <map_fragment>
          float fdLum = dot(diffuseColor.rgb, vec3(.2126, .7152, .0722));
          diffuseColor.rgb = max(vec3(0.), mix(vec3(fdLum), diffuseColor.rgb, uLook.x)) * uLook.y;`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          float fdRim = pow(1. - clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0., 1.), 2.);
          totalEmissiveRadiance += diffuseColor.rgb * mix(vec3(1.), uGlow * 1.6, .55) * uLook.z * (.3 + 1.1 * fdRim);`)
        .replace('#include <fog_fragment>', `#ifdef USE_FOG
          gl_FragColor.rgb = mix(gl_FragColor.rgb, fdSky(gl_FragCoord.xy), smoothstep(fogNear, fogFar, vFogDepth));
        #endif`);
    };
    mat.customProgramCacheKey = () => 'fd-' + id;
    mat.needsUpdate = true; return mat;
  }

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
    if (assets.chips3d?.[f]) { // modelled chips (4 variants)
      try {
        const g = await new GLTFLoader().loadAsync('a/' + assets.chips3d[f]); const out = [];
        g.scene.updateMatrixWorld(true);
        g.scene.traverse(m => {
          if (!m.isMesh || out.length >= 4) return;
          const geo = m.geometry.clone(); geo.computeBoundingBox();
          const s = new THREE.Vector3(), c = new THREE.Vector3(); geo.boundingBox.getSize(s); geo.boundingBox.getCenter(c);
          const u = 1 / Math.max(s.x, s.y, s.z); geo.translate(-c.x, -c.y, -c.z); geo.scale(u, u, u);
          const mat = m.material; mat.side = THREE.DoubleSide; mat.roughness = Math.min(mat.roughness, .78); mat.envMapIntensity = 1.25;
          out.push({ geo, mat: patch(mat, CHIP_LOOK[f], 'chip-' + f) });
        });
        if (out.length) return out;
      } catch (e) { console.warn('chips glb', f, e); }
    }
    const url = assets.still?.[f]?.chip2 || assets.still?.[f]?.chip;
    const mat = new THREE.MeshStandardMaterial({ roughness: .62, metalness: 0, side: THREE.DoubleSide, color: url ? 0xffffff : [0xF2A622, 0xE3342C, 0xF07423, 0x7B3279][i] });
    if (url) { mat.map = await tex(url); mat.alphaTest = .5; mat.alphaToCoverage = true; }
    return [{ geo: url ? chipGeometry(i) : new THREE.CircleGeometry(.5, 20), mat: patch(mat, [1.1, 1.05, .25, 1, .6, .3], 'chipflat') }];
  }
  const dummy = new THREE.Object3D();
  async function buildChips(i) {
    const vars = await chipSource(i), V = vars.length;   // 1 procedural chip or up to 4 modelled variants
    const n = CHIPS_PER_FLAVOR, r = rng(101 + i * 31), s = SIDE[i];
    const meshes = vars.map((v, vi) => { const m = new THREE.InstancedMesh(v.geo, v.mat, Math.ceil((n - vi) / V)); m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); return m; });
    const d = { meshes, V, n, home: new Float32Array(n * 3), hero: new Float32Array(n * 3), off: new Float32Array(n * 3), vel: new Float32Array(n * 3), par: new Float32Array(n * 6), _x: new Float32Array(n * 3) };
    for (let j = 0; j < n; j++) {
      let x, y, z, guard = 0;
      if (j < RING) { // orbit ring: home = [radius, start angle, height]
        d.home.set([1.22 + r() * .5, j / RING * 6.283 + r() * .3, lerp(-1.25, 1.25, r())], j * 3);
      } else {
        do { // cloud: a shell around the cluster, stretched along the flight axis, thinner where the copy sits
          const th = r() * Math.PI * 2, rad = 1.5 + Math.pow(r(), .8) * 3;
          x = Math.cos(th) * rad * 1.3 + C[i].x * .25; y = Math.sin(th) * rad * .78; z = C[i].z + lerp(-5.2, 4.6, r());
          const nearPouch = Math.hypot(x - C[i].x, y) < 1.9 && Math.abs(z - C[i].z) < 2.2;   // the ring lives there
          const dz = 5.5 - (z - C[i].z), sx = x / dz, sy = y / dz;   // as seen from the station camera
          const onCopy = dz > .5 && sx * -s > .04 && sx * -s < .5 && Math.abs(sy) < .17;
          const onPath = Math.hypot(x, y - .2) < .95;
          if (!nearPouch && !onPath && !(onCopy && r() < .95)) break;
        } while (++guard < 30);
        d.home.set([x, y, z], j * 3);
      }
      guard = 0;
      do { // hero: one loose cloud around the four packs, clear of the headline
        x = lerp(-6.5, 6.5, r()); y = lerp(-3.4, 3.4, r()); z = lerp(-9, 3.4, Math.pow(r(), .8));
        const dz = HERO_Z - z, sx = x / dz, sy = y / dz;
        const onHead = (sx < .04 && sy < .06) || (sx < -.3 && sy > .17);   // headline block + logo corner
        const onPack = HERO.some(p => Math.abs(x - p[0]) < .78 && Math.abs(y - p[1]) < 1.2 && z > p[2] - .4);
        const lens = Math.hypot(x, y) < 1.3 && z > 2.4;
        if (!lens && !onPack && !(onHead && r() < .95)) break;
      } while (++guard < 30);
      d.hero.set([x, y, z], j * 3);
      d.par.set([.26 + r() * .24, r() * 6.28, r() * 6.28, (.12 + r() * .3) * (r() > .5 ? 1 : -1), (.1 + r() * .28) * (r() > .5 ? 1 : -1), r() * 6.28], j * 6); // scale, rx0, ry0, wx, wy, phase
    }
    scene.add(...meshes); chipSets[i] = d;
  }

  // ---------- lens chips: 3 big out-of-focus chips cross the frame on every leg between stations ----------
  const lens = [];
  async function buildLens() {
    for (let n = 1; n <= 3; n++) for (let j = 0; j < 3; j++) {
      const f = FLAVORS[j === 1 ? n - 1 : n], url = assets.still?.[f]?.blur; if (!url) continue;
      const t = await tex(url).catch(() => null); if (!t) continue;
      const m = new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, depthTest: false, fog: false, toneMapped: false, opacity: 0 });
      const sp = new THREE.Sprite(m); sp.renderOrder = 5; sp.visible = false;
      const dir = n % 2 ? 1 : -1, z0 = 5.5 - GAP * (n - 1);
      sp.position.set(dir * .5 + [-1.05, .95, -.7][j], .42 + [.5, -.55, -.3][j], z0 - GAP * [.36, .5, .66][j]);
      sp.scale.setScalar([.62, .8, .55][j]); sp.userData = { n, rot: (j - 1) * 1.3 + n };
      scene.add(sp); lens.push(sp);
    }
  }

  // ---------- pouches ----------
  const pouches = [], proxies = [];
  for (let i = 0; i < 4; i++) {
    const g = new THREE.Group(); g.scale.setScalar(0.0001); scene.add(g);
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.12, 2.06, .5)); box.visible = false; box.userData.i = i; g.add(box); proxies.push(box);
    pouches.push({ g, born: -1, spin: 0, spinT: 0, arr: 0, arrV: 0, at: false, kick: 0, swirl: i * 1.7 });
  }
  async function loadPouches() {
    if (!assets.pouch) return;
    const gltf = await new GLTFLoader().loadAsync('a/' + assets.pouch);
    const src = gltf.scene.getObjectByName('Pouch') || gltf.scene;
    await Promise.all([0, 1, 2, 3].map(async i => {
      const f = FLAVORS[i], m = src.clone(true);
      m.scale.setScalar(10); m.position.set(0, -1, -.115);
      const jobs = [];
      m.traverse(o => {
        if (!o.isMesh) return;
        o.material = o.material.clone(); o.material.clearcoat = .2; o.material.clearcoatRoughness = .16; o.material.roughness = .44; o.material.envMapIntensity = .8; o.material.metalness = 0;
        o.material.color.set(0xffffff); o.material.transparent = false; o.material.alphaTest = .5; o.material.side = THREE.DoubleSide;   // hang hole is cut by the art's alpha
        patch(o.material, null, 'pouch');
        const side = /front/i.test(o.material.name) ? 'front' : 'back', url = assets.tex?.[f]?.[side];
        if (url) jobs.push(tex(url, false).then(t => { o.material.map = t; o.material.needsUpdate = true; }));
      });
      await Promise.all(jobs).catch(e => console.warn('pouch texture', f, e));
      pouches[i].g.add(m);
    }));
    const now = clock.getElapsedTime(); pouches.forEach((p, i) => { p.born = now + i * .09; });
  }

  // ---------- fruits (Meshy GLB, or a billboard cut-out if the GLB is missing). Loaded per flavour as the camera approaches. ----------
  const fruits = [], fruitAsked = [false, false, false, false];
  async function loadFruit(i, kind) {
    const f = FLAVORS[i], s = SIDE[i], size = FRUIT_SIZE[f][kind === 'whole' ? 0 : 1];
    const holder = new THREE.Group(); let billboard = false;
    try {
      if (!assets.fruits?.[f]?.[kind]) throw 0;
      const g = await new GLTFLoader().loadAsync('a/' + assets.fruits[f][kind]);
      const b = new THREE.Box3().setFromObject(g.scene), sz = new THREE.Vector3(), c = new THREE.Vector3(); b.getSize(sz); b.getCenter(c);
      const sc = size / Math.max(sz.x, sz.y, sz.z); g.scene.scale.setScalar(sc); g.scene.position.set(-c.x * sc, -c.y * sc, -c.z * sc);
      g.scene.traverse(o => { if (o.isMesh) { o.material.envMapIntensity = 1.1; patch(o.material, [1.14, 1.04, .1, 1, .7, .4], 'fruit'); } });
      holder.add(g.scene);
    } catch (e) {
      const url = assets.still?.[f]?.[kind]; if (!url) return;
      const t = await tex(url), ar = t.image.width / t.image.height;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(size * Math.min(1, ar), size / Math.max(1, ar)), new THREE.MeshBasicMaterial({ map: t, transparent: true, alphaTest: .08, toneMapped: false, fog: false }));
      holder.add(m); billboard = true;
    }
    const whole = kind === 'whole';
    const home = whole ? new THREE.Vector3(C[i].x + s * 1.35, 1.0, C[i].z - 2.0) : new THREE.Vector3(C[i].x - s * 1.08, -.62, C[i].z + .9);
    const hero = whole ? new THREE.Vector3(...HERO_WHOLE[i]) : new THREE.Vector3(HERO[i][0] + [1.0, .95, -1.0, -1.0][i], HERO[i][1] + [-1.25, 1.05, -.95, .2][i], HERO[i][2] - [1.6, .5, .5, .5][i]);
    holder.scale.setScalar(.0001); scene.add(holder);
    fruits.push({ o: holder, i, f, whole, home, hero, billboard, born: clock.getElapsedTime(), ph: i * 1.7 + (whole ? 0 : 2.1), off: new THREE.Vector3(), vel: new THREE.Vector3(),
      w: new THREE.Vector3(.13 + i * .02, .21 - i * .015, .08) });
  }
  function askFruits(i) {
    if (fruitAsked[i]) return; fruitAsked[i] = true;
    loadFruit(i, 'cut').catch(e => console.warn('fruit', FLAVORS[i], e)).then(() => loadFruit(i, 'whole')).catch(e => console.warn('fruit', FLAVORS[i], e));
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
    pouches[i].spinT += Math.PI * 2; pouches[i].kick = 1; burst(i);
    if (Math.abs(state.t - (i + 1)) > .12 && state.t < 4.02) go(i + 1);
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
  const camP = new THREE.Vector3(), camL = new THREE.Vector3();
  function keyframe(n, pos, look) { // 0 hero, 1..4 stations, 5 the finale (the packs line up for the closing band)
    if (n <= 0) { pos.set(0, 0, HERO_Z); look.set(0, 0, 0); return; }
    const i = Math.min(n, 4) - 1;
    pos.set(0, .05, C[i].z + 5.5); look.set(0, 0, C[i].z);
    if (n >= 5) { pos.y += .5; pos.z += .9; look.y += .25; }
  }
  const P0 = new THREE.Vector3(), L0 = new THREE.Vector3(), P1 = new THREE.Vector3(), L1 = new THREE.Vector3();
  function placeCamera(t, time) {
    const n = Math.min(4, Math.floor(t)), f = t - n, e = f * f * f * (f * (f * 6 - 15) + 10);
    keyframe(n, P0, L0); keyframe(n + 1, P1, L1);
    camP.lerpVectors(P0, P1, e); camL.lerpVectors(L0, L1, e);
    const arc = Math.sin(Math.PI * e), dir = n % 2 ? 1 : -1, fly = n >= 1 && n < 4;
    if (fly) { camP.x += arc * dir * .5; camP.y += arc * .42; }
    camP.x += ptrS.x * .22; camP.y += ptrS.y * .14 + Math.sin(time * .35) * .04;
    camera.position.copy(camP); camera.lookAt(camL);
    camera.rotateZ((fly ? arc * dir * .075 : 0) + Math.sin(time * .22) * .008);
  }

  // ---------- frame ----------
  const clock = new THREE.Clock(); let tS = state.t, slow = 0, frames = 0, finale = false;
  const v = new THREE.Vector3(), q = new THREE.Vector3(), fwd = new THREE.Vector3(), slot = new THREE.Vector3(), from = new THREE.Vector3();
  function resize() {
    W = innerWidth; H = innerHeight; renderer.setSize(W, H, false);
    renderer.getDrawingBufferSize(sky.uRes.value);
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
  const FAN = [-.16, -.05, .07, .17], STAG = [.3, .2, .1, 0];

  function frame() {
    requestAnimationFrame(frame);
    if (document.hidden) { clock.getDelta(); return; }
    const dt = Math.min(.05, clock.getDelta()), time = clock.elapsedTime;
    tS += (state.t - tS) * (1 - Math.exp(-dt * 4.6));
    // finale: the canvas moves above the band and is clipped at the bottom edge of the row slot, so the 3D packs sit on the green band
    const fin = sstep(4.02, 4.8, tS); let rr = null;
    if (fin > 0 || finale) {
      rr = row.getBoundingClientRect();
      const on = tS > 4.02 && rr.top < H + 40;
      if (on !== finale) { finale = on; canvas.style.zIndex = on ? '4' : ''; if (!on) canvas.style.clipPath = ''; }
      if (on) canvas.style.clipPath = `inset(0 0 ${Math.max(0, H - rr.bottom - 14).toFixed(0)}px 0)`;
      if (rr.bottom < -30) { onPose(tS); return; }   // the row has scrolled away: nothing left to draw
    }
    onPose(tS);
    ptrS.lerp(ptrOn ? ptr : v.set(0, 0, 0), 1 - Math.exp(-dt * 3));
    const h = sstep(.04, .96, Math.min(1, tS));       // hero formation -> clusters
    placeCamera(Math.min(tS, 5), time); camera.updateMatrixWorld(); camera.getWorldDirection(fwd);
    sky.uBg1.value.set(state.bg1[0] / 255, state.bg1[1] / 255, state.bg1[2] / 255); sky.uBg2.value.set(state.bg2[0] / 255, state.bg2[1] / 255, state.bg2[2] / 255);
    ray.setFromCamera(ptr, camera);
    const D = Math.exp(-dt * 3.2);
    for (let i = 0; i < 4; i++) if (tS > i - .7) askFruits(i);

    for (let i = 0; i < 4; i++) {
      const p = pouches[i], d = tS - (i + 1), ad = Math.abs(d), hp = HERO[i];
      // arrival beat: an under-damped spring, so the pack settles toward the camera with a slight overshoot, and its chips are kicked into orbit
      const at = ad < .1, target = at ? 1 : .5 * sstep(0, 1, 1 - Math.min(1, ad * 1.5));
      if (at && !p.at) p.kick = 1; p.at = at;
      p.arrV += (46 * (target - p.arr) - 7.2 * p.arrV) * dt; p.arr += p.arrV * dt;
      p.kick *= Math.exp(-dt * 1.3); p.swirl += dt * (.13 + 2.3 * p.kick);
      const a = p.arr, ac = Math.min(1, Math.max(0, a));
      const ex = p.ex = i < 3 ? sstep(.05, .46, d) : 0;                  // leaving: swings fully out of frame, tumbling
      const bob = Math.sin(time * .62 + i * 1.9) * .07;
      let x = lerp(hp[0] * k, C[i].x * k, h) + SIDE[i] * k * 5.6 * ex, y = lerp(hp[1], C[i].y, h) + bob + ex * .9, z = lerp(hp[2], C[i].z, h) + a * .95;
      p.spin += (p.spinT - p.spin) * (1 - Math.exp(-dt * 3.4));
      const idleYaw = lerp(hp[3], -SIDE[i] * .2, h) + Math.sin(time * .33 + i * 2.3) * lerp(.22, .5, h);
      let yaw = lerp(idleYaw, -SIDE[i] * .2 + Math.sin(time * .5) * .07, a) + p.spin + (hover === i ? ptrS.x * .25 : 0) + SIDE[i] * 1.7 * ex;
      let roll = lerp(hp[4], SIDE[i] * .1, h) * (1 - ac * .7) + Math.sin(time * .41 + i) * .05 + SIDE[i] * .6 * ex;
      let pitch = Math.sin(time * .37 + i * 1.3) * .09 * (1 - ac * .5) - (hover === i ? ptrS.y * .14 : 0);
      let sc = (1 + a * .07) * (hover === i ? 1.03 : 1);
      if (fin > 0 && rr) { // gather into the row slot of the closing band
        const g = sstep(0, 1, Math.min(1, Math.max(0, fin * 1.42 - STAG[i]))), Dd = 7.5;
        const nx = (rr.left + rr.width * (i + .5) / 4) / W * 2 - 1, ny = -((rr.top + rr.height * (.5 + Math.abs(i - 1.5) * .04)) / H * 2 - 1);
        slot.set(nx, ny, .5).unproject(camera).sub(camera.position).normalize(); slot.multiplyScalar(Dd / slot.dot(fwd)).add(camera.position);
        if (i < 3) { from.set((i - 1.5) * 2.6, 4.4, -8).applyMatrix4(camera.matrixWorld); x = from.x; y = from.y; z = from.z; yaw = p.spin + (i - 1) * 2.2; roll = (i - 1) * .7; }
        const sS = rr.height / H * 2 * TAN * Dd / 2.06 * .97;
        x = lerp(x, slot.x, g); y = lerp(y, slot.y + bob * .35, g); z = lerp(z, slot.z, g);
        yaw = lerp(yaw, p.spin + Math.sin(time * .6 + i * 1.4) * .12 + (hover === i ? ptrS.x * .25 : 0), g); roll = lerp(roll, -FAN[i], g); pitch *= 1 - g * .6; sc = lerp(sc, sS * (hover === i ? 1.04 : 1), g);
      }
      p.g.position.set(x, y, z); p.g.rotation.set(pitch, yaw, roll); p.g.scale.setScalar(pop(time, p.born) * sc);
    }
    for (const fr of fruits) {
      const b = Math.sin(time * .5 + fr.ph) * .1, a = pouches[fr.i].arr, ex = fr.whole ? 0 : (pouches[fr.i].ex || 0);   // the cut fruit clears the flight path with its pack
      const bx = lerp(fr.hero.x * k, fr.home.x * k, h) - SIDE[fr.i] * k * 3.4 * ex, by = lerp(fr.hero.y, fr.home.y, h) + b - ex * 1.6, bz = lerp(fr.hero.z, fr.home.z, h) + (fr.whole ? 0 : a * .5);
      fr.off.toArray(o3); fr.vel.toArray(v3); repel(bx, by, bz, o3, v3, 0, dt, 1.1, 9, 14, D); fr.off.fromArray(o3); fr.vel.fromArray(v3);
      fr.o.position.set(bx + o3[0], by + o3[1], bz + o3[2]);
      if (fr.billboard) { fr.o.quaternion.copy(camera.quaternion); fr.o.rotateZ(Math.sin(time * .3 + fr.ph) * .22); }
      else if (fr.whole) fr.o.rotation.set(.25 + Math.sin(time * .21 + fr.ph) * .35, fr.ph * 1.7 + time * fr.w.y, Math.sin(time * .17 + fr.ph) * .4);
      else { const cf = CUT_FACE[fr.f]; fr.o.rotation.set(cf[0] + Math.sin(time * .43 + fr.ph) * .17, cf[1] + Math.sin(time * .31 + fr.ph) * .42 + o3[0] * .8, Math.sin(time * .26 + fr.ph) * .3 - SIDE[fr.i] * .18); }
      fr.o.scale.setScalar(pop(time, fr.born));
    }
    for (let i = 0; i < 4; i++) {
      const d = chipSets[i]; if (!d) continue;
      const p = pouches[i], cx = C[i].x * k, cz = C[i].z + p.arr * .95;
      for (let j = 0, a = 0, b = 0; j < d.n; j++, a += 3, b += 6) {
        const ph = d.par[b + 5]; let hx, hy, hz;
        if (j < RING) { // orbit around the pack, plane tilted toward the camera
          const ang = d.home[a + 1] + p.swirl * (.8 + (j % 3) * .2), rad = d.home[a] * (1 + p.kick * .25);
          hx = cx + Math.cos(ang) * rad * (.6 + .4 * k); hz = cz + Math.sin(ang) * rad * .82; hy = d.home[a + 2] * .92 + Math.cos(ang) * rad * .24;
        } else { hx = d.home[a] * k; hy = d.home[a + 1]; hz = d.home[a + 2]; }
        const bx = lerp(d.hero[a] * k, hx, h) + Math.sin(time * .23 + ph) * .12, by = lerp(d.hero[a + 1], hy, h) + Math.sin(time * .41 + ph * 1.7) * .16, bz = lerp(d.hero[a + 2], hz, h);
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
    for (const sp of lens) { // only in flight, faded near the lens so nothing pops at the near plane
      const u = sp.userData, f = tS - u.n, dist = v.copy(sp.position).sub(camera.position).dot(fwd);
      const o = f > 0 && f < 1 ? sstep(.1, .32, f) * (1 - sstep(.74, .92, f)) * sstep(.5, 1.3, dist) * (1 - sstep(4.5, 7.5, dist)) : 0;
      sp.visible = o > .01; sp.material.opacity = o * .85; sp.material.rotation = u.rot + time * .15;
    }
    if (ptrOn && (frames & 3) === 0) { const hv = pick(); if (hv !== hover) { hover = hv; canvas.style.cursor = hv >= 0 ? 'pointer' : ''; } }
    renderer.render(scene, camera);
    // adaptive resolution on slow GPUs
    frames++; if (dt > .034) slow++; if (frames % 90 === 0) { if (slow > 55 && dpr > 1) { dpr = Math.max(1, dpr - .5); renderer.setPixelRatio(dpr); renderer.setSize(W, H, false); renderer.getDrawingBufferSize(sky.uRes.value); } slow = 0; }
  }

  // progressive: packs + chips first (the static collage stays up as a poster meanwhile), fruits per flavour as the camera approaches
  const chips = Promise.all([0, 1, 2, 3].map(i => buildChips(i).catch(e => console.warn('chips', FLAVORS[i], e))));
  await loadPouches();
  await Promise.race([chips, new Promise(r => setTimeout(r, 1500))]);
  frame(); canvas.classList.add('ready'); onLive();
  buildLens().catch(e => console.warn('lens chips', e));
  if (/[?&]debugpick=1/.test(location.search)) setTimeout(() => { // QA hook: runs the real picking path for every pouch, reports via console
    const res = pouches.map(p => { const c = p.g.position.clone().project(camera); ptr.set(c.x, c.y); return pick(); });
    console.error('DEBUGPICK ' + res.join(','));
  }, 1500);
}
