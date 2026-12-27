/* Deterministic game rules. No DOM access, so it also runs in Node for tests and rewinding. */
(function (root) {
  const H = 720, CELL = 4, STEP_UP = 8, TALL = 24, MAX_FALL = 150;
  const GRAVITY = 0.12, BOUNCE = 5.2, WALK = 0.6, SPAWN_EVERY = 75, WATER = 655;
  const PLANKS = 16;
  const SKILLS = ['climber', 'floater', 'blocker', 'builder', 'tunneler', 'digger', 'planter'];

  function rng(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function boxDistance(px, py, [, x0, y0, x1, y1, r]) {
    const dx = Math.abs(px - (x0 + x1) / 2) - (x1 - x0) / 2 + r;
    const dy = Math.abs(py - (y0 + y1) / 2) - (y1 - y0) / 2 + r;
    return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - r;
  }

  /* Exact signed distance to a closed outline [[x,y],...]. */
  function outlineDistance(px, py, pts) {
    let best = Infinity, inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[j], ex = bx - ax, ey = by - ay, wx = px - ax, wy = py - ay;
      const t = Math.min(1, Math.max(0, (wx * ex + wy * ey) / (ex * ex + ey * ey || 1)));
      const dx = wx - ex * t, dy = wy - ey * t;
      best = Math.min(best, dx * dx + dy * dy);
      if ((ay > py) !== (by > py) && px < (ex * (py - ay)) / ey + ax) inside = !inside;
    }
    return inside ? -Math.sqrt(best) : Math.sqrt(best);
  }

  /* Signed distance grid (negative = solid), with gentle bumps so nothing looks ruler-straight. */
  function buildField(shapes, width, wobble) {
    const cols = Math.ceil(width / CELL) + 2, rows = H / CELL + 2;
    const data = new Float32Array(cols * rows).fill(999);
    if (shapes.length) {
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const x = c * CELL, y = r * CELL;
        let d = 999;
        for (const s of shapes) d = Math.min(d, s[0] === 'p' ? outlineDistance(x, y, s[1]) : boxDistance(x, y, s));
        d += wobble * (Math.sin(x * 0.021 + y * 0.013) * 1.6 + Math.sin(x * 0.057 - y * 0.041 + 2) * 0.9 + Math.sin(y * 0.09 + x * 0.004) * 0.6);
        data[r * cols + c] = d;
      }
    }
    return { cols, rows, data, empty: !shapes.length };
  }
  function sample(f, x, y) {
    if (f.empty) return 999;
    const gx = Math.min(Math.max(x / CELL, 0), f.cols - 1.001), gy = Math.min(Math.max(y / CELL, 0), f.rows - 1.001);
    const c = gx | 0, r = gy | 0, fx = gx - c, fy = gy - r, i = r * f.cols + c, d = f.data;
    return (d[i] * (1 - fx) + d[i + 1] * fx) * (1 - fy) + (d[i + f.cols] * (1 - fx) + d[i + f.cols + 1] * fx) * fy;
  }

  const cache = new Map();
  function prepare(level) {
    let p = cache.get(level);
    if (p) return p;
    const W = level.width, soil = buildField(level.soil, W, 1), rock = buildField(level.rock, W, 0.6);
    const mask = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (sample(rock, x, y) < 0) mask[y * W + x] = 2;
      else if (sample(soil, x, y) < 0) mask[y * W + x] = 1;
    }
    p = { soil, rock, mask };
    cache.set(level, p);
    return p;
  }

  class Sim {
    constructor(level) {
      this.level = level;
      this.W = level.width;
      this.mask = prepare(level).mask.slice();
      this.tick = 0;
      this.walkers = [];
      this.spawned = 0;
      this.home = 0;
      this.lost = 0;
      this.stock = { ...level.skills };
      this.mushrooms = [];
      this.ops = [];
      this.events = [];
      this.log = [];
      const g = this.surfaceBelow(level.home.x, level.home.y - 40);
      this.door = { x: level.home.x, y: g };
    }
    surfaceBelow(x, y) { while (y < H && !this.solid(x, y)) y++; return y; }
    at(x, y) {
      x |= 0; y |= 0;
      if (x < 3 || x >= this.W - 3) return 2;
      return y < 0 || y >= H ? 0 : this.mask[y * this.W + x];
    }
    solid(x, y) { return this.at(x, y) !== 0; }
    emit(type, x, y, extra) { this.events.push({ type, x, y, ...extra }); }

    carve(cx, cy, rx, ry, floor) {
      for (let y = Math.max(0, Math.ceil(cy - ry)); y < Math.min(floor, cy + ry, H); y++) {
        const half = rx * Math.sqrt(Math.max(0, 1 - ((y - cy) / ry) ** 2));
        for (let x = Math.max(0, Math.ceil(cx - half)); x <= Math.min(this.W - 1, cx + half); x++) {
          const i = y * this.W + x;
          if (this.mask[i] === 1) this.mask[i] = 0;
        }
      }
      this.ops.push({ type: 'carve', cx, cy, rx, ry, floor });
    }
    plank(x, y, dir) {
      const x0 = Math.round(dir > 0 ? x - 2 : x - 12);
      for (let py = y - 3; py < y; py++) for (let px = Math.max(0, x0); px < Math.min(this.W, x0 + 14); px++) {
        const i = py * this.W + px;
        if (!this.mask[i]) this.mask[i] = 1;
      }
      this.ops.push({ type: 'plank', x: x0, y: y - 3, dir });
    }

    canAssign(w, skill) {
      if (!w || w.gone || w.state === 'home') return false;
      if (skill === 'blocker' && w.state === 'block') return true;
      if (!this.stock[skill]) return false;
      if (skill === 'climber') return !w.climber;
      if (skill === 'floater') return !w.floater;
      const grounded = ['walk', 'build', 'bore', 'dig', 'block'].includes(w.state);
      if (!grounded) return false;
      if (skill === 'builder') return w.state !== 'build' || w.planks < 6;
      if (skill === 'tunneler') return w.state !== 'bore' && !w.armed;
      if (skill === 'digger') return w.state !== 'dig' && this.at(w.x, w.y + 1) === 1;
      if (skill === 'planter') return !this.mushrooms.some((m) => Math.abs(m.x - w.x) < 26 && Math.abs(m.y - w.y) < 20);
      return true;
    }
    assign(id, skill) {
      const w = this.walkers[id];
      if (!this.canAssign(w, skill)) return false;
      this.log.push({ tick: this.tick, id, skill });
      if (skill === 'blocker' && w.state === 'block') {
        w.state = 'walk';
        this.emit('release', w.x, w.y);
        return true;
      }
      this.stock[skill]--;
      if (skill === 'climber') w.climber = true;
      else if (skill === 'floater') w.floater = true;
      else if (skill === 'blocker') w.state = 'block';
      else if (skill === 'builder') { w.state = 'build'; w.planks = PLANKS; w.timer = 10; }
      else if (skill === 'tunneler') { w.armed = true; if (w.state !== 'walk') w.state = 'walk'; }
      else if (skill === 'digger') { w.state = 'dig'; w.timer = 0; }
      else if (skill === 'planter') {
        const m = { x: w.x, y: w.y, born: this.tick, hit: -99 };
        this.mushrooms.push(m);
        this.emit('plant', w.x, w.y);
        this.bounce(w, m); /* The planter always takes the first jump. */
      }
      this.emit('assign', w.x, w.y, { skill });
      return true;
    }

    fallStart(w, vx) { w.state = 'fall'; w.vy = 0; w.vx = vx || 0; w.apex = w.y; }
    die(w, type) { w.gone = true; this.lost++; this.emit(type, w.x, w.y, { hue: w.hue }); }

    step() {
      this.tick++;
      const L = this.level;
      if (this.spawned < L.count && this.tick >= 90 && (this.tick - 90) % SPAWN_EVERY === 0) {
        const id = this.spawned++;
        this.walkers.push({ id, x: L.spawn.x, y: L.spawn.y, dir: 1, state: 'fall', vx: 0, vy: 0, apex: L.spawn.y, hue: id % 5, age: 0, timer: 0, soft: true });
        this.emit('spawn', L.spawn.x, L.spawn.y);
      }
      for (const w of this.walkers) if (!w.gone) this.update(w);
    }

    update(w) {
      w.age++;
      if (w.state === 'home') {
        if (++w.timer > 40) { w.gone = true; this.home++; this.emit('home', w.x, w.y, { hue: w.hue }); }
        return;
      }
      if (w.y > WATER + 6) return this.die(w, 'splash');
      for (const d of L_drafts(this.level)) {
        if (w.x > d.x && w.x < d.x + d.w && w.y > d.y - d.h && w.y < d.y + 14) return this.die(w, 'snuffed');
      }
      if (w.state === 'fall') return this.fall(w);
      if (w.state !== 'climb' && !this.solid(w.x, w.y)) {
        let d = 0;
        while (d <= STEP_UP && !this.solid(w.x, w.y + d)) d++;
        if (d > STEP_UP) return this.fallStart(w);
        w.y += d;
      }
      this[w.state](w);
      if (w.state === 'walk') this.touch(w);
    }

    touch(w) {
      if (Math.abs(w.x - this.door.x) < 6 && Math.abs(w.y - this.door.y) < 16) {
        w.state = 'home'; w.timer = 0;
        this.emit('door', w.x, w.y);
        return;
      }
      const m = this.mushrooms.find((s) => Math.abs(s.x - w.x) < 5 && Math.abs(s.y - w.y) < 14);
      if (m) this.bounce(w, m);
    }
    bounce(w, m) {
      this.fallStart(w, w.dir * 1.4);
      w.vy = -BOUNCE; w.y -= 2;
      m.hit = this.tick;
      this.emit('bounce', m.x, m.y);
    }

    fall(w) {
      if (w.vx) {
        const nx = w.x + w.vx;
        if (!this.solid(nx + w.dir * 3, w.y - 3) && !this.solid(nx + w.dir * 3, w.y - 14)) w.x = nx;
        else if (w.vy > 0.5) {
          if (w.climber) { w.state = 'climb'; w.vx = 0; return; }
          w.dir = -w.dir; w.vx = -w.vx * 0.4;
        }
      }
      w.vy = Math.min(w.vy + GRAVITY, (w.floater || w.soft) && w.vy > 0 ? (w.soft ? 2 : 0.9) : 3.4);
      const n = Math.max(1, Math.ceil(Math.abs(w.vy)));
      for (let i = 0; i < n; i++) {
        w.y += w.vy / n;
        w.apex = Math.min(w.apex, w.y);
        if (w.vy < 0 && this.solid(w.x, w.y - TALL)) { w.vy = 0; break; }
        if (w.vy <= 0) continue;
        const m = this.mushrooms.find((s) => Math.abs(s.x - w.x) < 15 && w.y > s.y - 12 && w.y < s.y + 6);
        if (m && w.y - w.apex > 20) return this.bounce(w, m);
        if (this.solid(w.x, w.y)) {
          w.y = Math.floor(w.y);
          while (this.solid(w.x, w.y - 1)) w.y--;
          if (w.y - w.apex > MAX_FALL && !w.floater && !w.soft) return this.die(w, 'crash');
          w.state = 'walk'; w.vx = 0; w.soft = false;
          this.emit('land', w.x, w.y, { hard: w.y - w.apex });
          return;
        }
      }
    }

    walk(w) {
      for (const b of this.walkers) {
        if (b.state === 'block' && !b.gone && Math.abs(b.y - w.y) < 22) {
          const dx = b.x - w.x;
          if (Math.abs(dx) < 13 && dx * w.dir > 0) w.dir = -w.dir;
        }
      }
      const nx = w.x + w.dir * WALK;
      if (nx < 5 || nx > this.W - 5) { w.dir = -w.dir; return; }
      let k = 0;
      while (k <= STEP_UP && this.solid(nx, w.y - 1 - k)) k++;
      if (k > STEP_UP) {
        if (w.armed && this.at(nx + w.dir * 2, w.y - 10) === 1) { w.armed = false; w.state = 'bore'; w.timer = 0; w.idle = 0; return; }
        if (w.climber) { w.state = 'climb'; return; }
        w.dir = -w.dir;
        return;
      }
      w.x = nx;
      if (k) w.y -= k;
      else {
        let d = 0;
        while (d <= STEP_UP && !this.solid(w.x, w.y + d)) d++;
        if (d > STEP_UP) { w.x += w.dir * 2; this.fallStart(w); } else w.y += d;
      }
    }

    climb(w) {
      /* Hug the wall: follow small bulges and hollows instead of getting stuck on them. */
      for (let i = 0; i < 4 && this.solid(w.x, w.y - 5); i++) w.x -= w.dir;
      if (!this.solid(w.x + w.dir * 2, w.y - 5) && this.solid(w.x + w.dir * 9, w.y - 5)) w.x += w.dir;
      if (w.y < TALL + 4 || this.solid(w.x - w.dir * 4, w.y - TALL)) { w.x -= w.dir * 3; w.dir = -w.dir; return this.fallStart(w); }
      w.y -= 0.45;
      for (let d = 2; d <= 10; d += 2) if (this.solid(w.x + w.dir * d, w.y - STEP_UP - 1)) return;
      w.x += w.dir * 5;
      w.y = Math.ceil(w.y);
      while (this.solid(w.x, w.y - 1)) w.y--;
      w.state = 'walk';
    }

    build(w) {
      if (++w.timer < 26) return;
      w.timer = 0;
      if (this.solid(w.x + w.dir * 4, w.y - 12) || this.solid(w.x + w.dir * 4, w.y - TALL)) {
        w.state = 'walk';
        return;
      }
      this.plank(w.x, w.y, w.dir);
      this.emit('plank', w.x + w.dir * 6, w.y, { left: w.planks });
      w.x += w.dir * 8; w.y -= 3;
      if (--w.planks <= 0) w.state = 'walk';
    }

    bore(w) {
      if (++w.timer % 4) return;
      const ahead = [8, 14, 23].map((d) => this.at(w.x + w.dir * d, w.y - 10));
      if (ahead[0] === 2 || ahead[1] === 2) { w.state = 'walk'; w.dir = -w.dir; this.emit('clang', w.x + w.dir * 10, w.y - 10); return; }
      w.idle = ahead.includes(1) ? 0 : w.idle + 1;
      if (w.idle > 10) { w.state = 'walk'; return; }
      this.carve(w.x + w.dir * 5, w.y - 13, 13, 15, w.y);
      w.x += w.dir;
      if (w.timer % 12 === 0) this.emit('dig', w.x + w.dir * 14, w.y - 10);
    }

    dig(w) {
      if (++w.timer % 4) return;
      const under = [-6, 0, 6].map((d) => this.at(w.x + d, w.y));
      if (under.includes(2)) { w.state = 'walk'; this.emit('clang', w.x, w.y); return; }
      if (!under.includes(1)) return this.fallStart(w);
      w.y = Math.floor(w.y) + 1;
      this.carve(w.x, w.y - 8, 14, 16, w.y);
      if (w.timer % 12 === 0) this.emit('dig', w.x, w.y);
    }

    block() {}

    get active() { return this.walkers.filter((w) => !w.gone).length; }
    get finished() { return this.spawned === this.level.count && this.active === 0; }
    get won() { return this.home >= this.level.need; }

    /* Replays the log up to an earlier tick; works because every step is deterministic. */
    static rewind(sim, tick) {
      const s = new Sim(sim.level), log = sim.log.filter((e) => e.tick < tick);
      let i = 0;
      while (s.tick < tick) {
        while (i < log.length && log[i].tick === s.tick) { s.assign(log[i].id, log[i].skill); i++; }
        s.step();
      }
      s.events.length = 0;
      return s;
    }
  }
  function L_drafts(level) { return level.drafts || []; }

  root.LS = root.LS || {};
  Object.assign(root.LS, { Sim, SKILLS, H, WATER, TALL, prepare, sample, rng });
})(globalThis);
