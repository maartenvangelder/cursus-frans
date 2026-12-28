// The Dutch river landscape: sea in the west, a polder in the north, higher ground in the south.
export const W = 44, H = 32, N = W * H;
export const RIVER = 0, LAND = 1, POND = 2;
export const NORTH = 0, SOUTH = 1;
export const BRIDGE_X = 24, BARRIER_X = 5;
export const idx = (x, z) => z * W + x;
export const inside = (x, z) => x >= 0 && z >= 0 && x < W && z < H;

export function random(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// First water row of the river in every column. The river is always four tiles wide.
export const RIVER_WIDTH = 4;
const BENDS = [14, 14, 14, 14, 14, 14, 14, 14, 13, 13, 12, 12, 12, 11, 11, 11, 11, 12, 12, 13, 13, 14, 14, 14, 14, 14, 14, 15, 15, 16, 16, 16, 17, 17, 17, 17, 16, 16, 15, 15, 14, 14, 14, 14];
export const riverTop = (x) => BENDS[x];
export const bankOf = (x, z) => (z < BENDS[x] + 2 ? NORTH : SOUTH);

// Returns the ground and the tiles that carry trees at the start.
export function generate(seed) {
  const rnd = random(seed), ground = new Uint8Array(N).fill(LAND), trees = new Uint8Array(N);
  for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
    const top = riverTop(x), coast = 2 + (z % 7 < 3 ? 1 : 0);
    if (x < coast || (z >= top && z < top + RIVER_WIDTH)) ground[idx(x, z)] = RIVER;
  }
  const clear = (x, z) => Math.abs(x - BRIDGE_X) > 3 && x > 6;
  for (let i = 0; i < 5; i++) {                       // straight polder ditches
    const z = 2 + Math.floor(rnd() * 6), x0 = 7 + Math.floor(rnd() * 28), len = 3 + Math.floor(rnd() * 3);
    for (let x = x0; x < Math.min(W - 1, x0 + len); x++) if (clear(x, z)) ground[idx(x, z)] = POND;
  }
  for (const [bank, groves, size] of [[NORTH, 6, 5], [SOUTH, 13, 11]]) for (let i = 0; i < groves; i++) {
    let x = 4 + Math.floor(rnd() * (W - 5)), z = bank === NORTH ? Math.floor(rnd() * 9) : 21 + Math.floor(rnd() * 11);
    for (let j = 0; j < size; j++) {
      if (inside(x, z) && ground[idx(x, z)] === LAND && bankOf(x, z) === bank && clear(x, z)) trees[idx(x, z)] = 1;
      if (rnd() < .5) x += rnd() < .5 ? 1 : -1; else z += rnd() < .5 ? 1 : -1;
    }
  }
  return { ground, trees };
}
