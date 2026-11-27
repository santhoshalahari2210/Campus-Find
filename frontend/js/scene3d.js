// Campus Find: 3D campus hero (Three.js r160, loaded lazily through the import map in index.html).
// Everything is built from primitives with physically based materials, so no model files are needed.
// If WebGL or the CDN is unavailable, initScene() resolves to null and the page shows its static fallback.

const MAX_PIXEL_RATIO = 1.75;

export function webglAvailable() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}

export async function initScene(canvas, hero) {
  if (!webglAvailable()) return null;
  const THREE = await import('three');
  const { RoomEnvironment } = await import('three/addons/environments/RoomEnvironment.js');
  const { RoundedBoxGeometry } = await import('three/addons/geometries/RoundedBoxGeometry.js');

  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const small = () => innerWidth < 760;
  let paused = reduceMotion;               // reduced motion: draw still frames only
  let visible = true, running = false, raf = 0, last = performance.now(), time = 0;

  // ---------- renderer / scene / camera ----------
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !small(), alpha: false, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 200);
  const camBase = new THREE.Vector3(0, 3.4, 25), lookBase = new THREE.Vector3(0, 3.6, -4);
  camera.position.copy(camBase);

  // ---------- materials ----------
  const M = (color, rough = 0.8, metal = 0, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });
  const mat = {
    lawn: M(0x8d9c80, 0.95), stone: M(0xe9e0d3, 0.7), concrete: M(0xf1ebe0, 0.85), trim: M(0x3a3530, 0.5, 0.2),
    glass: new THREE.MeshPhysicalMaterial({ color: 0xa9c0cc, roughness: 0.04, metalness: 0.15, transparent: true, opacity: 0.55, envMapIntensity: 1.8, clearcoat: 1, clearcoatRoughness: 0.05 }),
    darkGlass: M(0x26323b, 0.08, 0.6, { envMapIntensity: 1.6 }), metal: M(0xb9b4ab, 0.3, 0.9), bronze: M(0xb78b58, 0.35, 0.85),
    wood: M(0x9b7653, 0.7), trunk: M(0x5e4a38, 0.9), lampGlow: new THREE.MeshStandardMaterial({ color: 0xfff1d0, emissive: 0xffd9a0, emissiveIntensity: 0.2 }),
  };
  const shadowAll = (o) => o.traverse((c) => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } });
  const box = (w, h, d, m, x = 0, y = 0, z = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); return b; };

  // ---------- lights ----------
  const hemi = new THREE.HemisphereLight(0xdfe9f2, 0x8d9c80, 0.9); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0d6, 3.2);
  sun.position.set(18, 28, 14); sun.castShadow = true;
  const sm = small() ? 1024 : 2048; sun.shadow.mapSize.set(sm, sm);
  Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 30, bottom: -30, near: 1, far: 90 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; sun.target.position.set(0, 0, 0);
  scene.add(sun, sun.target);

  // ---------- ground, walkway ----------
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(220, 220), mat.lawn); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const walk = box(5, 0.08, 56, mat.stone, 0, 0.04, 6); const plaza = box(26, 0.08, 11, mat.stone, 0, 0.04, -7);
  const edgeL = box(0.25, 0.14, 56, mat.concrete, -2.6, 0.07, 6), edgeR = box(0.25, 0.14, 56, mat.concrete, 2.6, 0.07, 6);
  [walk, plaza, edgeL, edgeR].forEach((m) => { m.receiveShadow = true; scene.add(m); });

  // ---------- campus buildings ----------
  const campus = new THREE.Group(); campus.position.z = -16;
  campus.add(box(22, 9, 9, mat.concrete, 0, 4.5, 0), box(22.6, 0.5, 9.6, mat.trim, 0, 9.2, 0));
  campus.add(box(14, 8, 0.4, mat.glass, 0, 4.2, 4.7));                         // glass curtain wall
  const mullion = new THREE.InstancedMesh(new THREE.BoxGeometry(0.09, 8, 0.14), mat.trim, 15);
  const transom = new THREE.InstancedMesh(new THREE.BoxGeometry(14, 0.09, 0.14), mat.trim, 4);
  const d = new THREE.Object3D();
  for (let i = 0; i < 15; i++) { d.position.set(-7 + i, 4.2, 4.95); d.updateMatrix(); mullion.setMatrixAt(i, d.matrix); }
  for (let i = 0; i < 4; i++) { d.position.set(0, 1 + i * 2, 4.95); d.updateMatrix(); transom.setMatrixAt(i, d.matrix); }
  campus.add(mullion, transom);
  campus.add(box(17, 0.5, 5.5, mat.concrete, 0, 8.6, 7.2));                       // portico slab
  const colGeo = new THREE.CylinderGeometry(0.34, 0.38, 8.35, 20), cols = new THREE.InstancedMesh(colGeo, mat.concrete, 7);
  for (let i = 0; i < 7; i++) { d.position.set(-7.5 + i * 2.5, 4.17, 9.4); d.updateMatrix(); cols.setMatrixAt(i, d.matrix); }
  campus.add(cols);
  const wing = (x, h) => { const g = new THREE.Group(); g.add(box(9, h, 8, mat.concrete, x, h / 2, -1)); for (let y = 2.2; y < h - 1; y += 2.4) g.add(box(8.2, 1.2, 0.1, mat.darkGlass, x, y, 3.06)); g.add(box(9.4, 0.4, 8.4, mat.trim, x, h + 0.2, -1)); return g; };
  campus.add(wing(-15.5, 6), wing(15.5, 7.2));
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 12, 32), mat.concrete); tower.position.set(-9.5, 6, -3); campus.add(tower);
  shadowAll(campus); scene.add(campus);

  // ---------- trees (instanced), benches, lamps ----------
  const rand = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  const spots = []; for (let i = 0; i < 18; i++) { const side = i % 2 ? 1 : -1; spots.push([side * (6 + rand() * 15), 1 + rand() * 10]); }
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.24, 2.4, 8), mat.trunk, spots.length);
  const leaves = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1.7, 1), M(0xffffff, 0.9), spots.length * 2);
  spots.forEach(([x, z], i) => {
    const s = 0.8 + rand() * 0.7;
    d.position.set(x, 1.2 * s, z); d.scale.set(s, s, s); d.rotation.set(0, 0, 0); d.updateMatrix(); trunks.setMatrixAt(i, d.matrix);
    for (let k = 0; k < 2; k++) {
      d.position.set(x + (k ? 0.6 : -0.4) * s, (3.4 + k * 1.1) * s, z + (k ? -0.3 : 0.4) * s); const ls = s * (k ? 0.85 : 1.1); d.scale.set(ls, ls * 0.95, ls); d.updateMatrix();
      leaves.setMatrixAt(i * 2 + k, d.matrix); leaves.setColorAt(i * 2 + k, new THREE.Color().setHSL(0.27 + rand() * 0.06, 0.28 + rand() * 0.12, 0.32 + rand() * 0.1));
    }
  });
  d.scale.set(1, 1, 1); trunks.castShadow = leaves.castShadow = true; trunks.receiveShadow = leaves.receiveShadow = true; scene.add(trunks, leaves);

  const bench = (x, z, ry) => {
    const g = new THREE.Group(); g.add(box(1.9, 0.09, 0.55, mat.wood, 0, 0.5, 0), box(1.9, 0.5, 0.08, mat.wood, 0, 0.82, -0.26));
    g.add(box(0.08, 0.5, 0.5, mat.trim, -0.8, 0.25, 0), box(0.08, 0.5, 0.5, mat.trim, 0.8, 0.25, 0)); g.position.set(x, 0, z); g.rotation.y = ry; shadowAll(g); return g;
  };
  scene.add(bench(-4.4, 4, Math.PI / 2), bench(4.4, 9, -Math.PI / 2), bench(-4.4, 14, Math.PI / 2));
  const lampHeads = [];
  [-3.7, 3.7].forEach((x) => [2, 8].forEach((z) => {
    const g = new THREE.Group(); g.add(box(0.08, 3.4, 0.08, mat.trim, 0, 1.7, 0));
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), mat.lampGlow); head.position.y = 3.5; g.add(head); lampHeads.push(head); g.position.set(x, 0, z); shadowAll(g); scene.add(g);
  }));

  // ---------- drifting clouds and dust motes ----------
  const clouds = new THREE.Group(), cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, transparent: true, opacity: 0.85 });
  for (let i = 0; i < 6; i++) { const c = new THREE.Group(); for (let k = 0; k < 4; k++) { const s = new THREE.Mesh(new THREE.SphereGeometry(2 + rand() * 1.4, 12, 10), cloudMat); s.position.set(k * 2.2, rand(), rand() * 1.4); s.scale.y = 0.6; c.add(s); } c.position.set(-60 + i * 24, 18 + rand() * 8, -50 - rand() * 20); clouds.add(c); }
  scene.add(clouds);
  const N = small() ? 90 : 220, pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { pos[i * 3] = (rand() - 0.5) * 30; pos[i * 3 + 1] = rand() * 12; pos[i * 3 + 2] = 2 + rand() * 20; }
  const dustGeo = new THREE.BufferGeometry(); dustGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: 0xfff3d9, size: 0.05, transparent: true, opacity: 0.5, depthWrite: false })); scene.add(dust);

  // ---------- floating lost-and-found objects (procedural, PBR) ----------
  const rb = (w, h, dd, r, m) => new THREE.Mesh(new RoundedBoxGeometry(w, h, dd, 4, r), m);
  const cyl = (rt, rbm, h, m, seg = 24) => new THREE.Mesh(new THREE.CylinderGeometry(rt, rbm, h, seg), m);
  const fabric = M(0x84917a, 0.9), strap = M(0x2a2622, 0.8), ivory = M(0xf6f2ea, 0.5), alu = M(0xc9c6c0, 0.28, 0.95, { envMapIntensity: 1.4 });
  const builders = {
    backpack() { const g = new THREE.Group(); g.add(rb(1.1, 1.5, 0.6, 0.18, fabric)); const p = rb(0.9, 0.6, 0.22, 0.1, M(0x73806a, 0.9)); p.position.set(0, -0.3, 0.38); g.add(p);
      const h = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.04, 8, 20, Math.PI), strap); h.position.y = 0.78; g.add(h); const z = box(0.8, 0.05, 0.03, mat.bronze, 0, 0.35, 0.32); g.add(z); return g; },
    laptop() { const g = new THREE.Group(); const base = rb(1.7, 0.08, 1.15, 0.04, alu); g.add(base);
      const lid = new THREE.Group(); const back = rb(1.7, 0.06, 1.15, 0.04, alu); lid.add(back);
      const scr = box(1.55, 0.01, 1.0, M(0x0f1720, 0.15, 0.2, { emissive: 0x1c2c40, emissiveIntensity: 0.9 }), 0, -0.035, 0); lid.add(scr);
      lid.position.set(0, 0.04, -0.575); lid.rotation.x = -Math.PI / 2 - 0.35; back.position.set(0, 0, 0.575); scr.position.z = 0.575; g.add(lid); g.rotation.y = 0.4; return g; },
    headphones() { const g = new THREE.Group(); const band = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.05, 12, 32, Math.PI), M(0x1d1b19, 0.5, 0.4)); g.add(band);
      [-0.55, 0.55].forEach((x) => { const cup = cyl(0.26, 0.26, 0.22, M(0x2a2622, 0.45, 0.3), 28); cup.rotation.z = Math.PI / 2; cup.position.set(x, 0, 0); const pad = cyl(0.23, 0.23, 0.1, mat.bronze, 28); pad.rotation.z = Math.PI / 2; pad.position.set(x * 0.88, 0, 0); g.add(cup, pad); }); return g; },
    phone() { const g = new THREE.Group(); g.add(rb(0.62, 1.25, 0.075, 0.08, M(0x1a1a1a, 0.3, 0.8))); const scr = box(0.55, 1.17, 0.012, M(0x0b1118, 0.1, 0.1, { emissive: 0x24384f, emissiveIntensity: 1.1 }), 0, 0, 0.04); g.add(scr); const cam = cyl(0.07, 0.07, 0.03, M(0x333333, 0.2, 0.9)); cam.rotation.x = Math.PI / 2; cam.position.set(-0.14, 0.5, -0.05); g.add(cam); return g; },
    idcard() { const g = new THREE.Group(); g.add(rb(1.25, 0.8, 0.03, 0.04, ivory)); g.add(box(1.25, 0.16, 0.034, mat.bronze, 0, 0.3, 0)); g.add(box(0.32, 0.38, 0.034, M(0xcfc6b8, 0.6), -0.35, -0.08, 0)); g.add(box(0.52, 0.05, 0.034, strap, 0.22, -0.02, 0)); g.add(box(0.52, 0.05, 0.034, strap, 0.22, -0.16, 0)); return g; },
    keys() { const g = new THREE.Group(); const ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.025, 10, 28), mat.metal); g.add(ring);
      [[0.5, 0.2, mat.bronze], [-0.4, -0.55, mat.metal], [0.1, -0.7, mat.bronze]].forEach(([a, b, m], i) => { const k = new THREE.Group(); const head = cyl(0.14, 0.14, 0.04, m, 20); head.rotation.x = Math.PI / 2; k.add(head); const blade = box(0.07, 0.6, 0.03, m, 0, -0.38, 0); k.add(blade); k.position.set(-0.05 + i * 0.08, -0.3, 0); k.rotation.z = a + i * 0.5 - 0.3; g.add(k); }); return g; },
    books() { const g = new THREE.Group(); [[0xb78b58, 1.3, 0.22], [0x84917a, 1.2, 0.18], [0x2e3a46, 1.1, 0.2]].forEach(([c, w, h], i) => { const b = rb(w, h, 0.9, 0.03, M(c, 0.8)); b.position.set(i * 0.05, i * 0.22, 0); b.rotation.y = i * 0.18 - 0.2; g.add(b); const pages = box(w * 0.94, h * 0.7, 0.86, M(0xf4efe4, 0.9), 0, 0, 0.0); pages.position.copy(b.position); pages.position.x += 0.03; pages.rotation.y = b.rotation.y; g.add(pages); }); g.position.y = -0.2; return g; },
    bottle() { const g = new THREE.Group(); const body = cyl(0.26, 0.26, 1.2, M(0xc9d1d3, 0.22, 0.95, { envMapIntensity: 1.5 }), 32); g.add(body); const cap = cyl(0.17, 0.2, 0.22, M(0x2a2622, 0.5, 0.3), 24); cap.position.y = 0.72; g.add(cap); const loop = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.02, 8, 16), mat.bronze); loop.position.y = 0.9; g.add(loop); return g; },
  };
  const order = ['backpack', 'laptop', 'headphones', 'phone', 'idcard', 'keys', 'books', 'bottle'];
  const items = new THREE.Group(); scene.add(items);
  const slots = [[1.0, 1.6], [3.0, 2.2], [5.0, 1.5], [6.6, 2.5], [1.8, 4.3], [3.8, 4.8], [5.7, 4.2], [7.2, 5.4]];
  const objects = order.map((name, i) => { const o = builders[name](); shadowAll(o); const holder = new THREE.Group(); holder.add(o); holder.userData = { name, base: slots[i], phase: i * 1.3, hover: 0, o }; items.add(holder); return holder; });
  const layoutObjects = () => { const asp = camera.aspect; objects.forEach((h) => { const [x, y] = h.userData.base; const wide = asp > 1.25; h.userData.home = new THREE.Vector3(wide ? x - 1.0 : (x - 4) * 0.55, wide ? y : y * 0.7 + 1.2, 12); h.scale.setScalar(wide ? 1 : 0.75); }); };

  // ---------- day / dusk theme ----------
  const applyTheme = () => {
    const dark = document.documentElement.dataset.theme === 'dark';
    const sky = new THREE.Color(dark ? 0x17130f : 0xe8dfd0);
    scene.background = sky; scene.fog = new THREE.Fog(sky, dark ? 40 : 60, dark ? 110 : 150);
    sun.color.set(dark ? 0xffa866 : 0xfff0d6); sun.intensity = dark ? 0.9 : 3.2; sun.position.set(dark ? 26 : 18, dark ? 12 : 28, dark ? 8 : 14);
    hemi.intensity = dark ? 0.35 : 0.9; hemi.color.set(dark ? 0x40485a : 0xdfe9f2); renderer.toneMappingExposure = dark ? 0.9 : 1.0;
    lampHeads.forEach((l) => { l.material = l.material.clone(); l.material.emissiveIntensity = dark ? 3 : 0.2; });
    cloudMat.opacity = dark ? 0.12 : 0.85;
  };
  applyTheme(); const themeObserver = new MutationObserver(applyTheme); themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  // ---------- interaction: mouse parallax, hover, scroll ----------
  const mouse = { x: 0, y: 0, tx: 0, ty: 0, cx: -9, cy: -9 }; let scrollP = 0, hovered = null;
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const onMove = (e) => { const r = canvas.getBoundingClientRect(); mouse.tx = ((e.clientX - r.left) / r.width) * 2 - 1; mouse.ty = -(((e.clientY - r.top) / r.height) * 2 - 1); mouse.cx = mouse.tx; mouse.cy = mouse.ty; if (paused) renderOnce(); };
  const onScroll = () => { const r = hero.getBoundingClientRect(); scrollP = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height))); if (paused) renderOnce(); };
  addEventListener('pointermove', onMove, { passive: true }); addEventListener('scroll', onScroll, { passive: true });

  // ---------- sizing ----------
  const resize = () => { const w = hero.clientWidth, h = hero.clientHeight; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, small() ? 1.25 : MAX_PIXEL_RATIO)); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); layoutObjects(); renderOnce(); };
  const ro = new ResizeObserver(resize); ro.observe(hero);

  // ---------- frame ----------
  const look = new THREE.Vector3();
  function update(dt) {
    time += dt;
    mouse.x += (mouse.tx - mouse.x) * Math.min(1, dt * 3); mouse.y += (mouse.ty - mouse.y) * Math.min(1, dt * 3);
    camera.position.set(camBase.x + mouse.x * 1.4, camBase.y + mouse.y * 0.6 + scrollP * 2.4, camBase.z - scrollP * 9);
    look.set(lookBase.x + mouse.x * 0.6, lookBase.y + scrollP * 1.2, lookBase.z); camera.lookAt(look);
    sun.position.x += ((18 + mouse.x * 6) - sun.position.x) * 0.02 * (document.documentElement.dataset.theme === 'dark' ? 0 : 1); // mouse-responsive light
    ray.setFromCamera(ndc.set(mouse.cx, mouse.cy), camera); const hits = ray.intersectObjects(objects, true); hovered = hits.length ? objects.find((h) => { let o = hits[0].object; while (o) { if (o === h) return true; o = o.parent; } return false; }) : null;
    objects.forEach((h) => { const u = h.userData; u.hover += ((h === hovered ? 1 : 0) - u.hover) * Math.min(1, dt * 8);
      h.position.set(u.home.x, u.home.y + Math.sin(time * 0.9 + u.phase) * 0.18 + scrollP * 2.5, u.home.z - scrollP * 2);
      u.o.rotation.y += dt * (0.35 + u.hover * 1.6); u.o.rotation.x = Math.sin(time * 0.6 + u.phase) * 0.12; u.o.scale.setScalar(1 + u.hover * 0.14); });
    clouds.children.forEach((c) => { c.position.x += dt * 0.5; if (c.position.x > 75) c.position.x = -75; });
    dust.rotation.y = Math.sin(time * 0.05) * 0.1; dust.position.y = Math.sin(time * 0.3) * 0.2;
  }
  function renderOnce() { if (!running) { update(0.016); renderer.render(scene, camera); } }
  function frame(now) {
    raf = 0; if (!running) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!paused && visible && !document.hidden) { update(dt); renderer.render(scene, camera); }
    raf = requestAnimationFrame(frame);
  }
  const start = () => { if (!reduceMotion && !running) { running = true; last = performance.now(); raf = requestAnimationFrame(frame); } };
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { threshold: 0 }); io.observe(hero);   // stop drawing when the hero is off screen
  resize(); onScroll(); start();
  if (reduceMotion) { running = false; renderer.render(scene, camera); }

  return {
    get paused() { return paused; },
    setPaused(v) { paused = v; if (!paused && reduceMotion) { /* user asked for motion */ running = false; reduceOverride(); } },
    dispose() { cancelAnimationFrame(raf); running = false; ro.disconnect(); io.disconnect(); themeObserver.disconnect(); removeEventListener('pointermove', onMove); removeEventListener('scroll', onScroll); renderer.dispose(); },
  };
  function reduceOverride() { running = true; last = performance.now(); raf = requestAnimationFrame(frame); }
}
