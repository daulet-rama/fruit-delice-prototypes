// Interactive pouch: three.js, one shared GLB, flavour textures swapped, drag to rotate.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export async function init(stage, FD, onReady) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture;
  scene.environmentIntensity = .42;
  const cam = new THREE.PerspectiveCamera(17, 3 / 4, .1, 10);
  cam.position.set(0, .13, 1.02); cam.lookAt(0, .1, 0);

  const glow = c => new THREE.Color(FD.flavors.find(f => f.id === c).glow);
  const rimL = new THREE.DirectionalLight(glow(FD.flavor), 9); rimL.position.set(-1.1, .5, -1);
  const rimR = new THREE.DirectionalLight(glow(FD.flavor), 9); rimR.position.set(1.1, .3, -.9);
  const key = new THREE.DirectionalLight(0xfff1dc, 1.1); key.position.set(.5, .8, 1.4);
  scene.add(rimL, rimR, key);

  const gltf = await new GLTFLoader().loadAsync('a/3d/pouch.glb');
  const pivot = new THREE.Group(); pivot.position.y = .1;
  gltf.scene.position.y = -.1; pivot.add(gltf.scene); scene.add(pivot);
  const mats = {};
  gltf.scene.traverse(o => { if (o.isMesh) mats[o.material.name] = o.material; });
  const tl = new THREE.TextureLoader(); let loaded = '', want = FD.flavor;   // always dress the model from a/3d/{flavor}_{side}.webp (the legal-patched art), never from the art embedded in the GLB
  async function setFlavor(id) {
    want = id; const c = glow(id); targetCol.copy(c);
    if (id === loaded) return;
    const [f, b] = await Promise.all(['front', 'back'].map(s => tl.loadAsync(`a/3d/${id}_${s}.webp`)));
    if (want !== id) return;
    for (const [m, t] of [['PouchFront', f], ['PouchBack', b]]) {
      if (!mats[m]) continue;
      t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy();
      mats[m].map?.dispose(); mats[m].map = t; mats[m].needsUpdate = true;
    }
    loaded = id;
  }
  const targetCol = glow(FD.flavor).clone();
  await setFlavor(FD.flavor);
  FD.onFlavor(setFlavor);

  stage.append(renderer.domElement);
  const cv = renderer.domElement; cv.setAttribute('aria-hidden', 'true');
  const size = () => { renderer.setSize(stage.clientWidth, stage.clientHeight, false); };
  size(); new ResizeObserver(size).observe(stage);

  // drag with inertia; idle = slow turn
  let ry = -.5, rx = .05, vy = 0, drag = false, lx = 0, ly = 0, idle = 1, visible = false, running = false;
  cv.addEventListener('pointerdown', e => { drag = true; lx = e.clientX; ly = e.clientY; cv.setPointerCapture(e.pointerId); idle = 0; });
  cv.addEventListener('pointermove', e => {
    if (!drag) return;
    const dx = e.clientX - lx, dy = e.clientY - ly; lx = e.clientX; ly = e.clientY;
    vy = dx * .009; ry += vy; rx = Math.max(-.35, Math.min(.35, rx + dy * .004));
  });
  const up = () => { drag = false; };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  const start = () => { if (visible && !running) { running = true; requestAnimationFrame(loop); } };   // exactly one loop
  new IntersectionObserver(es => { visible = es[0].isIntersecting; start(); }).observe(stage);

  let last = 0;
  function loop(t) {
    if (!visible) { running = false; return; }
    const dt = Math.min(.05, (t - last) / 1000 || .016); last = t;
    if (!drag) { ry += vy; vy *= .94; idle = Math.min(1, idle + dt * .25); ry += dt * .28 * idle * idle; rx += (0.05 - rx) * dt * 1.5; }
    pivot.rotation.set(rx, ry, Math.sin(t / 1900) * .035);
    pivot.position.y = .1 + Math.sin(t / 1400) * .004;
    rimL.color.lerp(targetCol, .06); rimR.color.copy(rimL.color);
    renderer.render(scene, cam);
    requestAnimationFrame(loop);
  }
  onReady();
}
