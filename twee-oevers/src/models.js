// Every building is made from a few coloured blocks. One tile is 1 x 1; the front faces +z.
import { BufferGeometry, BufferAttribute, Color } from '../vendor/three.module.min.js';

const color = new Color();
class Shape {
  constructor() { this.p = []; this.c = []; this.g = []; }
  tri(a, b, c, col, glow = 0) { color.set(col); for (const v of [a, b, c]) { this.p.push(...v); this.c.push(color.r, color.g, color.b); this.g.push(glow); } return this; }
  quad(a, b, c, d, col, glow) { return this.tri(a, b, c, col, glow).tri(a, c, d, col, glow); }
  // A block that may be narrower at the top: used for walls, dikes and towers.
  block(x, y, z, w, h, d, col, { top = 1, topD = top, glow = 0, cap = col } = {}) {
    const a = w / 2, b = d / 2, e = a * top, f = b * topD, Y = y + h;
    const lo = [[x - a, y, z + b], [x + a, y, z + b], [x + a, y, z - b], [x - a, y, z - b]], hi = [[x - e, Y, z + f], [x + e, Y, z + f], [x + e, Y, z - f], [x - e, Y, z - f]];
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.quad(lo[i], lo[j], hi[j], hi[i], col, glow); }
    return this.quad(...hi, cap, glow);
  }
  // Gable roof; the ridge runs along x, or along z when `front` is set.
  roof(x, y, z, w, h, d, col, wall, front) {
    const a = w / 2, b = d / 2, Y = y + h;
    if (front) { const f = [x, Y, z + b], k = [x, Y, z - b]; return this.tri([x - a, y, z + b], [x + a, y, z + b], f, wall).tri([x + a, y, z - b], [x - a, y, z - b], k, wall).quad([x + a, y, z + b], [x + a, y, z - b], k, f, col).quad([x - a, y, z - b], [x - a, y, z + b], f, k, col); }
    const l = [x - a, Y, z], r = [x + a, Y, z];
    return this.tri([x + a, y, z + b], [x + a, y, z - b], r, wall).tri([x - a, y, z - b], [x - a, y, z + b], l, wall).quad([x - a, y, z + b], [x + a, y, z + b], r, l, col).quad([x + a, y, z - b], [x - a, y, z - b], l, r, col);
  }
  round(x, y, z, r, h, col, { top = 1, sides = 7, turn = 0, cap = col } = {}) {
    const at = (i, R, Y) => { const t = turn + (i / sides) * Math.PI * 2; return [x + Math.sin(t) * R, Y, z + Math.cos(t) * R]; };
    for (let i = 0; i < sides; i++) { const a = at(i, r, y), b = at(i + 1, r, y), c = at(i + 1, r * top, y + h), d = at(i, r * top, y + h); if (top) { this.quad(a, b, c, d, col); this.tri(d, c, [x, y + h, z], cap); } else this.tri(a, b, [x, y + h, z], col); }
    return this;
  }
  tree(x, z, s = 1, kind = 0) {
    this.round(x, 0, z, .035 * s, .16 * s, '#6b4a2f', { sides: 5 });
    if (kind) return this.round(x, .12 * s, z, .17 * s, .26 * s, '#2f6b45', { top: 0, sides: 6 }).round(x, .28 * s, z, .13 * s, .26 * s, '#3b7d50', { top: 0, sides: 6 });
    return this.round(x, .14 * s, z, .1 * s, .1 * s, '#4f8f3f', { top: 1.75, turn: .3 }).round(x, .24 * s, z, .175 * s, .17 * s, '#64a84a', { top: .45, turn: .3, cap: '#7bbb57' });
  }
  window(x, y, z, w = .08, h = .11) { return this.quad([x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z], '#33506b', 1); }
  door(x, z, col, h = .17) { return this.quad([x - .045, 0, z], [x + .045, 0, z], [x + .045, h, z], [x - .045, h, z], col); }
  build() {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(this.c), 3)); g.setAttribute('glow', new BufferAttribute(new Float32Array(this.g), 1));
    g.computeVertexNormals(); return g;
  }
}
const make = (f) => { const s = new Shape(); f(s); return s.build(); };
const PLOT = '#a9bd72';
const plot = (s, col = PLOT) => s.block(0, 0, 0, .94, .025, .94, col);

const BRICK = ['#b85a42', '#a0523f', '#d59a66', '#86594f', '#e6d5b0', '#97705a'], ROOF = ['#d9632f', '#b8492c', '#5b6472', '#a33d2a'];
function cottage(v) {
  return make((s) => {
    plot(s); const wall = ['#f3ead6', '#b5573d', '#e2cfa5'][v], roof = [ROOF[0], ROOF[2], ROOF[1]][v];
    s.block(0, 0, -.06, .6, .3, .46, wall).roof(0, .3, -.06, .7, .3, .56, roof, wall, v === 1).block(.17, .4, -.14, .08, .25, .08, '#8a4636');
    s.door(0, .171, '#1f5a46'); s.window(-.18, .1, .171, .12, .12).window(.18, .1, .171, .12, .12);
    s.block(-.4, .02, .1, .07, .1, .6, '#4c8a43').block(.4, .02, .1, .07, .1, .6, '#4c8a43').block(0, .025, .33, .12, .01, .28, '#cdb893');
  });
}
// Narrow canal houses with a step, neck or bell gable.
const TILES = ['#c2583a', '#a8482f', '#67717f'];
function canalHouse(s, x, w, h, col, gable, door) {
  const z = .3, d = .62, trim = '#f6efdf';
  s.block(x, 0, z - d / 2, w, h, d, col); s.roof(x, h, z - d / 2 - .02, w, .2, d - .04, TILES[gable], col, true);
  if (gable === 0) for (let i = 0; i < 4; i++) s.block(x, h + i * .055, z - .02, w * (1 - i * .24), .055, .05, i === 3 ? trim : col, { cap: trim });
  else if (gable === 1) s.block(x, h, z - .02, w * .5, .2, .05, col).block(x, h, z - .02, w, .05, .05, trim).roof(x, h + .2, z - .02, w * .56, .07, .06, trim, trim, true);
  else s.block(x, h, z - .02, w, .16, .05, col, { top: .45, topD: 1 }).block(x, h + .16, z - .02, w * .5, .03, .06, trim);
  s.door(x, z + .002, door, .15);
  for (let y = .2; y < h - .06; y += .19) { s.window(x - w * .24, y, z + .003, w * .27, .12).window(x + w * .24, y, z + .003, w * .27, .12); }
}
function row(v, tall) {
  return make((s) => {
    plot(s, '#c9b79a');
    if (!tall) { canalHouse(s, -.21, .4, .52 + v * .04, BRICK[v], v, '#1f5a46'); canalHouse(s, .21, .4, .6 - v * .05, BRICK[(v + 2) % 6], (v + 1) % 3, '#8c2f2a'); s.tree(-.38, .4, .7).tree(.38, .4, .7); return; }
    canalHouse(s, -.3, .29, .82 + v * .1, BRICK[(v + 3) % 6], (v + 2) % 3, '#1f5a46'); canalHouse(s, 0, .3, 1.02 - v * .06, BRICK[(v + 1) % 6], v, '#1d3f73'); canalHouse(s, .3, .29, .74 + v * .12, BRICK[(v + 4) % 6], (v + 1) % 3, '#8c2f2a');
    s.tree(-.16, .41, .75).tree(.3, .41, .7);
  });
}
const stripes = (cols) => make((s) => { s.block(0, 0, 0, .98, .02, .98, '#6f7f3a'); for (let i = 0; i < 6; i++) { const x = -.405 + i * .162; s.block(x, .02, 0, .115, .035, .92, '#5f9442').block(x, .055, 0, .1, .05, .92, cols[i % cols.length], { top: .75 }); } });

export function buildModels() {
  return {
    cottage: [0, 1, 2].map(cottage), row: [0, 1, 2].map((v) => row(v, false)), canal: [0, 1, 2].map((v) => row(v, true)),
    site: [make((s) => { plot(s, '#c8ad7c'); s.block(0, .02, 0, .5, .1, .4, '#b9b3a6'); for (const [x, z] of [[-.25, -.2], [.25, -.2], [-.25, .2], [.25, .2]]) s.block(x, .02, z, .03, .4, .03, '#d9a441'); s.block(0, .3, .2, .56, .025, .05, '#d9a441').block(0, .3, -.2, .56, .025, .05, '#d9a441').block(.36, .02, .34, .16, .08, .12, '#a8503a'); })],
    shop: [0, 1].map((v) => make((s) => { plot(s, '#cbbfa8'); const wall = ['#d8c7a4', '#b5573d'][v]; s.block(0, 0, -.06, .8, .3, .6, wall); for (let i = 0; i < 3; i++) { const x = -.267 + i * .267; s.quad([x - .133, .3, .24], [x + .133, .3, .24], [x + .133, .48, .24], [x - .133, .3, .24], wall).quad([x - .133, .3, .24], [x + .133, .48, .24], [x + .133, .48, -.36], [x - .133, .3, -.36], '#5b6472').quad([x + .133, .3, .24], [x + .133, .3, -.36], [x + .133, .48, -.36], [x + .133, .48, .24], '#9fc3d6', .8).tri([x + .133, .3, -.36], [x - .133, .3, -.36], [x + .133, .48, -.36], wall); } s.quad([-.3, 0, .242], [-.06, 0, .242], [-.06, .2, .242], [-.3, .2, .242], '#1d3f73'); s.window(.16, .1, .243, .3, .12).block(.3, .02, .36, .14, .1, .12, '#c98a3c').block(-.36, .02, .37, .1, .07, .1, '#8c5a2a'); })),
    store: [0, 1].map((v) => make((s) => { plot(s, '#cbbfa8'); const wall = ['#a0523f', '#7d6256'][v]; for (const x of [-.23, .23]) { s.block(x, 0, -.02, .43, .72, .7, wall).roof(x, .72, -.02, .45, .26, .72, '#a8482f', wall, true).block(x, .86, .36, .03, .03, .16, '#3b2a22'); for (let y = .06; y < .66; y += .22) { s.quad([x - .06, y, .333], [x + .06, y, .333], [x + .06, y + .15, .333], [x - .06, y + .15, .333], '#2f6b45').window(x - .14, y + .02, .334, .07, .1).window(x + .14, y + .02, .334, .07, .1); } } s.block(-.3, .02, .42, .12, .08, .08, '#c98a3c').block(.28, .02, .42, .14, .1, .08, '#a87432'); })),
    office: [0, 1].map((v) => make((s) => { plot(s, '#d8d2c4'); const h = 1.35 + v * .25, body = ['#e9e3d5', '#a8503a'][v]; s.block(0, 0, -.04, .72, .2, .72, '#4a5560').block(0, .2, -.06, .64, h, .6, body).block(0, .2 + h, -.06, .5, .1, .44, '#5b6472').block(.12, .3 + h, -.1, .03, .2, .03, '#d9e0e4'); for (let y = .28; y < h + .05; y += .19) for (const [ax, sign] of [[0, 1], [0, -1], [1, 1], [1, -1]]) for (let i = -1; i <= 1; i++) { const u = i * .19, w = .07, z = (ax ? .322 : .302) * sign, zz = ax ? 0 : -.06; const P = (du, yy) => (ax ? [z, yy, -.06 - (u * .92 + du) * sign] : [(u + du) * sign, yy, z + zz]); s.quad(P(-w, y), P(w, y), P(w, y + .13), P(-w, y + .13), '#3f6d8c', 1); } s.tree(-.4, .4, .7).tree(.4, .4, .7); })),
    field: [stripes(['#e0383e', '#e0383e', '#f7c52f', '#f7c52f']), stripes(['#ee7fae', '#f6f0e4', '#8e4fa8']), stripes(['#f08a24', '#e0383e', '#f6f0e4']),
      stripes(['#e6bf55', '#dcb044']), make((s) => { s.block(0, 0, 0, .98, .02, .98, '#74b04c'); for (const [x, z, t] of [[-.2, .15, 0], [.22, -.18, 1], [.12, .3, 0]]) { s.block(x, .06, z, .2, .1, .1, '#f7f4ec').block(x + .03, .061, z, .07, .102, .104, '#26262b').block(x + (t ? -.13 : .13), .1, z, .07, .07, .07, '#26262b'); for (const [a, b] of [[-.07, -.03], [.07, -.03], [-.07, .03], [.07, .03]]) s.block(x + a, .02, z + b, .02, .05, .02, '#e9e3d5'); } for (let i = -4; i <= 4; i += 2) s.block(i * .11, .02, -.46, .02, .1, .02, '#8c6a45'); s.block(0, .09, -.46, .94, .015, .015, '#8c6a45'); })],
    tower: [make((s) => { plot(s); s.round(0, 0, 0, .13, .04, '#cfd6d8', { sides: 8 }).round(0, .04, 0, .055, 1.75, '#f7f7f3', { top: .55, sides: 8 }).block(0, 1.76, .02, .09, .09, .2, '#f7f7f3').round(0, 0, -.38, .02, .01, '#fff'); s.tree(.33, .3, .6).tree(-.34, -.28, .6); })],
    blades: [make((s) => { for (let i = 0; i < 3; i++) { const t = (i / 3) * Math.PI * 2, c = Math.cos(t), n = Math.sin(t), R = (x, y) => [x * c - y * n, x * n + y * c, 0], a = R(-.035, .04), b = R(.05, .16), e = R(.012, .82), f = R(-.012, .82); s.quad(a, b, e, f, '#ffffff').quad(f, e, b, a, '#e4e9ea'); } s.round(0, -.045, 0, .05, .09, '#dfe5e6', { sides: 6 }); })],
    park: [0, 1].map((v) => make((s) => { s.block(0, 0, 0, .98, .02, .98, '#7cc05a'); s.round(v ? .16 : -.14, .02, .08, .22, .012, '#dcc99c', { sides: 9 }).round(v ? .16 : -.14, .03, .08, .18, .008, '#4d9fd0', { sides: 9 }); s.block(v ? -.24 : .26, .02, 0, .1, .008, .98, '#dcc99c'); s.tree(-.36, -.34, 1.15).tree(.05, -.35, .95).tree(.4, -.32, 1.1, v).tree(v ? -.4 : .42, .36, 1); s.block(v ? -.1 : .1, .06, .36, .18, .02, .06, '#8c5a2a').block(v ? -.1 : .1, .07, .39, .18, .07, .015, '#8c5a2a'); })),
    school: [make((s) => { plot(s, '#d9c9a4'); s.block(-.12, 0, -.14, .66, .36, .46, '#b5573d').roof(-.12, .36, -.14, .72, .22, .54, '#5b6472', '#b5573d').block(.3, 0, -.1, .22, .74, .24, '#b5573d').round(.3, .74, -.1, .18, .24, '#d9632f', { top: 0, sides: 4, turn: Math.PI / 4 }); s.round(.3, .56, .022, .001, .001, '#fff').quad([.24, .52, .021], [.36, .52, .021], [.36, .64, .021], [.24, .64, .021], '#fff7dd', .7); for (let x = -.36; x < .15; x += .16) s.window(x, .12, .092, .1, .15); s.door(.3, .022, '#1d3f73', .22); s.block(-.36, .025, .34, .03, .2, .03, '#d8423b').block(-.16, .025, .34, .03, .2, .03, '#d8423b').block(-.26, .22, .34, .24, .03, .03, '#f7c52f').tree(.4, .38, .8); })],
    trees: [0, 1, 2].map((v) => make((s) => { s.tree(-.22, -.2, 1.25, v === 1).tree(.24, -.02, 1.45, v !== 0).tree(-.1, .28, 1.1, v === 2); })),
    roadCenter: [make((s) => { s.block(0, 0, 0, .62, .03, .62, '#787c84'); })],
    roadArm: [make((s) => { s.block(0, 0, .405, .4, .03, .19, '#787c84').block(-.255, 0, .405, .11, .032, .19, '#b4574a').block(.255, 0, .405, .11, .032, .19, '#b4574a').block(0, .03, .43, .025, .003, .09, '#f2ead6'); })],
    roadEdge: [make((s) => { s.block(0, 0, .255, .62, .032, .11, '#b4574a'); })],
    dikeCenter: [make((s) => { s.block(0, 0, 0, .86, .3, .86, '#5f9f47', { top: .42, cap: '#d8c79a' }); })],
    dikeArm: [make((s) => { const a = .43, t = .18, y = .3; s.quad([-a, 0, 0], [-a, 0, .5], [-t, y, .5], [-t, y, 0], '#5f9f47').quad([a, 0, .5], [a, 0, 0], [t, y, 0], [t, y, .5], '#5f9f47').quad([-t, y, .5], [t, y, .5], [t, y, 0], [-t, y, 0], '#d8c79a'); })],
    head: [make((s) => { s.block(0, 0, 0, 1, .16, 1, '#a89a84', { cap: '#787c84' }).block(-.44, .16, 0, .1, .14, 1, '#d9c6a0').block(.44, .16, 0, .1, .14, 1, '#d9c6a0'); })],
    car: [make((s) => { s.block(0, .02, 0, .12, .055, .22, '#ffffff').block(0, .075, -.01, .1, .045, .12, '#33506b'); })],
    boat: [make((s) => { s.block(0, -.04, 0, .1, .08, .34, '#16365f', { top: 1.5, topD: 1.1 }).block(0, .041, 0, .11, .006, .3, '#d9a866').block(0, .04, -.08, .13, .04, .04, '#f6efdf').block(0, .04, .06, .13, .04, .04, '#f6efdf'); })],
    // Halves of the shared works reach two tiles from the shore (z = 0) to the middle of the river (z = 2).
    bridge: [make((s) => { s.block(0, .16, 1, .74, .06, 2, '#787c84').block(-.33, .22, 1, .08, .03, 2, '#b4574a').block(.33, .22, 1, .08, .03, 2, '#b4574a'); for (const x of [-.41, .41]) { s.block(x, .16, 1, .05, .2, 2, '#f7f7f3'); s.block(x, -.35, .75, .1, 1.35, .12, '#f7f7f3').block(x, .98, 1.15, .06, .06, 1.6, '#f7f7f3').block(x, .3, 1.9, .025, .7, .025, '#d8dcd8'); } s.block(0, .92, .75, .9, .1, .1, '#f7f7f3').block(0, .95, .42, .6, .14, .16, '#1d3f73').block(0, -.35, .75, .7, .5, .3, '#a89a84'); })],
    cable: [make((s) => { const z = .5; for (const x of [-.16, .16]) s.block(x, -.35, z, .06, 2, .06, '#c9d2d6', { top: .7 }); for (const y of [.9, 1.25, 1.6]) s.block(0, y, z, .8 - (y - .9) * .5, .05, .06, '#c9d2d6'); for (const [x, y] of [[-.38, .9], [.38, .9], [-.3, 1.25], [.3, 1.25]]) for (let i = 0; i < 6; i++) { const u = i / 6, v = (i + 1) / 6, Y = (t) => y - .32 * (1 - (1 - t) ** 2), a = z + u * 1.5, b = z + v * 1.5; s.quad([x - .012, Y(u), a], [x + .012, Y(u), a], [x + .012, Y(v), b], [x - .012, Y(v), b], '#26303a').quad([x - .012, Y(v), b], [x + .012, Y(v), b], [x + .012, Y(u), a], [x - .012, Y(u), a], '#26303a'); } })],
    barrier: [make((s) => { for (const z of [.12, 1.05]) s.block(0, -.4, z, 1.3, 1.25, .24, '#d8d4c8').block(0, .85, z, .9, .34, .3, '#1d3f73').block(.3, 1.19, z, .06, .14, .06, '#d8423b'); s.block(-.1, -.3, .58, .14, .75, .72, '#5b8fb4').block(-.1, -.3, 1.6, .14, .75, .82, '#5b8fb4').block(.25, .72, 1, .4, .06, 2, '#a9aca6').block(.44, .78, 1, .03, .1, 2, '#f7f7f3'); for (let i = 0; i < 4; i++) s.block(-.19, -.05 + i * .13, 1.6, .05, .03, .8, '#3f6d8c'); })],
  };
}
