// Draws a game state. Never changes it.
import * as T from '../vendor/three.module.min.js';
import { buildModels } from './models.js';
import * as S from './sim.js';
import { W, H, N, RIVER, LAND, NORTH, BRIDGE_X, BARRIER_X, RIVER_WIDTH, idx, inside, bankOf, riverTop, random } from './world.js';

const CABLE_X = 30, EDGE = 16, GROUND = .0, WATER_Y = -.22;
const hash = (i) => { let h = Math.imul(i + 11, 2654435761) >>> 0; h ^= h >>> 15; return h >>> 0; };
const FACING = [[0, 1, 0], [1, 0, Math.PI / 2], [0, -1, Math.PI], [-1, 0, -Math.PI / 2]];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export class Scene {
  constructor(canvas, { calm = false } = {}) {
    this.canvas = canvas; this.calm = calm;
    this.renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true; this.renderer.toneMapping = T.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.12;
    this.scene = new T.Scene(); this.scene.background = new T.Color('#bfe0ee'); this.scene.fog = new T.Fog('#bfe0ee', 45, 95);
    this.camera = new T.PerspectiveCamera(32, 1, .5, 200);
    this.view = { x: BRIDGE_X, z: 12, dist: 24, yaw: 0, pitch: .82 }; this.goal = { ...this.view };
    this.sky = new T.HemisphereLight('#dff1ff', '#8d9a62', 1.5); this.sun = new T.DirectionalLight('#fff0d0', 2.9);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -.0006; this.sun.shadow.normalBias = .03;
    this.scene.add(this.sky, this.sun, this.sun.target);
    this.night = { value: 0 }; this.time = { value: 0 };
    this.material = new T.MeshStandardMaterial({ vertexColors: true, roughness: .85, side: T.DoubleSide });
    this.material.onBeforeCompile = (p) => {
      p.uniforms.night = this.night;
      p.vertexShader = p.vertexShader.replace('#include <common>', '#include <common>\nattribute float glow; varying float vGlow;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = glow;');
      p.fragmentShader = p.fragmentShader.replace('#include <common>', '#include <common>\nuniform float night; varying float vGlow;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vGlow * night * vec3(1.5, .95, .4);');
    };
    this.meshes = {}; const models = buildModels();
    const few = { car: 60, boat: 8 };
    for (const [key, list] of Object.entries(models)) {
      if (key === 'bridge' || key === 'cable' || key === 'barrier') continue;
      this.meshes[key] = list.map((g) => { const m = new T.InstancedMesh(g, this.material, few[key] || (/Arm|Edge/.test(key) ? N * 4 : N)); m.count = 0; m.castShadow = !key.startsWith('road'); m.receiveShadow = true; m.frustumCulled = false; this.scene.add(m); return m; });
    }
    this.ghost = new T.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: .2, depthWrite: false });
    this.works = {};
    for (const [key, x] of [['bridge', BRIDGE_X], ['cable', CABLE_X], ['barrier', BARRIER_X]]) this.works[key] = [0, 1].map((b) => {
      const m = new T.Mesh(models[key][0], this.ghost); m.position.set(x + .5, 0, b === NORTH ? riverTop(x) : riverTop(x) + RIVER_WIDTH); if (b) m.scale.z = -1; m.receiveShadow = true; this.scene.add(m); return m;
    });
    const flat = (color, opacity, y) => { const g = new T.PlaneGeometry(.98, .98).rotateX(-Math.PI / 2), m = new T.InstancedMesh(g, new T.MeshStandardMaterial({ color, transparent: true, opacity, depthWrite: false, roughness: .25 }), N); m.count = 0; m.frustumCulled = false; m.position.y = y; this.scene.add(m); return m; };
    this.flood = flat('#3f8fc0', .72, .16); this.danger = flat('#1c5fa8', .42, .05);
    this.plan = flat('#ffffff', .75, .07); this.planBad = flat('#c3202f', .6, .07);
    this.cursor = this.ring('#12305a'); this.other = this.ring('#e0561b'); this.other.visible = false;
    this.pin = new T.Mesh(new T.ConeGeometry(.28, .8, 4).rotateX(Math.PI), new T.MeshStandardMaterial({ color: '#f08a24', emissive: '#a04a00' })); this.pin.visible = false; this.scene.add(this.pin);
    this.confetti = new T.InstancedMesh(new T.PlaneGeometry(.16, .1), new T.MeshBasicMaterial({ side: T.DoubleSide }), 160); this.confetti.visible = false; this.confetti.frustumCulled = false; this.scene.add(this.confetti);
    this.born = new Map(); this.mat = new T.Matrix4(); this.pos = new T.Vector3(); this.rot = new T.Quaternion(); this.scl = new T.Vector3(); this.up = new T.Vector3(0, 1, 0); this.turbines = []; this.roads = []; this.cars = [];
    this.boats = Array.from({ length: 6 }, (_, i) => ({ x: i * 8 + 2, lane: i % 2 ? 1.1 : 2.9, v: (i % 2 ? 1 : -1) * (.45 + (i % 3) * .12) }));
    this.water();
    new ResizeObserver(() => this.resize()).observe(canvas); this.resize();
  }
  ring(color) { const m = new T.Mesh(new T.RingGeometry(.56, .68, 4, 1, Math.PI / 4).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color, side: T.DoubleSide, depthTest: false, transparent: true })); m.renderOrder = 5; m.visible = false; this.scene.add(m); return m; }
  resize() {
    const w = this.canvas.clientWidth || 1, h = this.canvas.clientHeight || 1;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h; this.camera.fov = w < h ? 46 : 32; this.camera.updateProjectionMatrix();
  }
  water() {
    const m = new T.MeshStandardMaterial({ color: '#3d8fbd', roughness: .28, metalness: .05, flatShading: true });
    m.onBeforeCompile = (p) => { p.uniforms.time = this.time; p.vertexShader = p.vertexShader.replace('#include <common>', '#include <common>\nuniform float time;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.y += sin(position.x * 1.7 + time) * .035 + sin(position.z * 2.3 - time * 1.3 + position.x) * .035;'); };
    const mesh = new T.Mesh(new T.PlaneGeometry(W + 60, H + 50, 150, 120).rotateX(-Math.PI / 2), m); mesh.position.set(W / 2 - 8, WATER_Y, H / 2); mesh.receiveShadow = true; this.scene.add(mesh);
  }
  // The ground continues outside the map, a little paler, so the world has no hard edge.
  land(s) {
    this.ground?.geometry.dispose(); if (this.ground) this.scene.remove(this.ground, this.outerTrees);
    const p = [], c = [], col = new T.Color(), rnd = random(7), trees = [];
    const kind = (x, z) => (x < -1 ? RIVER : s.ground[idx(clamp(x, 0, W - 1), clamp(z, 0, H - 1))]);
    const quad = (a, b, d, e) => { p.push(...a, ...b, ...d, ...a, ...d, ...e); for (let i = 0; i < 6; i++) c.push(col.r, col.g, col.b); };
    for (let z = -EDGE; z < H + EDGE; z++) for (let x = -2; x < W + EDGE; x++) {
      const g = kind(x, z), out = !inside(x, z); if (g !== LAND) continue;
      const north = z < riverTop(clamp(x, 0, W - 1)) + 2, r = rnd();
      if (north) col.set((z + 40) % 4 < 2 ? '#86bd55' : '#7bb44d'); else col.set(r < .5 ? '#a5b862' : '#9cb25b');
      col.offsetHSL(0, out ? -.12 : 0, (r - .5) * .025 + (out ? .05 : 0));
      quad([x, GROUND, z], [x, GROUND, z + 1], [x + 1, GROUND, z + 1], [x + 1, GROUND, z]);
      if (out && rnd() < (north ? .05 : .22)) trees.push([x + .5, z + .5]);
      col.set(north ? '#8a7750' : '#cbb27a');
      if (kind(x, z + 1) !== LAND) quad([x, GROUND, z + 1], [x, -.7, z + 1], [x + 1, -.7, z + 1], [x + 1, GROUND, z + 1]);
      if (kind(x, z - 1) !== LAND) quad([x + 1, GROUND, z], [x + 1, -.7, z], [x, -.7, z], [x, GROUND, z]);
      if (kind(x + 1, z) !== LAND) quad([x + 1, GROUND, z + 1], [x + 1, -.7, z + 1], [x + 1, -.7, z], [x + 1, GROUND, z]);
      if (kind(x - 1, z) !== LAND) quad([x, GROUND, z], [x, -.7, z], [x, -.7, z + 1], [x, GROUND, z + 1]);
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(p), 3)); g.setAttribute('color', new T.BufferAttribute(new Float32Array(c), 3)); g.computeVertexNormals();
    this.ground = new T.Mesh(g, this.groundMaterial ||= new T.MeshStandardMaterial({ vertexColors: true, roughness: 1 })); this.ground.receiveShadow = true;
    this.outerTrees = new T.InstancedMesh(this.meshes.trees[0].geometry, this.material, trees.length); this.outerTrees.frustumCulled = false;
    trees.forEach(([x, z], i) => this.outerTrees.setMatrixAt(i, this.at(x, 0, z, i, 1.05)));
    this.scene.add(this.ground, this.outerTrees); this.landOf = s.ground;
  }
  at(x, y, z, turn = 0, size = 1, tall = size) { return this.mat.compose(this.pos.set(x, y, z), this.rot.setFromAxisAngle(this.up, turn), this.scl.set(size, tall, size)); }

  // `fresh` skips the pop-up animation, for a game that was just opened.
  show(s, bank, fresh = false) {
    this.state = s; this.bank = bank;
    if (!this.landOf || this.landOf.some((v, i) => v !== s.ground[i])) this.land(s);
    const key = (i) => s.type[i] * 8 + s.level[i], now = performance.now();
    let changed = fresh || !this.keys;
    if (!this.keys || fresh) { this.keys = new Uint16Array(N); this.born.clear(); for (let i = 0; i < N; i++) this.keys[i] = key(i); }
    else for (let i = 0; i < N; i++) if (this.keys[i] !== key(i)) { this.keys[i] = key(i); if (!this.calm) this.born.set(i, now); changed = true; }
    if (changed) this.place(now);
    const cells = (mesh, list) => { list.forEach((i, n) => mesh.setMatrixAt(n, this.at(i % W + .5, 0, ((i / W) | 0) + .5))); mesh.count = list.length; mesh.instanceMatrix.needsUpdate = true; };
    const wet = []; for (let i = 0; i < N; i++) if (s.wet[i]) wet.push(i); cells(this.flood, wet);
    cells(this.danger, !S.built(s, 'barrier') && s.storm.at - s.tick <= S.STORM_WARNING ? S.floodReach(s, s.storm.strength) : []);
    for (const k of Object.keys(this.works)) this.works[k].forEach((m, b) => { const done = !!s.projects[k][b]; m.material = done ? this.material : this.ghost; m.castShadow = done; });
  }
  place(now) {
    const s = this.state, n = new Map(); this.turbines = []; this.roads = [];
    const put = (key, v, m) => { const list = this.meshes[key], mesh = list[v % list.length], c = n.get(mesh) || 0; mesh.setMatrixAt(c, m); n.set(mesh, c + 1); };
    const links = (x, z, ok) => FACING.filter(([a, b]) => inside(x + a, z + b) && ok(s.type[idx(x + a, z + b)]));
    const road = (t) => t === S.ROAD || t === S.BRIDGEHEAD;
    for (let i = 0; i < N; i++) {
      const t = s.type[i]; if (!t) continue;
      const x = i % W, z = (i / W) | 0, X = x + .5, Z = z + .5, v = hash(i), l = s.level[i];
      let size = 1; const born = this.born.get(i);
      if (born !== undefined) { const u = (now - born) / 420; if (u >= 1) this.born.delete(i); else size = .35 + .65 * (1 + 2.2 * (u - 1) ** 3 + 1.2 * (u - 1) ** 2); }
      const face = links(x, z, road)[0]?.[2] ?? 0;
      if (t === S.TREE) put('trees', v, this.at(X, 0, Z, v % 7, size));
      else if (t === S.ROAD) { this.roads.push(i); put('roadCenter', 0, this.at(X, 0, Z)); const to = links(x, z, road); for (const f of FACING) put(to.includes(f) ? 'roadArm' : 'roadEdge', 0, this.at(X, 0, Z, f[2])); }
      else if (t === S.HOUSE || t === S.WORK) put(l ? (t === S.HOUSE ? ['cottage', 'row', 'canal'] : ['shop', 'store', 'office'])[l - 1] : 'site', v, this.at(X, 0, Z, face, .98, size));
      else if (t === S.FIELD) put('field', bankOf(x, z) === NORTH ? ((x >> 1) + (z >> 1)) % 3 : 3 + (v % 2), this.at(X, 0, Z, 0, 1, size));
      else if (t === S.TURBINE) { put('tower', 0, this.at(X, 0, Z, 0, 1, size)); this.turbines.push([X, 1.8 * size, Z, v % 6]); }
      else if (t === S.PARK) put('park', v, this.at(X, 0, Z, 0, 1, size));
      else if (t === S.SCHOOL) put('school', 0, this.at(X, 0, Z, face, 1, size));
      else if (t === S.DIKE) { put('dikeCenter', 0, this.at(X, 0, Z, 0, 1, size)); for (const f of links(x, z, (q) => q === S.DIKE || q === S.BRIDGEHEAD)) put('dikeArm', 0, this.at(X, 0, Z, f[2], 1, size)); }
      else if (t === S.BRIDGEHEAD) put('head', 0, this.at(X, 0, Z));
    }
    for (const list of Object.values(this.meshes)) for (const m of list) { if (m === this.meshes.blades[0] || m === this.meshes.car[0] || m === this.meshes.boat[0]) continue; m.count = n.get(m) || 0; m.instanceMatrix.needsUpdate = true; }
  }
  drawPlan(tiles, okay) { const good = [], bad = []; tiles.forEach((i, n) => (okay[n] ? good : bad).push(i)); for (const [mesh, list] of [[this.plan, good], [this.planBad, bad]]) { list.forEach((i, n) => mesh.setMatrixAt(n, this.at(i % W + .5, 0, ((i / W) | 0) + .5, 0, mesh === this.planBad ? .6 : 1))); mesh.count = list.length; mesh.instanceMatrix.needsUpdate = true; } }
  mark(ring, tile) { ring.visible = tile !== null; if (tile !== null) ring.position.set(tile % W + .5, .09, ((tile / W) | 0) + .5); }
  point(tile) { this.pin.visible = true; this.pinAt = [tile % W + .5, ((tile / W) | 0) + .5]; this.pinUntil = performance.now() + 7000; }
  party() { if (this.calm) return; const c = new T.Color(), cols = ['#e0383e', '#f7c52f', '#1d6fb8', '#f08a24', '#ffffff', '#4fae5a']; this.bits = Array.from({ length: 160 }, (_, i) => { this.confetti.setColorAt(i, c.set(cols[i % 6])); return { x: this.view.x + (Math.random() - .5) * 12, y: 5 + Math.random() * 6, z: this.view.z + (Math.random() - .5) * 9, r: Math.random() * 6, v: .9 + Math.random() }; }); this.confetti.instanceColor.needsUpdate = true; this.confetti.visible = true; }

  // Camera: everything moves the goal, the view glides after it.
  move(dx, dz) { const g = this.goal, c = Math.cos(g.yaw), n = Math.sin(g.yaw); g.x = clamp(g.x + dx * c + dz * n, 1, W - 1); g.z = clamp(g.z - dx * n + dz * c, 1, H - 1); }
  zoom(f) { this.goal.dist = clamp(this.goal.dist * f, 8, 52); }
  turn(a, p = 0) { this.goal.yaw += a; this.goal.pitch = clamp(this.goal.pitch + p, .42, 1.35); }
  look(x, z, dist = this.goal.dist) { Object.assign(this.goal, { x: clamp(x, 1, W - 1), z: clamp(z, 1, H - 1), dist }); }
  ground3(px, py) {      // point on the ground under a screen position
    const r = this.canvas.getBoundingClientRect(), v = new T.Vector3(((px - r.left) / r.width) * 2 - 1, 1 - ((py - r.top) / r.height) * 2, .5).unproject(this.camera).sub(this.camera.position);
    if (v.y > -.001) return null; const k = -this.camera.position.y / v.y; return { x: this.camera.position.x + v.x * k, z: this.camera.position.z + v.z * k };
  }
  tile(px, py) { const p = this.ground3(px, py); if (!p) return null; const x = Math.floor(p.x), z = Math.floor(p.z); return inside(x, z) ? idx(x, z) : null; }
  screen(tile) { const v = new T.Vector3(tile % W + .5, 0, ((tile / W) | 0) + .5).project(this.camera), r = this.canvas.getBoundingClientRect(); return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height]; }

  frame(dt) {
    const now = performance.now(), s = this.state, v = this.view, g = this.goal, k = this.calm ? 1 : 1 - Math.exp(-dt * 12);
    for (const q of Object.keys(v)) v[q] += (g[q] - v[q]) * k;
    const flat = Math.cos(v.pitch) * v.dist; this.camera.position.set(v.x + Math.sin(v.yaw) * flat, Math.sin(v.pitch) * v.dist, v.z + Math.cos(v.yaw) * flat); this.camera.lookAt(v.x, 0, v.z); this.camera.updateMatrixWorld();
    const running = s && !s.paused && !this.calm, d = running ? dt : 0; if (!this.calm) this.time.value += dt; this.clock = (this.clock || 20) + d;
    // A day lasts four minutes; the night is short and never really dark.
    const phase = this.calm ? .25 : (this.clock / 240) % 1, dark = clamp((Math.cos((phase - .82) * Math.PI * 2) - .55) / .35, 0, 1), swing = (phase - .3) * 1.1;
    this.night.value = dark; this.sun.intensity = 2.9 - dark * 2.1; this.sky.intensity = 1.5 - dark * .55; this.sun.color.set('#fff0d0').lerp(this.cold ||= new T.Color('#9db8ff'), dark);
    (this.day ||= new T.Color('#bfe0ee')); this.scene.background.copy(this.day).lerp(this.dusk ||= new T.Color('#4d6799'), dark); this.scene.fog.color.copy(this.scene.background); this.scene.fog.near = v.dist + 16; this.scene.fog.far = v.dist + 58;
    const reach = clamp(v.dist * .85, 14, 34), cam = this.sun.shadow.camera; this.sun.target.position.set(v.x, 0, v.z); this.sun.target.updateMatrixWorld(); this.sun.position.set(v.x - 14 + swing * 14, 24, v.z + 12); if (cam.right !== reach) { cam.left = cam.bottom = -reach; cam.right = cam.top = reach; cam.near = 1; cam.far = 80; cam.updateProjectionMatrix(); }
    if (s) {
      if (this.born.size) this.place(now);
      const blades = this.meshes.blades[0]; this.turbines.forEach(([x, y, z, o], i) => { this.mat.makeRotationZ(this.clock * -1.5 + o).setPosition(x, y, z + .15); blades.setMatrixAt(i, this.mat); }); blades.count = this.turbines.length; blades.instanceMatrix.needsUpdate = true;
      this.traffic(d); this.sail(d);
    }
    if (this.pin.visible) { this.pin.position.set(this.pinAt[0], 1.5 + (this.calm ? 0 : Math.sin(now / 180) * .25), this.pinAt[1]); if (now > this.pinUntil) this.pin.visible = false; }
    if (this.confetti.visible) { let up = false; this.bits.forEach((b, i) => { b.y -= b.v * dt * 1.8; b.r += dt * 4; up ||= b.y > 0; this.mat.makeRotationFromEuler(new T.Euler(b.r, b.r * .7, 0)).setPosition(b.x + Math.sin(b.r) * .3, b.y, b.z); this.confetti.setMatrixAt(i, this.mat); }); this.confetti.instanceMatrix.needsUpdate = true; if (!up) this.confetti.visible = false; }
    this.renderer.render(this.scene, this.camera);
  }
  traffic(dt) {
    const s = this.state, mesh = this.meshes.car[0], people = s.city[0].people + s.city[1].people, want = Math.min(50, Math.floor(people / 14), Math.floor(this.roads.length / 3)), open = S.built(s, 'bridge'), tint = this.tint ||= ['#d8423b', '#f7f7f3', '#2f6fb0', '#f7c52f', '#5b6472'].map((c) => new T.Color(c));
    const isRoad = (x, z) => inside(x, z) && (s.type[idx(x, z)] === S.ROAD || s.type[idx(x, z)] === S.BRIDGEHEAD || (open && x === BRIDGE_X && z >= riverTop(x) && z < riverTop(x) + RIVER_WIDTH));
    const next = (c) => { const o = FACING.filter(([a, b]) => isRoad(c.x + a, c.z + b)), fwd = o.filter(([a, b]) => a !== -c.d[0] || b !== -c.d[1]), l = fwd.length ? fwd : o; return l.length ? l[Math.floor(Math.random() * l.length)] : null; };
    while (this.cars.length < want) { const i = this.roads[Math.floor(Math.random() * this.roads.length)], c = { x: i % W, z: (i / W) | 0, u: 0, d: [0, 0, 0], v: .9 + Math.random() * .5 }; c.d = next(c) || c.d; this.cars.push(c); }
    this.cars.length = Math.min(this.cars.length, want);
    let n = 0;
    for (const c of this.cars) {
      if (!isRoad(c.x, c.z)) { c.gone = true; continue; }
      c.u += dt * c.v; if (c.u >= 1) { if (isRoad(c.x + c.d[0], c.z + c.d[1])) { c.x += c.d[0]; c.z += c.d[1]; } c.u = 0; c.d = next(c) || [0, 0, 0]; if (!c.d[0] && !c.d[1]) c.gone = true; }
      const lane = .1, X = c.x + .5 + c.d[0] * c.u - c.d[1] * lane, Z = c.z + .5 + c.d[1] * c.u + c.d[0] * lane, top = riverTop(BRIDGE_X), y = c.x === BRIDGE_X && Z > top - 1 && Z < top + RIVER_WIDTH + 1 ? (Z < top || Z > top + RIVER_WIDTH ? .16 : .22) : .03;
      mesh.setMatrixAt(n, this.at(X, y, Z, c.d[2])); mesh.setColorAt(n, tint[n % 5]); n++;
    }
    this.cars = this.cars.filter((c) => !c.gone); mesh.count = n; mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
  sail(dt) {
    const mesh = this.meshes.boat[0], mid = (x) => { const a = clamp(Math.floor(x), 0, W - 1), b = Math.min(W - 1, a + 1), f = clamp(x - a, 0, 1); return riverTop(a) * (1 - f) + riverTop(b) * f; };
    this.boats.forEach((b, i) => { b.x += b.v * dt; if (b.x > W + 8) b.x = 7; if (b.x < 7) b.x = W + 8; const z = mid(b.x) + b.lane, slope = mid(b.x + .6) - mid(b.x - .6); mesh.setMatrixAt(i, this.at(b.x, WATER_Y + .05 + (this.calm ? 0 : Math.sin(this.time.value * 1.4 + i) * .02), z, Math.atan2(b.v > 0 ? 1.2 : -1.2, b.v > 0 ? slope : -slope))); });
    mesh.count = this.boats.length; mesh.instanceMatrix.needsUpdate = true;
  }
}
