/* Bakes the landscape once per level at double resolution, then applies digging and planks to it. */
(function (root) {
  const LS = root.LS, SS = 2, N = 256;
  const make = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

  /* Tileable value noise and pebble (cell) noise, computed once. */
  const fbm = new Float32Array(N * N), pebble = new Float32Array(N * N), tone = new Float32Array(N * N);
  (function build() {
    const rand = LS.rng(1111), lattice = Array.from({ length: 4096 }, rand);
    const value = (x, y, p) => {
      const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
      const at = (a, b) => lattice[(((a % p) + p) % p) + (((b % p) + p) % p) * 64];
      return (at(xi, yi) * (1 - sx) + at(xi + 1, yi) * sx) * (1 - sy) + (at(xi, yi + 1) * (1 - sx) + at(xi + 1, yi + 1) * sx) * sy;
    };
    const G = 16, dots = Array.from({ length: G * G }, () => [rand(), rand(), rand()]);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      let v = 0, a = 0.5;
      for (const p of [8, 16, 32, 64]) { v += a * value((x / N) * p, (y / N) * p, p); a /= 2; }
      fbm[y * N + x] = v / 0.94;
      const gx = (x / N) * G, gy = (y / N) * G;
      let best = 9, t = 0;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        const cx = Math.floor(gx) + i, cy = Math.floor(gy) + j, d = dots[((cx + G) % G) + ((cy + G) % G) * G];
        const dist = Math.hypot(cx + d[0] - gx, (cy + d[1] - gy) * 1.3);
        if (dist < best) { best = dist; t = d[2]; }
      }
      pebble[y * N + x] = best; tone[y * N + x] = t;
    }
  })();
  const tex = (t, x, y) => t[((y | 0) & 255) * N + ((x | 0) & 255)];

  class Terrain {
    constructor(level, theme) {
      this.level = level;
      const W = level.width, H = LS.H, { soil, rock, mask } = LS.prepare(level);
      this.base = make(W * SS, H * SS);
      this.rock = make(W * SS, H * SS);
      this.back = make(W, H);
      this.paint(this.base, soil, theme, false);
      if (!rock.empty) this.paint(this.rock, rock, theme, true);
      this.paintBack(soil, theme);
      this.decorate(mask, theme);
      this.soil = make(W * SS, H * SS);
      this.ctx = this.soil.getContext('2d');
      this.reset();
    }
    reset() {
      this.ctx.setTransform(1, 0, 0, 1, 0, 0);
      this.ctx.clearRect(0, 0, this.soil.width, this.soil.height);
      this.ctx.drawImage(this.base, 0, 0);
      this.done = 0;
    }

    paint(canvas, field, theme, isRock) {
      const ctx = canvas.getContext('2d'), w = canvas.width, h = canvas.height;
      const img = ctx.createImageData(w, h), px = img.data, S = LS.sample;
      const [c1, c2] = isRock ? theme.rock : theme.soil, grass = theme.grass;
      for (let py = 0; py < h; py++) {
        const y = py / SS;
        for (let pxl = 0; pxl < w; pxl++) {
          const x = pxl / SS, d = S(field, x, y);
          if (d > 0.5) continue;
          const depth = -d, n = tex(fbm, x * 0.9, y * 0.9), fine = tex(fbm, x * 3.1 + 40, y * 3.1);
          let mix = Math.min(1, depth / 150) * 0.75 + n * 0.35, light = 0.84 + fine * 0.34;
          const cell = tex(pebble, x * 1.15 + n * 14, y * 1.15), t = tex(tone, x * 1.15 + n * 14, y * 1.15);
          if (isRock) light *= cell > 0.62 ? 0.62 : 0.86 + t * 0.35 - cell * 0.1;
          else {
            const strata = Math.sin((y + n * 46) * 0.16);
            light *= 1 + strata * 0.07;
            if (t > 0.7 && cell < 0.3) light *= 1.42 - cell * 1.3;
          }
          let r = c1[0] + (c2[0] - c1[0]) * mix, g = c1[1] + (c2[1] - c1[1]) * mix, b = c1[2] + (c2[2] - c1[2]) * mix;
          if (depth < 16) {
            const up = S(field, x, y + 2) - S(field, x, y - 2), side = S(field, x + 2, y) - S(field, x - 2, y);
            const edge = 1 - depth / 16;
            light *= 1 + edge * edge * Math.max(-1, Math.min(1, -up / 4)) * 0.55 - edge * Math.abs(side) * 0.05;
            if (!isRock && up < -1.6 && depth < 5 + fine * 9) {
              const k = 0.72 + fine * 0.5 + (depth < 2 ? 0.3 : 0);
              r = grass[0]; g = grass[1]; b = grass[2]; light = k;
            }
          }
          const i = (py * w + pxl) * 4;
          px[i] = r * light; px[i + 1] = g * light; px[i + 2] = b * light;
          px[i + 3] = 255 * Math.min(1, Math.max(0, 0.5 - d * SS));
        }
      }
      ctx.putImageData(img, 0, 0);
    }

    /* Dark inner wall that shows once the soil in front of it is dug away. */
    paintBack(field, theme) {
      const ctx = this.back.getContext('2d'), w = this.back.width, h = this.back.height;
      const img = ctx.createImageData(w, h), px = img.data, c = theme.soil[1];
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const d = LS.sample(field, x, y);
        if (d > -3) continue;
        const l = 0.36 + tex(fbm, x * 1.4, y * 1.4) * 0.22, i = (y * w + x) * 4;
        px[i] = c[0] * l; px[i + 1] = c[1] * l; px[i + 2] = c[2] * l * 1.15;
        px[i + 3] = 255 * Math.min(1, (-d - 3) / 3);
      }
      ctx.putImageData(img, 0, 0);
    }

    decorate(mask, theme) {
      const ctx = this.base.getContext('2d'), W = this.level.width, H = LS.H, rand = LS.rng(W + 7), g = theme.grass;
      ctx.setTransform(SS, 0, 0, SS, 0, 0);
      ctx.lineCap = 'round';
      const near = (x) => Math.abs(x - this.level.home.x) < 46;
      const stroke = (x0, y0, cx, cy, x1, y1, width, color) => {
        ctx.lineWidth = width; ctx.strokeStyle = color;
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(cx, cy, x1, y1); ctx.stroke();
      };
      for (let x = 4; x < W - 4; x++) for (let y = 20; y < H - 8; y++) {
        const here = mask[y * W + x], above = mask[(y - 1) * W + x];
        if (here === 1 && !above && !mask[(y - 16) * W + x]) {
          for (let k = 0; k < 2; k++) {
            const tall = 2.5 + rand() * 5, lean = (rand() - 0.5) * 5, s = 0.75 + rand() * 0.75, bx = x + rand();
            stroke(bx, y + 1.5, bx + lean * 0.2, y - tall * 0.6, bx + lean, y - tall, 0.9, `rgb(${g[0] * s | 0},${g[1] * s | 0},${g[2] * s | 0})`);
          }
          if (rand() < 0.02 && !near(x)) {
            const top = y - 9 - rand() * 7, sway = (rand() - 0.5) * 5;
            stroke(x, y, x, y - 5, x + sway, top, 0.9, `rgb(${g[0] * 0.8 | 0},${g[1] * 0.8 | 0},${g[2] * 0.8 | 0})`);
            ctx.fillStyle = theme.flowers[(rand() * theme.flowers.length) | 0];
            for (let p = 0; p < 5; p++) {
              ctx.beginPath(); ctx.arc(x + sway + Math.cos(p * 1.257) * 1.7, top + Math.sin(p * 1.257) * 1.7, 1.25, 0, 7); ctx.fill();
            }
            ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.arc(x + sway, top, 1.1, 0, 7); ctx.fill();
          }
        } else if (here === 0 && above === 1 && rand() < 0.09) {
          const len = 6 + rand() * 22;
          stroke(x, y - 2, x + (rand() - 0.5) * 9, y + len * 0.5, x + (rand() - 0.5) * 12, y + len, 0.7 + rand() * 0.8, 'rgba(58,38,44,.85)');
        }
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    }

    sync(sim) {
      const c = this.ctx;
      c.setTransform(SS, 0, 0, SS, 0, 0);
      for (; this.done < sim.ops.length; this.done++) {
        const o = sim.ops[this.done];
        if (o.type === 'carve') {
          c.save();
          c.beginPath(); c.rect(o.cx - 40, o.cy - 50, 80, o.floor - o.cy + 50); c.clip();
          c.globalCompositeOperation = 'destination-out';
          c.beginPath(); c.ellipse(o.cx, o.cy, o.rx, o.ry, 0, 0, 7); c.fill();
          c.globalCompositeOperation = 'source-atop';
          c.strokeStyle = 'rgba(26,12,24,.16)'; c.lineWidth = 7;
          c.beginPath(); c.ellipse(o.cx, o.cy, o.rx + 2, o.ry + 2, 0, 0, 7); c.stroke();
          c.restore();
        } else {
          c.fillStyle = '#6d4526'; c.fillRect(o.x, o.y, 14, 4);
          c.fillStyle = '#e2ab68'; c.fillRect(o.x, o.y, 14, 1.5);
          c.fillStyle = '#3c2316'; c.fillRect(o.dir > 0 ? o.x + 12.6 : o.x + 0.6, o.y + 0.6, 0.8, 2.6);
        }
      }
    }
  }
  LS.Terrain = Terrain;
  LS.SS = SS;
  LS.makeCanvas = make;
})(globalThis);
