// Run with: node --test twee-oevers/tests/sim.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../src/sim.js';
import { W, H, N, LAND, idx, bankOf, riverTop, BRIDGE_X, RIVER_WIDTH, NORTH, SOUTH } from '../src/world.js';

const build = (s, b, type, ...tiles) => S.command(s, b, { do: 'build', type, tiles: tiles.map(([x, z]) => idx(x, z)) });
const run = (s, n) => { for (let i = 0; i < n; i++) S.step(s); };

// A plain player: follows the hints in the game and builds on free tiles in simple street blocks.
export function bot(s, b) {
  const c = s.city[b], away = b === NORTH ? -1 : 1, shore = b === NORTH ? riverTop(BRIDGE_X) - 1 : riverTop(BRIDGE_X) + RIVER_WIDTH;
  const row = (d) => shore + away * d, free = (x, z) => S.canBuild(s, b, x, z, S.ROAD).ok;
  const streets = [4, 7, 10];
  const spot = (type) => {
    for (let r = 1; r < 18; r++) for (const x of [BRIDGE_X - r, BRIDGE_X + r]) {
      if (type === S.FIELD || type === S.TURBINE) { const z = row(12); if (x > 4 && x < W && free(x, z)) return [x, z]; const y = row(11); if (x > 4 && x < W && z >= 0 && z < H && free(x, y) && !S.hasRoad(s, x, y)) return [x, y]; continue; }
      if (r > 12) continue;
      for (const d of streets) { const z = row(d); if (s.type[idx(x, z)] !== S.ROAD) { if (free(x, z) && c.money > 200) build(s, b, S.ROAD, [x, z]); continue; }
        for (const y of [z - 1, z + 1]) if (y >= 0 && y < H && free(x, y)) return [x, y]; }
    }
    return null;
  };
  for (let d = 5; d <= 10; d++) if (free(BRIDGE_X, row(d))) build(s, b, S.ROAD, [BRIDGE_X, row(d)]);
  for (const k of Object.keys(S.PROJECTS)) { if (!s.projects[k][b]) { if (s.goals >= { bridge: 1, cable: 2, barrier: 4 }[k] && c.money >= S.PROJECTS[k].cost) S.command(s, b, { do: 'fund', project: k }); break; } }
  const hint = S.advice(s, b), want = /windmolen/.test(hint) ? S.TURBINE : /akker/.test(hint) ? S.FIELD : /school/.test(hint) ? S.SCHOOL : /park/.test(hint) ? S.PARK : /bedrijf|werk\. Bouw een/.test(hint) ? S.WORK : /dijken/.test(hint) ? S.DIKE : S.HOUSE;
  if (want === S.DIKE) { const tiles = []; for (let x = 3; x < W; x++) { const z = b === NORTH ? riverTop(x) - 1 : riverTop(x) + RIVER_WIDTH; if (free(x, z)) tiles.push([x, z]); } if (tiles.length) build(s, b, S.DIKE, ...tiles); return; }
  if (c.money < S.COST[want]) return;
  if (want === S.PARK || want === S.SCHOOL) {   // next to the first house that asks for it
    for (let i = 0; i < N; i++) { const x = i % W, z = (i / W) | 0; if (bankOf(x, z) !== b || s.type[i] !== S.HOUSE || !S.obstacle(s, x, z)?.includes(want === S.PARK ? 'park' : 'school')) continue;
      for (let r = 1; r < 4; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) if (free(x + dx, z + dz) && (dx * dx + dz * dz) <= r * r) return build(s, b, want, [x + dx, z + dz]); }
  }
  const p = spot(want); if (p) build(s, b, want, p);
}

test('de kaart heeft twee oevers met genoeg bouwgrond', () => {
  const s = S.create(1), land = [0, 0];
  for (let i = 0; i < N; i++) if (s.ground[i] === LAND) land[bankOf(i % W, (i / W) | 0)]++;
  assert.ok(land[0] > 450 && land[1] > 450, String(land));
});
test('bouwen kost geld en kan alleen op je eigen oever', () => {
  const s = S.create(1);
  assert.equal(build(s, NORTH, S.HOUSE, [25, 11]).ok, true); assert.equal(s.city[0].money, S.START_MONEY - 60);
  assert.equal(build(s, SOUTH, S.HOUSE, [26, 11]).ok, false); assert.equal(build(s, NORTH, S.HOUSE, [26, 15]).ok, false);
  assert.equal(s.city[1].money, S.START_MONEY);
});
test('een huis groeit alleen met weg, stroom en eten', () => {
  const s = S.create(1); build(s, NORTH, S.HOUSE, [25, 11], [30, 11]); run(s, 30); assert.equal(s.level[idx(25, 11)], 0);
  build(s, NORTH, S.TURBINE, [28, 8]); build(s, NORTH, S.FIELD, [29, 8]); run(s, 30);
  assert.equal(s.level[idx(25, 11)], 1); assert.equal(s.level[idx(30, 11)], 0);
});
test('de brug werkt pas als beide helften er staan', () => {
  const s = S.create(1); S.command(s, 0, { do: 'fund', project: 'bridge' }); assert.equal(!!S.built(s, 'bridge'), false);
  assert.equal(S.command(s, 0, { do: 'fund', project: 'bridge' }).ok, false);
  build(s, NORTH, S.FIELD, [28, 8]); s.type[idx(25, 20)] = S.HOUSE; s.level[idx(25, 20)] = 3; S.measure(s); assert.equal(s.city[1].food[0], 0);
  S.command(s, 1, { do: 'fund', project: 'bridge' }); assert.equal(s.city[1].food[0], 9); assert.ok(s.city[0].trade > 0);
});
test('een gesloten dijk houdt de storm tegen, een gat niet', () => {
  const s = S.create(1), shore = []; for (let x = 0; x < W; x++) if (s.ground[idx(x, riverTop(x) - 1)] === LAND && x !== BRIDGE_X) shore.push([x, riverTop(x) - 1]);
  const open = S.floodReach(s, 2).filter((i) => bankOf(i % W, (i / W) | 0) === NORTH && i % W > 12).length;
  s.city[0].money = 1e5; build(s, NORTH, S.DIKE, ...shore);
  // corners in the river bank also need a dike, exactly as the game shows it
  for (let n = 0; n < 5; n++) for (const i of S.floodReach(s, 2)) { const x = i % W, z = (i / W) | 0; if (x > 8 && bankOf(x, z) === NORTH && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => s.ground[idx(Math.min(W - 1, x + a), Math.max(0, z + b))] === 0)) build(s, NORTH, S.DIKE, [x, z]); }
  const after = S.floodReach(s, 2).filter((i) => bankOf(i % W, (i / W) | 0) === NORTH && i % W > 12).length;
  assert.ok(open > 60, String(open)); assert.equal(after, 0);
});
test('foute of kwaadwillige opdrachten veranderen niets', () => {
  const s = S.create(1), before = JSON.stringify(S.pack(s));
  const bad = [null, 5, {}, { do: '__proto__' }, { do: 'build' }, { do: 'build', type: 3, tiles: [-1] }, { do: 'build', type: 3, tiles: [N] }, { do: 'build', type: 3, tiles: [1.5] }, { do: 'build', type: 3, tiles: ['600'] }, { do: 'build', type: 'toString', tiles: [600] }, { do: 'build', type: S.BRIDGEHEAD, tiles: [600] }, { do: 'build', type: S.TREE, tiles: [600] },
    { do: 'build', type: 3, tiles: Array(65).fill(600) }, { do: 'fund', project: 'constructor' }, { do: 'gift', amount: -500 }, { do: 'gift', amount: 1e9 }, { do: 'speed', value: 99 }, { do: 'rename', name: '<>' }, { do: 'point', tile: 1e6 }];
  for (const c of bad) assert.equal(S.command(s, 0, c).ok, false, JSON.stringify(c));
  assert.equal(S.command(s, 2, { do: 'pause', on: true }).ok, false);
  assert.equal(JSON.stringify(S.pack(s)), before);
  S.command(s, 0, { do: 'rename', name: '<img src=x onerror=1>Dam' }); assert.doesNotMatch(s.city[0].name, /[<>=]/);
});
test('opslaan en laden geeft hetzelfde spel, kapotte gegevens worden geweigerd', () => {
  const s = S.create(3); for (let i = 0; i < 200; i++) { bot(s, 0); bot(s, 1); S.step(s); }
  const p = JSON.parse(JSON.stringify(S.pack(s))), t = S.unpack(p); assert.deepEqual(S.pack(t), S.pack(s));
  run(s, 50); run(t, 50); assert.deepEqual(S.pack(t), S.pack(s));
  for (const change of [{ version: 9 }, { type: 'AAAA' }, { type: btoa('\xff'.repeat(N)) }, { city: [] }, { tick: 'x' }, { tick: NaN }, { events: Array(500).fill({}) }, { projects: {} }]) assert.equal(S.unpack({ ...p, ...change }), null);
  assert.equal(S.unpack(null), null);
});
for (const seed of [1, 2, 3, 4, 5]) test(`twee spelers die de tips volgen halen alle doelen (kaart ${seed})`, () => {
  const s = S.create(seed), at = []; let low = Infinity;
  for (let i = 0; i < 6000 && s.goals < S.GOALS.length; i++) { if (i % 3 === 0) { bot(s, 0); bot(s, 1); } S.step(s); while (at.length < s.goals) at.push(s.tick); low = Math.min(low, s.city[0].income, s.city[1].income); }
  console.log(`kaart ${seed}: doelen op dag`, at.join(', '), '| mensen', s.city.map((c) => c.people).join('/'), '| laagste inkomen', low, '|', S.advice(s, 0), '|', S.advice(s, 1), s.city.map((c) => Math.round(c.money)));
  assert.equal(s.goals, S.GOALS.length);
});
test('zonder iets te doen haal je geen doelen', () => { const s = S.create(1); run(s, 2000); assert.equal(s.goals, 0); });
