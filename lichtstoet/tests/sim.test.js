/* Run with: node --test tests/   Plays every level with its scripted solution. */
const test = require('node:test');
const assert = require('node:assert');
require('../src/levels.js');
require('../src/sim.js');
require('../src/compose.js');
require('../src/levels-more.js');
const { LEVELS, Sim } = globalThis.LS;

function play(level) {
  const sim = new Sim(level), todo = level.solution.map((s) => ({ ...s, done: new Set() })), named = {};
  const trace = [];
  for (let t = 0; t < 60 * 60 * 6 && !sim.finished; t++) {
    for (const w of sim.walkers) {
      const rule = todo[0];
      if (!rule) break;
      const next = rule.all ? todo.filter((r) => r.all) : [rule];
      for (const r of next) {
        if (w.gone || r.done.has(w.id) || w.id < (r.after || 0) || (r.who !== undefined && w.id !== r.who)) continue;
        if (r.quiet && sim.walkers.some((b) => b.state === 'build')) continue;
        if (w.x < r.x[0] || w.x > r.x[1] || w.y < r.y[0] || w.y > r.y[1] || w.state !== 'walk' || w.dir !== (r.dir || 1)) continue;
        const ok = r.skill === 'mark' ? true : r.skill === 'release' ? sim.assign(named[r.of], 'blocker') : sim.assign(w.id, r.skill);
        if (!ok) continue;
        if (r.id) named[r.id] = w.id;
        trace.push(`${sim.tick}:${r.skill}#${w.id}@${w.x | 0},${w.y | 0}`);
        r.done.add(w.id);
        if (!r.all || r.done.size === level.count) todo.splice(todo.indexOf(r), 1);
      }
    }
    sim.step();
  }
  return { sim, trace, left: todo.map((r) => r.skill) };
}

for (const level of LEVELS) {
  test(`haalbaar: ${level.name}`, () => {
    const { sim, trace, left } = play(level);
    const info = `thuis ${sim.home}/${level.need}, kwijt ${sim.lost}, ticks ${sim.tick}, over [${left}] ${trace.join(' ')}`;
    if (process.env.VERBOSE) console.log(level.name, info);
    assert.ok(sim.won, info + ' ' + JSON.stringify(sim.walkers.filter((w) => !w.gone).slice(0, 4)));
  });
  test(`niet vanzelf gewonnen: ${level.name}`, () => {
    const sim = new Sim(level);
    for (let t = 0; t < 9000 && !sim.finished; t++) sim.step();
    assert.ok(!sim.won);
  });
}

test('terugspoelen geeft exact dezelfde toestand', () => {
  const a = play(LEVELS[1]).sim, tick = 1500;
  const b = Sim.rewind(a, tick), c = Sim.rewind(a, tick + 400), d = Sim.rewind(c, tick);
  assert.deepStrictEqual(b.walkers, d.walkers);
  assert.deepStrictEqual(b.stock, d.stock);
  assert.ok(Buffer.from(b.mask).equals(Buffer.from(d.mask)));
});

test('hulp raakt op en basalt is niet te graven', () => {
  const sim = new Sim(LEVELS[2]);
  sim.mask.fill(2);
  const before = sim.mask.slice();
  sim.carve(500, 400, 20, 20, 420);
  assert.deepStrictEqual(sim.mask, before);
  sim.stock.builder = 0;
  sim.walkers.push({ id: 0, x: 200, y: 479, state: 'walk', dir: 1 });
  assert.strictEqual(sim.assign(0, 'builder'), false);
});
