/* Scene painting: Dutch night backdrop, lantern folk, dynamic light and particles. */
(function (root) {
  const LS = root.LS, TAU = Math.PI * 2, make = LS.makeCanvas;
  const THEMES = {
    dusk: { sky: ['#1c1f4b', '#6a3f78', '#e08a6b'], hills: ['#574271', '#3d3260', '#262549'], ambient: '#8f86b4', soil: [[142, 96, 78], [70, 44, 62]], rock: [[112, 112, 138], [58, 58, 86]], grass: [104, 148, 92], flowers: ['#ff9d8a', '#ffd3e0', '#b7a4ff'], moon: [0.78, 0.3, '#ffe2b8'] },
    moon: { sky: ['#0b1236', '#223a73', '#5f86ab'], hills: ['#34537f', '#243b66', '#16264a'], ambient: '#7b8dc4', soil: [[122, 94, 92], [50, 42, 70]], rock: [[104, 116, 146], [50, 58, 88]], grass: [84, 142, 124], flowers: ['#cfe4ff', '#ffd9a0', '#b3a7ff'], moon: [0.72, 0.22, '#f3f6ff'] },
    mist: { sky: ['#1a2f45', '#46707c', '#b7c3a4'], hills: ['#56808a', '#385c69', '#203b49'], ambient: '#8aa3ac', soil: [[134, 104, 74], [62, 52, 56]], rock: [[104, 122, 128], [52, 66, 76]], grass: [128, 156, 84], flowers: ['#fff0b5', '#ffb48a', '#e6f2ff'], moon: [0.3, 0.26, '#fff6d8'] },
    aurora: { sky: ['#0a0f2e', '#1b3158', '#3c6a78'], hills: ['#2b5068', '#1e3a54', '#12243b'], ambient: '#7a90b8', soil: [[112, 88, 104], [48, 38, 72]], rock: [[98, 112, 148], [46, 54, 90]], grass: [78, 152, 132], flowers: ['#9ff0dc', '#ffc4ec', '#ffe6a3'], moon: [0.16, 0.2, '#e4f4ff'], aurora: true },
  };
  /* Paper colours: light centre, body, shaded edge */
  const PAPER = [['#fff3c4', '#ffb347', '#c9551f'], ['#ffe6d6', '#ff8467', '#b23a45'], ['#fff6d9', '#f6d25a', '#b9791c'], ['#ffe4f1', '#f58db4', '#99437c'], ['#ecffe2', '#a5d977', '#4c8a4e']];
  const GLOW = ['255,170,80', '255,130,100', '255,215,110', '255,150,190', '185,235,135'];

  /* The light map is multiplied over everything, so the backdrop is brightened beforehand to keep its own colours. */
  const parse = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  for (const t of Object.values(THEMES)) {
    const amb = parse(t.ambient), lift = (hex) => `rgb(${parse(hex).map((v, i) => Math.min(255, Math.round((v * 235) / amb[i]))).join()})`;
    t.sky = t.sky.map(lift); t.hills = t.hills.map(lift);
  }

  const lightCache = {};
  function glow(rgb) {
    if (lightCache[rgb]) return lightCache[rgb];
    const c = make(128, 128), x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, `rgba(${rgb},1)`); g.addColorStop(0.25, `rgba(${rgb},.55)`); g.addColorStop(0.6, `rgba(${rgb},.14)`); g.addColorStop(1, `rgba(${rgb},0)`);
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    return (lightCache[rgb] = c);
  }

  const bodies = PAPER.map(([hot, mid, edge]) => {
    const c = make(160, 160), x = c.getContext('2d');
    x.scale(8, 8); x.translate(10, 10);
    const g = x.createRadialGradient(0, 1, 0.5, 0, 0, 8.4);
    g.addColorStop(0, hot); g.addColorStop(0.45, mid); g.addColorStop(1, edge);
    x.fillStyle = g; x.beginPath(); x.ellipse(0, 0, 8, 7.4, 0, 0, TAU); x.fill();
    x.save(); x.clip(); x.lineWidth = 0.35;
    for (let i = -3; i <= 3; i++) {
      x.strokeStyle = 'rgba(110,40,20,.32)'; x.beginPath(); x.ellipse(0, i * 2.1 - 1.2, 8.4, 1.3, 0, 0, Math.PI); x.stroke();
      x.strokeStyle = 'rgba(255,255,255,.25)'; x.beginPath(); x.ellipse(0, i * 2.1 - 0.8, 8.4, 1.3, 0, 0, Math.PI); x.stroke();
    }
    x.restore();
    x.fillStyle = '#3b2230';
    x.beginPath(); x.roundRect(-4, -8.6, 8, 2.1, 0.9); x.fill();
    x.beginPath(); x.roundRect(-3.6, 6.3, 7.2, 1.7, 0.8); x.fill();
    return c;
  });

  class Renderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d', { alpha: false });
      this.light = make(8, 8);
      this.lctx = this.light.getContext('2d');
      this.cam = { x: 0, y: 0, scale: 1, zoom: 1 };
      this.parts = [];
      this.time = 0;
      this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
      this.resize();
    }
    resize() {
      const r = this.canvas.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
      this.cssW = Math.max(1, r.width); this.cssH = Math.max(1, r.height); this.dpr = dpr;
      this.canvas.width = Math.round(this.cssW * dpr); this.canvas.height = Math.round(this.cssH * dpr);
      this.light.width = Math.ceil(this.canvas.width / 5); this.light.height = Math.ceil(this.canvas.height / 5);
      this.sky = null;
      this.clampCamera();
    }
    load(level) {
      this.level = level;
      this.theme = THEMES[level.theme];
      this.terrain = new LS.Terrain(level, this.theme);
      this.sky = null;
      this.parts = [];
      const r = LS.rng(99);
      this.flies = Array.from({ length: Math.round(level.width / 70) }, () => ({ x: r() * level.width, y: 120 + r() * 480, p: r() * 9, s: 0.4 + r() }));
      this.clampCamera();
      this.centre(level.spawn.x);
    }
    clampCamera() {
      if (!this.level) return;
      const c = this.cam;
      c.scale = Math.max(this.cssH / LS.H, this.cssW / this.level.width) * c.zoom;
      c.x = Math.min(Math.max(0, c.x), Math.max(0, this.level.width - this.cssW / c.scale));
      c.y = Math.min(Math.max(0, c.y), Math.max(0, LS.H - this.cssH / c.scale));
    }
    centre(x, y) {
      this.cam.x = x - this.cssW / this.cam.scale / 2;
      if (y !== undefined) this.cam.y = y - this.cssH / this.cam.scale / 2;
      this.clampCamera();
    }
    zoomBy(factor, cx = this.cssW / 2, cy = this.cssH / 2) {
      const p = this.toWorld(cx, cy);
      this.cam.zoom = Math.min(3, Math.max(1, this.cam.zoom * factor));
      this.clampCamera();
      this.cam.x = p.x - cx / this.cam.scale; this.cam.y = p.y - cy / this.cam.scale;
      this.clampCamera();
    }
    toWorld(cx, cy) { return { x: cx / this.cam.scale + this.cam.x, y: cy / this.cam.scale + this.cam.y }; }

    /* ---------- particles ---------- */
    burst(x, y, n, o) {
      if (this.calm) n = Math.ceil(n / 4);
      for (let i = 0; i < n; i++) {
        const a = o.angle !== undefined ? o.angle + (Math.random() - 0.5) * (o.spread || 1) : Math.random() * TAU, v = o.speed * (0.4 + Math.random() * 0.8);
        this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: o.gravity ?? 0.05, life: 0, max: o.life * (0.6 + Math.random() * 0.6), size: o.size * (0.6 + Math.random() * 0.7), color: o.color, add: o.add, grow: o.grow || 0 });
      }
    }
    react(e) {
      const up = -Math.PI / 2;
      if (e.type === 'dig') this.burst(e.x, e.y, 5, { speed: 1.3, angle: up, spread: 2.6, life: 34, size: 1.7, color: '150,104,84', gravity: 0.09 });
      if (e.type === 'clang') this.burst(e.x, e.y, 12, { speed: 1.8, life: 22, size: 1.1, color: '255,226,150', add: true });
      if (e.type === 'plank') this.burst(e.x, e.y, 3, { speed: 0.6, angle: up, spread: 2, life: 22, size: 1, color: '230,180,110' });
      if (e.type === 'splash') this.burst(e.x, e.y - 4, 22, { speed: 2.6, angle: up, spread: 1.3, life: 44, size: 1.7, color: '170,220,240', gravity: 0.1 });
      if (['splash', 'crash', 'snuffed'].includes(e.type)) this.burst(e.x, e.y - 14, 12, { speed: 0.5, angle: up, spread: 1, life: 90, size: 4, color: '190,195,220', gravity: -0.008, grow: 0.07 });
      if (e.type === 'crash') this.burst(e.x, e.y - 6, 14, { speed: 1.9, angle: up, spread: 2.6, life: 38, size: 1.6, color: GLOW[e.hue], add: true });
      if (e.type === 'bounce' || e.type === 'plant') this.burst(e.x, e.y - 12, 12, { speed: 1.2, angle: up, spread: 2.4, life: 50, size: 1.4, color: '130,255,225', add: true, gravity: 0.01 });
      if (e.type === 'home') this.burst(e.x, e.y - 16, 18, { speed: 1.2, life: 60, size: 1.6, color: GLOW[e.hue], add: true, gravity: -0.015 });
      if (e.type === 'assign') this.burst(e.x, e.y - 12, 8, { speed: 1, life: 26, size: 1.2, color: '255,240,200', add: true, gravity: 0 });
      if (e.type === 'land' && e.hard > 30) this.burst(e.x, e.y, 5, { speed: 0.8, angle: up, spread: 3, life: 24, size: 2, color: '170,150,150', gravity: 0 });
    }

    /* ---------- backdrop ---------- */
    paintSky() {
      const w = this.canvas.width, h = this.canvas.height, t = this.theme, c = (this.sky = make(w, h)), x = c.getContext('2d'), r = LS.rng(5);
      const g = x.createLinearGradient(0, 0, 0, h * 0.95);
      g.addColorStop(0, t.sky[0]); g.addColorStop(0.55, t.sky[1]); g.addColorStop(1, t.sky[2]);
      x.fillStyle = g; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 190; i++) {
        const y = Math.pow(r(), 1.7) * h * 0.65;
        x.fillStyle = `rgba(255,250,235,${(0.25 + r() * 0.7) * (1 - y / (h * 0.7))})`;
        x.beginPath(); x.arc(r() * w, y, (0.35 + r() * r() * 1.3) * this.dpr, 0, TAU); x.fill();
      }
      const [mx, my, color] = t.moon, R = h * 0.062;
      x.globalAlpha = 0.5; x.drawImage(glow('255,240,210'), w * mx - R * 6, h * my - R * 6, R * 12, R * 12); x.globalAlpha = 1;
      x.fillStyle = color; x.beginPath(); x.arc(w * mx, h * my, R, 0, TAU); x.fill();
      x.save(); x.clip(); x.fillStyle = 'rgba(130,120,150,.2)';
      for (const [a, b, s] of [[-0.35, -0.2, 0.3], [0.3, 0.25, 0.4], [-0.1, 0.5, 0.2], [0.42, -0.4, 0.17]]) { x.beginPath(); x.arc(w * mx + a * R, h * my + b * R, s * R, 0, TAU); x.fill(); }
      x.restore();
    }
    drawAurora(c, w, h) {
      c.save(); c.globalCompositeOperation = 'lighter';
      const t = this.calm ? 0 : this.time * 0.004;
      for (let band = 0; band < 2; band++) for (let i = 0; i <= 46; i++) {
        const u = i / 46, x = u * w * 1.1 - w * 0.05, y = h * (0.2 + band * 0.1) + Math.sin(u * 7 + t + band * 2) * h * 0.05;
        c.globalAlpha = 0.1 + 0.07 * Math.sin(u * 19 + t * 2.3 + band);
        c.drawImage(glow(band ? '150,120,255' : '90,255,190'), x - w * 0.035, y - h * 0.17, w * 0.07, h * 0.36);
      }
      c.restore();
    }
    /* Parallax silhouettes: polder horizon with mills, a church and pollard willows. */
    drawHills(c, w, h) {
      const s = h / 720;
      this.theme.hills.forEach((color, layer) => {
        const shift = this.cam.x * [0.06, 0.14, 0.26][layer], base = [448, 520, 596][layer], amp = [16, 20, 26][layer];
        const ground = (x) => base + Math.sin(x * 0.0042 + layer * 2.1) * amp + Math.sin(x * 0.011 + layer) * amp * 0.3;
        c.fillStyle = color;
        c.beginPath(); c.moveTo(0, h);
        for (let px = 0; px <= w + 12; px += 12) c.lineTo(px, ground(px / s + shift) * s);
        c.lineTo(w, h); c.fill();
        const step = [430, 340, 210][layer], first = Math.floor(shift / step) - 1, last = Math.ceil((shift + w / s) / step) + 1;
        for (let i = first; i <= last; i++) {
          const x = i * step + Math.sin(i * 12.9) * step * 0.3, y = ground(x);
          c.save(); c.translate((x - shift) * s, (y + 4) * s); c.scale(s, s);
          if (layer === 0) (i & 1 ? this.church : this.mill).call(this, c, 0.72, i);
          else if (layer === 1 && i % 3 === 0) this.mill(c, 1.15, i);
          else this.willow(c, layer === 1 ? 0.7 : 1.15, i);
          c.restore();
        }
        const fog = c.createLinearGradient(0, (base - 60) * s, 0, (base + 110) * s);
        fog.addColorStop(0, 'rgba(255,235,220,0)'); fog.addColorStop(1, `rgba(${layer === 0 ? '255,214,190' : '170,185,220'},.17)`);
        c.fillStyle = fog; c.fillRect(0, (base - 60) * s, w, h);
      });
    }
    mill(c, k, seed) {
      c.scale(k, k);
      c.beginPath(); c.moveTo(-15, 0); c.lineTo(-9, -58); c.quadraticCurveTo(0, -72, 9, -58); c.lineTo(15, 0); c.fill();
      c.fillRect(-20, -23, 40, 3);
      const color = c.fillStyle;
      c.fillStyle = 'rgba(255,205,120,.75)'; c.fillRect(-2.5, -41, 5, 6); c.fillStyle = color;
      c.save(); c.translate(0, -58); c.rotate((this.calm ? 0 : this.time * 0.004) + seed);
      for (let i = 0; i < 4; i++) { c.rotate(TAU / 4); c.fillRect(-1, 0, 2, 50); c.globalAlpha = 0.75; c.fillRect(1, 9, 8, 40); c.globalAlpha = 1; }
      c.restore();
    }
    church(c, k) {
      c.scale(k, k);
      c.fillRect(-9, -62, 18, 62); c.beginPath(); c.moveTo(-11, -62); c.lineTo(0, -112); c.lineTo(11, -62); c.fill();
      c.beginPath(); c.moveTo(9, 0); c.lineTo(9, -28); c.lineTo(20, -42); c.lineTo(54, -42); c.lineTo(62, -28); c.lineTo(62, 0); c.fill();
      for (let i = 0; i < 4; i++) { const x = -62 + i * 13, t = -20 - ((i * 7) % 9); c.fillRect(x, t, 13, -t); c.beginPath(); c.moveTo(x, t); c.lineTo(x + 6.5, t - 10); c.lineTo(x + 13, t); c.fill(); }
      const color = c.fillStyle; c.fillStyle = 'rgba(255,205,120,.7)';
      for (const x of [-57, -44, -31, 20, 33, 46]) c.fillRect(x, -15, 3.5, 5);
      c.fillStyle = color;
    }
    willow(c, k, seed) {
      c.scale(k, k);
      c.beginPath(); c.moveTo(-5, 2); c.quadraticCurveTo(-3, -18, -6, -34); c.lineTo(7, -34); c.quadraticCurveTo(3, -16, 6, 2); c.fill();
      c.beginPath(); c.ellipse(0, -36, 9, 6, 0, 0, TAU); c.fill();
      c.strokeStyle = c.fillStyle; c.lineWidth = 1.5; c.lineCap = 'round';
      const sway = this.calm ? 0 : Math.sin(this.time * 0.012 + seed) * 2;
      c.beginPath();
      for (let i = -5; i <= 5; i++) { c.moveTo(i * 1.3, -38); c.quadraticCurveTo(i * 3, -56, i * 6 + sway, -66 + Math.abs(i) * 4 + ((seed * i * 7) % 5)); }
      c.stroke();
    }

    drawWater(c, W) {
      const t = this.calm ? 0 : this.time * 0.03, top = LS.WATER;
      const g = c.createLinearGradient(0, top - 6, 0, 720);
      g.addColorStop(0, 'rgba(92,150,184,.95)'); g.addColorStop(0.3, 'rgba(38,74,118,.97)'); g.addColorStop(1, 'rgb(14,26,60)');
      c.fillStyle = g; c.beginPath(); c.moveTo(0, 720);
      for (let x = 0; x <= W; x += 8) c.lineTo(x, top + Math.sin(x * 0.05 + t) * 2 + Math.sin(x * 0.021 - t * 0.7) * 2);
      c.lineTo(W, 720); c.fill();
      c.lineWidth = 1.2; c.lineCap = 'round';
      for (let i = 0; i < W / 26; i++) {
        const x = (i * 71.3 + t * 5) % W, y = top + 8 + ((i * 37) % 50);
        c.strokeStyle = `rgba(200,232,255,${0.1 + 0.16 * Math.abs(Math.sin(t * 0.5 + i))})`;
        c.beginPath(); c.moveTo(x, y); c.lineTo(x + 8 + (i % 4) * 5, y); c.stroke();
      }
    }

    /* ---------- objects ---------- */
    drawBalloon(c, s) {
      const bob = this.calm ? 0 : Math.sin(this.time * 0.02) * 3;
      c.save(); c.translate(s.x, s.y - 26 + bob);
      c.strokeStyle = '#4a3040'; c.lineWidth = 1;
      c.beginPath(); for (const x of [-15, -5, 5, 15]) { c.moveTo(x * 1.9, -34); c.lineTo(x, 0); } c.stroke();
      const cols = ['#d8574a', '#f3c766', '#3f8f94', '#f0e2c6', '#3f8f94', '#f3c766', '#d8574a'];
      c.save(); c.beginPath(); c.moveTo(-28, -32); c.bezierCurveTo(-76, -78, -50, -138, 0, -138); c.bezierCurveTo(50, -138, 76, -78, 28, -32); c.quadraticCurveTo(0, -25, -28, -32); c.clip();
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * 2 - 1, b = ((i + 1) / 7) * 2 - 1;
        c.fillStyle = cols[i]; c.beginPath(); c.moveTo(a * 12, -140); c.quadraticCurveTo(Math.sin(a * 1.5) * 84, -92, a * 28, -22); c.lineTo(b * 28, -22); c.quadraticCurveTo(Math.sin(b * 1.5) * 84, -92, b * 12, -140); c.fill();
      }
      const g = c.createRadialGradient(-14, -58, 6, 0, -82, 74);
      g.addColorStop(0, 'rgba(255,240,180,.55)'); g.addColorStop(0.5, 'rgba(255,200,120,.08)'); g.addColorStop(1, 'rgba(40,10,50,.5)');
      c.fillStyle = g; c.fillRect(-80, -140, 160, 120); c.restore();
      c.fillStyle = '#8f5d38'; c.beginPath(); c.moveTo(-17, 0); c.lineTo(17, 0); c.lineTo(13, 21); c.lineTo(-13, 21); c.fill();
      c.strokeStyle = 'rgba(50,25,20,.55)'; c.lineWidth = 0.9;
      c.beginPath(); for (let i = 1; i < 5; i++) { c.moveTo(-16 + i, i * 4.4); c.lineTo(16 - i, i * 4.4); } for (let i = -2; i <= 2; i++) { c.moveTo(i * 6, 1); c.lineTo(i * 5, 21); } c.stroke();
      c.fillStyle = '#c58c58'; c.beginPath(); c.roundRect(-19, -3, 38, 5, 2.5); c.fill();
      c.restore();
    }
    drawHouse(c, d) {
      c.save(); c.translate(d.x, d.y + 2);
      c.fillStyle = '#9c4f41'; c.beginPath();
      c.moveTo(-30, 0); c.lineTo(-30, -50); c.lineTo(-22, -50); c.lineTo(-22, -62); c.lineTo(-14, -62); c.lineTo(-14, -74); c.lineTo(-7, -74); c.lineTo(-7, -84); c.lineTo(7, -84); c.lineTo(7, -74); c.lineTo(14, -74); c.lineTo(14, -62); c.lineTo(22, -62); c.lineTo(22, -50); c.lineTo(30, -50); c.lineTo(30, 0); c.fill();
      c.save(); c.clip(); c.strokeStyle = 'rgba(70,24,34,.35)'; c.lineWidth = 0.6; c.beginPath();
      for (let y = 0; y > -88; y -= 4) { c.moveTo(-30, y); c.lineTo(30, y); for (let x = -30 + ((y / 4) & 1) * 4; x < 30; x += 8) { c.moveTo(x, y); c.lineTo(x, y - 4); } } c.stroke();
      const shade = c.createLinearGradient(-30, 0, 30, 0); shade.addColorStop(0, 'rgba(255,220,190,.12)'); shade.addColorStop(1, 'rgba(30,8,40,.4)'); c.fillStyle = shade; c.fillRect(-30, -90, 60, 90); c.restore();
      c.fillStyle = '#f2e6d0';
      for (const [x, y, w] of [[-31, -52, 10], [21, -52, 10], [-23, -64, 10], [13, -64, 10], [-15, -76, 9], [6, -76, 9], [-8, -86, 16]]) c.fillRect(x, y, w, 2.6);
      const win = (x, y, w, h) => { c.fillStyle = '#f2e6d0'; c.fillRect(x - 1.4, y - 1.4, w + 2.8, h + 2.8); c.fillStyle = '#ffd27a'; c.fillRect(x, y, w, h); c.fillStyle = '#f2e6d0'; c.fillRect(x + w / 2 - 0.4, y, 0.8, h); c.fillRect(x, y + h * 0.4, w, 0.8); };
      win(-22, -44, 11, 14); win(11, -44, 11, 14); win(-5, -66, 10, 12); win(-24, -22, 9, 12); win(15, -22, 9, 12);
      c.fillStyle = '#f2e6d0'; c.beginPath(); c.roundRect(-10.5, -29, 21, 29, [10, 10, 0, 0]); c.fill();
      const g = c.createLinearGradient(0, -27, 0, 0); g.addColorStop(0, '#fff1c0'); g.addColorStop(1, '#ffb455');
      c.fillStyle = g; c.beginPath(); c.roundRect(-8.5, -27, 17, 27, [8.5, 8.5, 0, 0]); c.fill();
      c.fillStyle = '#2c6d68'; c.beginPath(); c.moveTo(8.5, -20); c.lineTo(16, -23); c.lineTo(16, 1); c.lineTo(8.5, 0); c.fill();
      c.restore();
    }
    drawMushroom(c, m, tick) {
      const grow = Math.min(1, (tick - m.born) / 16), hit = tick - m.hit, squash = hit < 26 ? Math.cos(hit * 0.55) * (1 - hit / 26) * 0.35 : 0;
      c.save(); c.translate(m.x, m.y + 1); c.scale(grow * (1 + squash), grow * (1 - squash));
      c.fillStyle = '#e8dcd2'; c.beginPath(); c.moveTo(-3.5, 0); c.quadraticCurveTo(-1.5, -5, -3, -9); c.lineTo(3, -9); c.quadraticCurveTo(1.5, -5, 3.5, 0); c.fill();
      const g = c.createLinearGradient(0, -17, 0, -6); g.addColorStop(0, '#7ff2dc'); g.addColorStop(1, '#25849b');
      c.fillStyle = g; c.beginPath(); c.moveTo(-14, -7); c.bezierCurveTo(-13, -20, 13, -20, 14, -7); c.quadraticCurveTo(0, -4, -14, -7); c.fill();
      c.fillStyle = 'rgba(235,255,250,.85)'; for (const [x, y, r] of [[-6, -11, 1.7], [1, -14, 2], [7, -10, 1.4]]) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
      c.restore();
    }
    drawDraft(c, d) {
      const t = this.calm ? 20 : this.time;
      c.save(); c.lineCap = 'round'; c.lineWidth = 1.5;
      for (let i = 0; i < 7; i++) {
        const p = ((t * 0.012 + i / 7) % 1), y = d.y - 2 - p * (d.h + 30), w = d.w * (0.35 + p * 0.45);
        c.strokeStyle = `rgba(190,235,255,${Math.sin(p * Math.PI) * 0.85})`;
        c.beginPath(); c.ellipse(d.x + d.w / 2 + Math.sin(p * 9 + i) * 4, y, w, 3.6, 0, i, i + 4); c.stroke();
      }
      c.fillStyle = '#1a2038'; c.beginPath(); c.ellipse(d.x + d.w / 2, d.y + 3, d.w / 2, 3.4, 0, 0, TAU); c.fill();
      c.restore();
    }

    drawWalker(c, w, tick) {
      const st = w.state, step = w.age * 0.2, moving = st === 'walk' || st === 'home', d = w.dir;
      let bob = moving ? Math.abs(Math.sin(step)) * 1.1 : 0, tilt = moving ? Math.sin(step) * 0.05 : 0, scale = 1, alpha = 1;
      if (st === 'fall') tilt = w.floater && w.vy > 0 ? Math.sin(w.age * 0.06) * 0.12 : (w.vx ? w.age * 0.02 % 0.3 : Math.sin(w.age * 0.3) * 0.12);
      if (st === 'home') { scale = 1 - w.timer / 80; alpha = 1 - w.timer / 46; }
      c.save(); c.translate(w.x, w.y); c.globalAlpha = Math.max(0, alpha); c.scale(scale, scale);
      if (st === 'climb') { c.translate(d * 2, 0); tilt = -d * 0.16; }
      c.rotate(tilt);
      c.strokeStyle = '#3b2230'; c.lineCap = 'round'; c.lineWidth = 1.9;
      const legs = st === 'fall' ? [[-4, 0], [4, 0]] : moving ? [[Math.sin(step) * 3.6 - 2, Math.max(0, Math.cos(step)) * -1.6], [-Math.sin(step) * 3.6 + 2, Math.max(0, -Math.cos(step)) * -1.6]] : [[-3.4, 0], [3.4, 0]];
      c.beginPath(); c.moveTo(-2.2, -5); c.lineTo(legs[0][0], legs[0][1] - 0.8); c.lineTo(legs[0][0] + d * 1.6, legs[0][1] - 0.8); c.moveTo(2.2, -5); c.lineTo(legs[1][0], legs[1][1] - 0.8); c.lineTo(legs[1][0] + d * 1.6, legs[1][1] - 0.8); c.stroke();
      c.translate(0, -bob);
      c.lineWidth = 0.9; c.beginPath(); c.arc(0, -19.6, 3.2, Math.PI, 0); c.stroke();
      if (w.floater && st === 'fall' && w.vy > 0) {
        c.beginPath(); c.moveTo(5, -12); c.lineTo(2, -35); c.stroke();
        ['#e86a5c', '#fbeed2', '#e86a5c', '#fbeed2'].forEach((col, i) => { c.fillStyle = col; c.beginPath(); c.moveTo(2, -44); c.quadraticCurveTo(-16 + i * 10, -42, -16 + i * 9, -32); c.quadraticCurveTo(-11.5 + i * 9, -35, -7 + i * 9, -32); c.quadraticCurveTo(-6 + i * 10, -42, 2, -44); c.fill(); });
      }
      c.drawImage(bodies[w.hue], -10, -21.6, 20, 20);
      /* Face */
      const blink = (w.age + w.id * 47) % 210 < 7, ex = st === 'dig' || st === 'block' ? 0 : d * 2.2, ey = st === 'dig' ? -9.5 : -12;
      c.fillStyle = '#2c1522';
      for (const s of [-2.5, 2.5]) {
        c.beginPath(); c.ellipse(ex + s, ey, 1.05, blink ? 0.25 : 1.55, 0, 0, TAU); c.fill();
        if (!blink) { c.fillStyle = '#fff'; c.beginPath(); c.arc(ex + s + 0.35, ey - 0.55, 0.42, 0, TAU); c.fill(); c.fillStyle = '#2c1522'; }
      }
      c.strokeStyle = '#2c1522'; c.lineWidth = 0.7; c.beginPath();
      if (st === 'fall' && !w.floater) c.arc(ex, ey + 3.8, 1, 0, TAU); else c.arc(ex, ey + 2.5, 1.5, 0.3, Math.PI - 0.3);
      c.stroke();
      /* Arms and tools */
      c.strokeStyle = '#3b2230'; c.lineWidth = 1.7;
      const swing = Math.sin(w.age * 0.3);
      c.beginPath();
      if (st === 'block') { c.moveTo(-7, -10); c.lineTo(-13, -14); c.moveTo(7, -10); c.lineTo(13, -14); }
      else if (st === 'climb') { c.moveTo(d * 5, -13); c.lineTo(d * 7, -20 + swing * 3); c.moveTo(d * 5, -9); c.lineTo(d * 7, -14 - swing * 3); }
      else if (st === 'bore' || st === 'dig') { c.moveTo(d * 5, -9); c.lineTo(d * 10, -10 + swing * 4); }
      else if (st === 'build') { c.moveTo(d * 5, -9); c.lineTo(d * 11, -6 + swing); }
      else if (moving) { c.moveTo(-6, -9); c.lineTo(-7.5 - swing, -6); c.moveTo(6, -9); c.lineTo(7.5 + swing, -6); }
      c.stroke();
      if (st === 'bore' || st === 'dig') {
        c.save(); c.translate(d * 10, -10 + swing * 4); c.rotate(d * (st === 'dig' ? 1.4 : 0.3) + swing * 0.5);
        c.strokeStyle = '#a77448'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-d * 5, 2); c.lineTo(d * 6, -2); c.stroke();
        c.fillStyle = '#dbe5ee'; c.beginPath(); c.ellipse(d * 7, -2.2, 2.7, 3.6, d * 0.3, 0, TAU); c.fill(); c.restore();
      }
      if (st === 'build') { c.fillStyle = '#e2ab68'; c.fillRect(d > 0 ? 7 : -19, -8 + swing, 12, 2.4); }
      if (st === 'block') { c.fillStyle = '#e4574c'; for (const s of [-1, 1]) { c.beginPath(); c.arc(s * 14.5, -15.5, 3, 0, TAU); c.fill(); c.fillStyle = '#e4574c'; } }
      if (w.climber && st !== 'climb') { c.fillStyle = '#58b5ae'; c.fillRect(-7.2, -8, 14.4, 1.6); }
      if (w.floater && st !== 'fall') { c.strokeStyle = '#e86a5c'; c.lineWidth = 2.2; c.beginPath(); c.moveTo(-d * 6, -5); c.lineTo(-d * 9.5, -17); c.stroke(); }
      if (w.armed) { c.strokeStyle = '#dbe5ee'; c.lineWidth = 1.7; c.beginPath(); c.moveTo(d * 6, -6); c.lineTo(d * 11, -14); c.stroke(); }
      c.restore();
    }

    /* ---------- frame ---------- */
    draw(sim, ui) {
      this.time++;
      const c = this.ctx, w = this.canvas.width, h = this.canvas.height, k = this.cam.scale * this.dpr, { x: cx, y: cy } = this.cam, SS = LS.SS;
      if (!this.sky) this.paintSky();
      this.terrain.sync(sim);
      c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
      c.drawImage(this.sky, 0, 0);
      if (this.theme.aurora) this.drawAurora(c, w, h);
      this.drawHills(c, w, h);

      const world = () => c.setTransform(k, 0, 0, k, -cx * k, -cy * k), W = sim.W;
      const vw = w / k, vh = h / k, sx = Math.max(0, cx), sw = Math.min(vw, W - sx), sh = Math.min(vh, 720 - cy);
      const layer = (img, s) => c.drawImage(img, sx * s, cy * s, sw * s, sh * s, sx, cy, sw, sh);
      world();
      this.drawWater(c, W);
      layer(this.terrain.back, 1);
      this.drawHouse(c, sim.door);
      layer(this.terrain.soil, SS);
      layer(this.terrain.rock, SS);
      for (const d of sim.level.drafts || []) this.drawDraft(c, d);
      for (const m of sim.mushrooms) this.drawMushroom(c, m, sim.tick);
      const alive = sim.walkers.filter((q) => !q.gone);
      for (const q of alive) this.drawWalker(c, q, sim.tick);
      this.drawBalloon(c, sim.level.spawn);

      /* Light map: ambient colour plus every lamp, multiplied over the scene. */
      const l = this.lctx, lk = k / 5, flick = (i) => (this.calm ? 1 : 1 + Math.sin(this.time * 0.13 + i * 2.4) * 0.05);
      l.setTransform(1, 0, 0, 1, 0, 0); l.globalCompositeOperation = 'source-over'; l.globalAlpha = 1;
      l.fillStyle = this.theme.ambient; l.fillRect(0, 0, this.light.width, this.light.height);
      l.setTransform(lk, 0, 0, lk, -cx * lk, -cy * lk); l.globalCompositeOperation = 'lighter';
      const lamp = (x, y, r, rgb, a) => { l.globalAlpha = a; l.drawImage(glow(rgb), x - r, y - r, r * 2, r * 2); };
      for (const q of alive) lamp(q.x, q.y - 11, 92 * flick(q.id), GLOW[q.hue], q.state === 'home' ? 0.2 : 0.5);
      lamp(sim.door.x, sim.door.y - 26, 190 * flick(3), '255,190,110', 0.95);
      lamp(sim.level.spawn.x, sim.level.spawn.y - 80, 170, '255,200,130', 0.8);
      for (const m of sim.mushrooms) lamp(m.x, m.y - 9, 85, '90,240,220', 0.7);
      for (const d of sim.level.drafts || []) lamp(d.x + d.w / 2, d.y - 10, 60, '120,190,255', 0.6);
      c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'multiply'; c.imageSmoothingEnabled = true;
      c.drawImage(this.light, 0, 0, w, h);

      /* Additive bloom, fireflies and particles on top of the lighting. */
      world(); c.globalCompositeOperation = 'lighter';
      const bloom = (x, y, r, rgb, a) => { c.globalAlpha = a; c.drawImage(glow(rgb), x - r, y - r, r * 2, r * 2); };
      for (const q of alive) bloom(q.x, q.y - 11, 25 * flick(q.id), GLOW[q.hue], q.state === 'home' ? 0.15 : 0.4);
      bloom(sim.door.x, sim.door.y - 14, 40, '255,190,100', 0.5);
      bloom(sim.level.spawn.x, sim.level.spawn.y - 58, 60, '255,190,110', 0.35);
      for (const m of sim.mushrooms) bloom(m.x, m.y - 11, 28, '80,240,215', 0.45);
      for (const f of this.flies) {
        const t = this.calm ? 0 : this.time * 0.01 * f.s, fx = f.x + Math.sin(t + f.p) * 34, fy = f.y + Math.sin(t * 1.6 + f.p * 2) * 18;
        bloom(fx, fy, 6, '225,255,150', 0.25 + 0.4 * Math.max(0, Math.sin(this.time * 0.03 * f.s + f.p)));
      }
      this.parts = this.parts.filter((p) => ++p.life < p.max);
      for (const p of this.parts) {
        p.x += p.vx; p.y += p.vy; p.vy += p.g; p.vx *= 0.985; p.size += p.grow;
        const a = 1 - p.life / p.max;
        c.globalCompositeOperation = p.add ? 'lighter' : 'source-over';
        c.globalAlpha = p.grow ? a * 0.28 : a; c.fillStyle = `rgb(${p.color})`;
        c.beginPath(); c.arc(p.x, p.y, p.size, 0, TAU); c.fill();
      }
      c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
      if (ui.target && !ui.target.gone) this.drawRing(c, ui.target, ui.allowed);
    }
    drawRing(c, w, allowed) {
      const y = w.y - 11;
      for (const [color, width] of [['rgba(15,12,35,.9)', 4], [allowed ? '#fff3c9' : '#ffb3a8', 2]]) {
        c.strokeStyle = color; c.lineWidth = width; c.setLineDash(allowed ? [] : [4, 4]);
        c.beginPath(); c.arc(w.x, y, 18, 0, TAU); c.stroke();
        c.beginPath(); c.moveTo(w.x - 4, y - 27); c.lineTo(w.x, y - 22); c.lineTo(w.x + 4, y - 27); c.stroke();
      }
      c.setLineDash([]);
    }
  }
  LS.Renderer = Renderer;
})(globalThis);
