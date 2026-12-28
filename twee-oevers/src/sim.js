// The rules of the game. No screen, no network: the host runs this, the tests run this in Node.
import { W, H, N, RIVER, LAND, NORTH, SOUTH, BRIDGE_X, RIVER_WIDTH, idx, inside, bankOf, riverTop, generate, random } from './world.js';

export const VERSION = 1;
export const EMPTY = 0, TREE = 1, ROAD = 2, HOUSE = 3, WORK = 4, FIELD = 5, TURBINE = 6, PARK = 7, SCHOOL = 8, DIKE = 9, BRIDGEHEAD = 10;
export const COST = { [ROAD]: 10, [HOUSE]: 60, [WORK]: 90, [FIELD]: 50, [TURBINE]: 350, [PARK]: 80, [SCHOOL]: 900, [DIKE]: 25 };
export const NAME = { [ROAD]: 'Weg', [HOUSE]: 'Huis', [WORK]: 'Bedrijf', [FIELD]: 'Akker', [TURBINE]: 'Windmolen', [PARK]: 'Park', [SCHOOL]: 'School', [DIKE]: 'Dijk', [TREE]: 'Bomen', [BRIDGEHEAD]: 'Brughoofd', [EMPTY]: 'Leeg land' };
const UPKEEP = { [ROAD]: .02, [FIELD]: .1, [TURBINE]: .7, [PARK]: .25, [SCHOOL]: 3, [DIKE]: .02 };
export const PEOPLE = [0, 6, 16, 34], JOBS = [0, 4, 10, 20];
const HOUSE_POWER = [0, 1, 2, 4], WORK_POWER = [0, 2, 4, 8];
export const FOOD_YIELD = [16, 8], POWER_YIELD = [22, 40];      // north: fertile clay, south: windy hills
export const PARK_REACH = 4, SCHOOL_REACH = 9;
export const PROJECTS = {
  bridge: { name: 'Brug', cost: 1500, text: 'Voedsel en werk delen' },
  cable: { name: 'Stroomkabel', cost: 2500, text: 'Stroom delen' },
  barrier: { name: 'Stormvloedkering', cost: 14000, text: 'Nooit meer overstroming' },
};
export const GOALS = [
  { text: 'Ieder 40 inwoners', done: (s) => s.city.every((c) => c.people >= 40) },
  { text: 'Bouw samen de brug', done: (s) => built(s, 'bridge') },
  { text: 'Leg samen de stroomkabel', done: (s) => built(s, 'cable') },
  { text: 'Ieder 200 inwoners', done: (s) => s.city.every((c) => c.people >= 200) },
  { text: 'Bouw samen de stormvloedkering', done: (s) => built(s, 'barrier') },
  { text: 'Ieder 800 inwoners', done: (s) => s.city.every((c) => c.people >= 800) },
];
export const STORM_EVERY = 170, STORM_WARNING = 45, STORM_FIRST = 300;
export const START_MONEY = 2500, MAX_MONEY = 1e7;

export const built = (s, key) => s.projects[key][0] && s.projects[key][1];
const newCity = (name) => ({ name, money: START_MONEY, people: 0, jobs: 0, workers: 0, employed: 0, happy: 80, income: 0, power: [0, 0], food: [0, 0], trade: 0 });

export function create(seed = 1, names = ['Noorderdam', 'Zuiderveen']) {
  const { ground, trees } = generate(seed);
  const s = { version: VERSION, seed, tick: 0, paused: false, speed: 1, ground, type: trees, level: new Uint8Array(N), progress: new Uint8Array(N), wet: new Uint8Array(N),
    city: [newCity(names[0]), newCity(names[1])], projects: { bridge: [0, 0], cable: [0, 0], barrier: [0, 0] }, goals: 0, storm: { at: STORM_FIRST, strength: 2 }, events: [], eventId: 0 };
  // A road runs from the edge of the map to the future bridge, so both towns have a place to start.
  for (let z = riverTop(BRIDGE_X) - 5; z < riverTop(BRIDGE_X); z++) s.type[idx(BRIDGE_X, z)] = ROAD;
  for (let z = riverTop(BRIDGE_X) + RIVER_WIDTH; z < riverTop(BRIDGE_X) + RIVER_WIDTH + 5; z++) s.type[idx(BRIDGE_X, z)] = ROAD;
  s.type[idx(BRIDGE_X, riverTop(BRIDGE_X) - 1)] = BRIDGEHEAD;
  s.type[idx(BRIDGE_X, riverTop(BRIDGE_X) + RIVER_WIDTH)] = BRIDGEHEAD;
  measure(s);
  return s;
}

const say = (s, kind, text, extra = {}) => { s.events.push({ id: ++s.eventId, kind, text, ...extra }); if (s.events.length > 12) s.events.shift(); };
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];
export const hasRoad = (s, x, z) => SIDES.some(([a, b]) => inside(x + a, z + b) && (s.type[idx(x + a, z + b)] === ROAD || s.type[idx(x + a, z + b)] === BRIDGEHEAD));

export function near(s, x, z, type, reach) {
  for (let b = -reach; b <= reach; b++) for (let a = -reach; a <= reach; a++) {
    if (a * a + b * b > reach * reach + 1 || !inside(x + a, z + b)) continue;
    const i = idx(x + a, z + b);
    if (s.type[i] === type && !s.wet[i] && bankOf(x + a, z + b) === bankOf(x, z)) return true;
  }
  return false;
}

// Adds up both towns and lets a surplus cross the river when the bridge or the cable is there.
export function measure(s) {
  const sums = [0, 1].map(() => ({ people: 0, jobs: 0, powerUse: 0, powerMade: 0, foodMade: 0, upkeep: 0, homes: 0, parkHomes: 0 }));
  for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
    const i = idx(x, z), t = s.type[i]; if (t < ROAD) continue;
    const b = bankOf(x, z), m = sums[b], dry = !s.wet[i], l = s.level[i];
    m.upkeep += UPKEEP[t] || 0;
    if (t === HOUSE) { m.people += PEOPLE[l]; m.powerUse += HOUSE_POWER[l]; if (l) { m.homes++; if (near(s, x, z, PARK, PARK_REACH)) m.parkHomes++; } }
    else if (t === WORK) { if (dry) m.jobs += JOBS[l]; m.powerUse += WORK_POWER[l]; }
    else if (t === FIELD && dry) m.foodMade += FOOD_YIELD[b];
    else if (t === TURBINE && dry) m.powerMade += POWER_YIELD[b];
    else if (t === SCHOOL) m.powerUse += 4;
  }
  const share = (made, need, open) => {
    const have = [made[0], made[1]], sent = [0, 0];
    if (open) for (const b of [0, 1]) { const o = 1 - b, give = Math.max(0, Math.min(made[b] - need[b], need[o] - made[o])); have[o] += give; have[b] -= give; sent[b] = give; }
    return [have, sent];
  };
  const powerNeed = sums.map((m) => m.powerUse), foodNeed = sums.map((m) => Math.ceil(m.people / 4)), workers = sums.map((m) => Math.round(m.people / 2));
  const [power, powerSent] = share(sums.map((m) => m.powerMade), powerNeed, built(s, 'cable'));
  const [food, foodSent] = share(sums.map((m) => m.foodMade), foodNeed, built(s, 'bridge'));
  const [jobs] = share(sums.map((m) => m.jobs), workers, built(s, 'bridge'));
  sums.forEach((m, b) => {
    const c = s.city[b];
    Object.assign(c, { people: m.people, jobs: m.jobs, workers: workers[b], employed: Math.min(workers[b], jobs[b]), power: [power[b], powerNeed[b]], food: [food[b], foodNeed[b]], trade: Math.round((powerSent[b] + foodSent[b]) * .2 * 10) / 10 });
    let happy = 100;
    if (power[b] < powerNeed[b]) happy -= 30;
    if (food[b] < foodNeed[b]) happy -= 30;
    if (workers[b]) happy -= 20 * (1 - c.employed / workers[b]);
    if (m.homes) happy -= 20 * (1 - m.parkHomes / m.homes);
    c.happy = Math.round(happy);
    c.income = Math.round((m.people * .065 * (.5 + happy / 200) + c.employed * .1 + c.trade - m.upkeep) * 10) / 10;
  });
}

// What still stops a house or business from growing. null means that it can grow.
export function obstacle(s, x, z) {
  const i = idx(x, z), t = s.type[i], l = s.level[i], c = s.city[bankOf(x, z)];
  if (t !== HOUSE && t !== WORK) return null;
  if (s.wet[i]) return 'Staat onder water';
  if (!hasRoad(s, x, z)) return 'Heeft een weg ernaast nodig';
  if (l === 3) return 'Is helemaal volgroeid';
  if (c.power[0] <= c.power[1]) return 'Wacht op meer stroom';
  if (t === HOUSE) {
    if (c.food[0] <= c.food[1]) return 'Wacht op meer voedsel';
    if (c.people >= 30 && c.workers > c.employed + 10) return 'Wacht op meer werk';
    if (l >= 1 && !near(s, x, z, PARK, PARK_REACH)) return 'Wil een park in de buurt';
    if (l >= 2 && !near(s, x, z, SCHOOL, SCHOOL_REACH)) return 'Wil een school in de buurt';
  } else {
    if (c.jobs > c.workers + 12) return 'Wacht op meer inwoners';
    if (l >= 1 && c.people < 60) return 'Groeit verder vanaf 60 inwoners';
    if (l >= 2 && c.people < 200) return 'Groeit verder vanaf 200 inwoners';
  }
  return null;
}

// Tiles that a storm would reach: water spreads over land until a dike stops it.
export function floodReach(s, strength) {
  const dist = new Int16Array(N).fill(-1), queue = [];
  for (let i = 0; i < N; i++) if (s.ground[i] === RIVER) { dist[i] = 0; queue.push(i); }
  for (let q = 0; q < queue.length; q++) {
    const i = queue[q], x = i % W, z = (i / W) | 0;
    for (const [a, b] of SIDES) {
      if (!inside(x + a, z + b)) continue;
      const j = idx(x + a, z + b), reach = bankOf(x + a, z + b) === NORTH ? strength + 1 : strength - 1;   // the polder lies low
      if (dist[j] >= 0 || s.type[j] === DIKE || s.type[j] === BRIDGEHEAD || dist[i] + 1 > reach) continue;
      dist[j] = dist[i] + 1; queue.push(j);
    }
  }
  return queue.filter((i) => dist[i] > 0);
}

function storm(s) {
  const strength = s.storm.strength;
  s.storm.at = s.tick + STORM_EVERY + Math.floor(random(s.seed + s.tick)() * 50);
  s.storm.strength = Math.min(4, strength + (s.tick > 700 ? 1 : 0));
  if (built(s, 'barrier')) return say(s, 'good', 'Storm op zee! De stormvloedkering houdt al het water tegen.');
  const damage = [0, 0];
  for (const i of floodReach(s, strength)) {
    s.wet[i] = 25;
    const t = s.type[i];
    if (t >= HOUSE && t !== DIKE) damage[bankOf(i % W, (i / W) | 0)]++;
    if ((t === HOUSE || t === WORK) && s.level[i] > 1) s.level[i]--;
    if (t === HOUSE || t === WORK) s.progress[i] = 0;
  }
  for (const b of [0, 1]) say(s, damage[b] ? 'bad' : 'good', damage[b] ? `Overstroming in ${s.city[b].name}! ${damage[b] === 1 ? 'Eén gebouw staat' : damage[b] + ' gebouwen staan'} onder water.` : `Storm! In ${s.city[b].name} is geen gebouw geraakt.`);
}

export function step(s) {
  if (s.paused) return;
  s.tick++;
  if (!built(s, 'barrier') && s.tick === s.storm.at - STORM_WARNING) say(s, 'warn', 'Stormwaarschuwing! Kijk waar het water kan komen en bouw dijken langs de oever.');
  if (s.tick >= s.storm.at) storm(s);
  for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
    const i = idx(x, z), t = s.type[i];
    if (s.wet[i]) s.wet[i]--;
    if ((t !== HOUSE && t !== WORK) || s.level[i] === 3 || obstacle(s, x, z)) continue;
    const speed = [12, 4, 2.2][s.level[i]] * (.4 + s.city[bankOf(x, z)].happy / 160) * (.8 + ((x * 7 + z * 13) % 5) * .1);
    const p = s.progress[i] + speed;
    if (p >= 100) { s.level[i]++; s.progress[i] = 0; measure(s); } else s.progress[i] = p;
  }
  measure(s);
  for (const c of s.city) c.money = Math.max(0, Math.min(MAX_MONEY, c.money + c.income));
  checkGoals(s);
}

function checkGoals(s) {
  while (s.goals < GOALS.length && GOALS[s.goals].done(s)) {
    s.goals++;
    for (const c of s.city) c.money += 300;
    say(s, 'goal', s.goals === GOALS.length ? 'Jullie hebben samen de Deltastad gebouwd! Alle doelen zijn gehaald.' : `Doel gehaald: ${GOALS[s.goals - 1].text}. Jullie krijgen allebei €300.`, s.goals === GOALS.length ? { final: true } : {});
  }
}

const no = (text) => ({ ok: false, text });
export function canBuild(s, bank, x, z, type) {
  if (!inside(x, z)) return no('Dat ligt buiten de kaart');
  const i = idx(x, z), t = s.type[i];
  if (s.ground[i] !== LAND) return no('Hier is water');
  if (bankOf(x, z) !== bank) return no('Dit is de oever van je medespeler');
  if (t === BRIDGEHEAD) return no('Hier komt de brug');
  if (type === EMPTY) return t === EMPTY ? no('Hier staat niets') : { ok: true };
  if (t !== EMPTY && t !== TREE) return no(t === type ? 'Dat staat hier al' : 'Hier staat al iets. Sloop het eerst');
  if (s.city[bank].money < COST[type]) return no('Daar heb je nog niet genoeg geld voor');
  return { ok: true };
}

const int = (v, max) => Number.isInteger(v) && v >= 0 && v < max;
export const cleanName = (v) => (typeof v === 'string' ? v.replace(/[^\p{L}\p{N} '\-]/gu, '').trim().slice(0, 18) : '');

// Commands may come from the other device, so everything is checked here. `bank` comes from the connection, never from the command.
export function command(s, bank, c) {
  if (!c || typeof c !== 'object' || (bank !== 0 && bank !== 1)) return no('Onbekende opdracht');
  const city = s.city[bank];
  switch (c.do) {
    case 'build': {
      if (!(c.type === EMPTY || Object.hasOwn(COST, c.type)) || !Array.isArray(c.tiles) || !c.tiles.length || c.tiles.length > 64 || !c.tiles.every((i) => int(i, N))) return no('Onbekende opdracht');
      let count = 0, last = null;
      for (const i of c.tiles) {
        const r = canBuild(s, bank, i % W, (i / W) | 0, c.type);
        if (!r.ok) { last = r; continue; }
        if (c.type === EMPTY) city.money += Math.floor((COST[s.type[i]] || 0) / 4); else city.money -= COST[c.type];
        s.type[i] = c.type; s.level[i] = 0; s.progress[i] = 0; count++;
      }
      if (!count) return last;
      measure(s);
      return { ok: true, count };
    }
    case 'fund': {
      if (typeof c.project !== 'string' || !Object.hasOwn(PROJECTS, c.project)) return no('Onbekende opdracht');
      const p = PROJECTS[c.project], halves = s.projects[c.project];
      if (halves[bank]) return no('Jouw helft staat er al');
      if (city.money < p.cost) return no(`Jouw helft kost €${p.cost}`);
      city.money -= p.cost; halves[bank] = 1;
      say(s, 'good', built(s, c.project) ? `${p.name} klaar! ${p.text}.` : `${city.name} heeft een helft gebouwd van: ${p.name}. Nu de overkant nog.`);
      measure(s); checkGoals(s);
      return { ok: true };
    }
    case 'gift': {
      if (c.amount !== 100 && c.amount !== 500) return no('Onbekende opdracht');
      if (city.money < c.amount) return no('Zoveel geld heb je niet');
      city.money -= c.amount; s.city[1 - bank].money += c.amount;
      say(s, 'good', `${city.name} stuurt €${c.amount} naar ${s.city[1 - bank].name}.`);
      return { ok: true };
    }
    case 'pause': s.paused = c.on === true; return { ok: true };
    case 'speed': if (c.value !== 1 && c.value !== 2) return no('Onbekende opdracht'); s.speed = c.value; return { ok: true };
    case 'rename': { const name = cleanName(c.name); if (!name) return no('Kies een naam met letters'); city.name = name; return { ok: true }; }
    case 'point': if (!int(c.tile, N)) return no('Onbekende opdracht'); say(s, 'point', `${city.name} wijst iets aan.`, { tile: c.tile, bank }); return { ok: true };
    default: return no('Onbekende opdracht');
  }
}

// One useful hint at a time, most urgent first.
export function advice(s, bank) {
  const c = s.city[bank], count = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]; let roadless = 0, wantsPark = 0, wantsSchool = 0;
  for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) if (bankOf(x, z) === bank) {
    const i = idx(x, z), t = s.type[i]; count[t]++;
    if (t !== HOUSE && t !== WORK) continue;
    const o = obstacle(s, x, z);
    if (!hasRoad(s, x, z)) roadless++; else if (o?.includes('park')) wantsPark++; else if (o?.includes('school')) wantsSchool++;
  }
  const stormIn = s.storm.at - s.tick;
  if (stormIn <= STORM_WARNING && !built(s, 'barrier')) {
    const hit = floodReach(s, s.storm.strength).filter((i) => s.type[i] >= HOUSE && bankOf(i % W, (i / W) | 0) === bank).length;
    return hit ? `Storm over ${stormIn} dagen! ${hit === 1 ? 'Eén gebouw loopt' : hit + ' gebouwen lopen'} gevaar. Bouw een rij dijken langs het water.` : `Storm over ${stormIn} dagen. Je gebouwen staan veilig.`;
  }
  if (!count[TURBINE]) return 'Begin met een windmolen. Zonder stroom groeit er niets.';
  if (!count[FIELD]) return 'Leg een akker aan, dan is er eten.';
  if (!count[HOUSE]) return 'Zet huizen direct naast de weg.';
  if (!count[WORK]) return 'Mensen willen werk. Zet een bedrijf naast de weg.';
  if (roadless) return 'Er staat een gebouw zonder weg. Leg er een weg naast.';
  if (c.power[0] <= c.power[1]) return 'De stroom is op. Bouw een windmolen' + (bank === NORTH && !built(s, 'cable') ? ' of leg samen de stroomkabel.' : '.');
  if (c.food[0] <= c.food[1]) return 'Er is te weinig eten. Leg een akker aan' + (bank === SOUTH && !built(s, 'bridge') ? ' of bouw samen de brug.' : '.');
  if (c.people >= 30 && c.workers > c.employed + 10) return 'Er is te weinig werk. Bouw een bedrijf.';
  if (wantsPark) return 'Huizen willen een park in de buurt. Dan worden ze groter.';
  if (wantsSchool && c.people >= 80) return 'Huizen willen een school in de buurt. Dan worden ze nog groter.';
  const open = Object.keys(PROJECTS).find((k) => !s.projects[k][bank]);
  if (open && c.money >= PROJECTS[open].cost) return `Je hebt genoeg geld voor jouw helft: ${PROJECTS[open].name}. Kijk bij Samen.`;
  if (c.jobs > c.workers + 12) return 'Er is genoeg werk. Bouw meer huizen.';
  return s.goals < GOALS.length ? `Volgende doel: ${GOALS[s.goals].text}.` : 'Alle doelen zijn gehaald. Bouw lekker verder!';
}

// ---- Saving and sending -------------------------------------------------------------------------
const ARRAYS = ['ground', 'type', 'level', 'progress', 'wet'], LIMIT = { ground: 2, type: 10, level: 3, progress: 99, wet: 25 };
const toText = (a) => btoa(String.fromCharCode(...a));
export const pack = (s) => ({ ...s, ...Object.fromEntries(ARRAYS.map((k) => [k, toText(s[k])])) });

// Rebuilds a state from storage or from the other device. Returns null when anything is off.
export function unpack(o) {
  try {
    if (!o || o.version !== VERSION) return null;
    const num = (v, min = -1e9, max = 1e9) => { if (typeof v !== 'number' || !(v >= min && v <= max)) throw new Error('number'); return v; };
    const pair = (p, min, max) => [num(p[0], min, max), num(p[1], min, max)];
    const s = { version: VERSION, seed: num(o.seed), tick: num(o.tick, 0), paused: o.paused === true, speed: o.speed === 2 ? 2 : 1, goals: num(o.goals, 0, GOALS.length), eventId: num(o.eventId, 0), storm: { at: num(o.storm.at, 0), strength: num(o.storm.strength, 1, 4) } };
    for (const k of ARRAYS) {
      if (typeof o[k] !== 'string' || o[k].length > N * 2) throw new Error(k);
      s[k] = Uint8Array.from(atob(o[k]), (c) => c.charCodeAt(0));
      if (s[k].length !== N || s[k].some((v) => v > LIMIT[k])) throw new Error(k);
    }
    s.city = [0, 1].map((b) => { const c = o.city[b], r = newCity(cleanName(c.name) || 'Stad'); for (const k of ['money', 'people', 'jobs', 'workers', 'employed', 'happy', 'income', 'trade']) r[k] = num(c[k]); r.power = pair(c.power); r.food = pair(c.food); return r; });
    s.projects = Object.fromEntries(Object.keys(PROJECTS).map((k) => [k, pair(o.projects[k], 0, 1)]));
    if (!Array.isArray(o.events) || o.events.length > 12) throw new Error('events');
    s.events = o.events.map((e) => ({ id: num(e.id, 0), kind: ['good', 'bad', 'warn', 'goal', 'point'].includes(e.kind) ? e.kind : 'good', text: String(e.text).slice(0, 200), ...(e.final === true && { final: true }), ...(int(e.tile, N) && { tile: e.tile, bank: e.bank === 1 ? 1 : 0 }) }));
    return s;
  } catch { return null; }
}
