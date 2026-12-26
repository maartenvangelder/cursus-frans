// node --test tests/progress.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../progress.js');

const lesson = (id, n = 4) => ({ id, words: Array.from({ length: n }, (_, i) => ({ fr: `${id}${i}` })) });
const lessons = [lesson('a'), lesson('b'), lesson('c'), lesson('d', 6)];
const fresh = () => P.newProfile('Test', '🐱');
const storage = (init = {}) => { const m = { ...init }; return { getItem: (k) => m[k] ?? null, setItem: (k, v) => { m[k] = v; }, m }; };
const done = (p, l, day) => { for (const w of l.words) P.answer(p, w.fr, true, day); return P.finishLesson(p, l, day); };

test('een woord komt terug na 0, 1, 3, 7 en 14 dagen en blijft op niveau 5', () => {
  const p = fresh();
  let day = 100;
  for (const [level, wait] of [[1, 0], [2, 1], [3, 3], [4, 7], [5, 14], [5, 14]]) {
    assert.equal(P.answer(p, 'x', true, day), level);
    assert.equal(p.words.x.due, day + wait);
    if (wait) assert.equal(P.isDue(p, 'x', day + wait - 1), false);
    assert.equal(P.isDue(p, 'x', day + wait), true);
    day += wait;
  }
});
test('te vroeg oefenen geeft geen hoger niveau en schuift de planning niet op', () => {
  const p = fresh();
  P.answer(p, 'x', true, 100); P.answer(p, 'x', true, 100);
  assert.equal(P.answer(p, 'x', true, 100), 2);
  assert.equal(p.words.x.level, 2);
  assert.equal(p.words.x.due, 101);
});
test('fout gaat van elk niveau terug naar 1 en komt vandaag terug', () => {
  for (const level of [0, 1, 2, 3, 4, 5]) {
    const p = fresh();
    if (level) p.words.x = { level, due: 150 };
    assert.equal(P.answer(p, 'x', false, 100), 1);
    assert.equal(p.words.x.level, 1);
    assert.equal(p.words.x.due, 100);
  }
});
test('lang wegblijven kost niets', () => {
  const p = fresh();
  p.words.x = { level: 4, due: 100 };
  assert.equal(P.answer(p, 'x', true, 400), 5);
});
test('sterren: 1 gedaan, 2 alles niveau 2, 3 alles niveau 3, en nooit terug', () => {
  const p = fresh();
  assert.equal(P.updateStars(p, lessons[0]), 0);
  assert.equal(done(p, lessons[0], 100), 1);
  lessons[0].words.forEach((w) => P.answer(p, w.fr, true, 100));
  assert.equal(P.updateStars(p, lessons[0]), 2);
  lessons[0].words.slice(1).forEach((w) => P.answer(p, w.fr, true, 101));
  assert.equal(P.updateStars(p, lessons[0]), 2);
  P.answer(p, 'a0', true, 101);
  assert.equal(P.updateStars(p, lessons[0]), 3);
  P.answer(p, 'a0', false, 101);
  assert.equal(P.updateStars(p, lessons[0]), 3);
});
test('een les afmaken met fouten telt als gedaan', () => {
  const p = fresh();
  P.answer(p, 'a0', false, 100);
  assert.equal(P.finishLesson(p, lessons[0], 100), 1);
  assert.equal(P.levelOf(p, 'a3'), 1);
});
test('lessen gaan een voor een open; eerder gedane lessen blijven open', () => {
  const p = fresh();
  const open = () => lessons.map((_, i) => P.isOpen(p, lessons, i));
  assert.deepEqual(open(), [true, false, false, false]);
  done(p, lessons[0], 100);
  assert.deepEqual(open(), [true, true, false, false]);
  p.lessons.c = 1;
  assert.deepEqual(open(), [true, true, true, true]);
});
test('herhaalronde: 6 tot 10 woorden, lastigste voorop, geen dubbele', () => {
  const p = fresh();
  lessons.forEach((l) => done(p, l, 100));
  const round = P.reviewRound(p, lessons, 100);
  assert.equal(round.length, 10);
  assert.equal(new Set(round.map((r) => r.word.fr)).size, 10);
  Object.values(p.words).forEach((w) => { w.level = 3; w.due = 200; });
  p.words.b2.due = 90; p.words.c1.due = 95; p.words.a1.due = 100; p.words.d3.due = 99;
  p.words.a1.ease = 1.6; p.words.d3.ease = 1.3; p.words.a2.ease = 1.3;
  assert.deepEqual(P.dueWords(p, lessons, 100).map((w) => w.fr), ['d3', 'a1', 'b2', 'c1']);
  const small = P.reviewRound(p, lessons, 100).map((x) => x.word.fr);
  assert.equal(small.length, 6);
  assert.deepEqual(small.slice(0, 4), ['d3', 'a1', 'b2', 'c1']);
  assert.equal(P.reviewRound(p, lessons, 100, () => 0)[4].word.fr, 'a2');
});
test('moeilijkheid: fout maakt lastiger, goed weer makkelijker, binnen de grenzen', () => {
  const p = fresh();
  P.answer(p, 'x', true, 100);
  assert.equal(p.words.x.ease, 2.5);
  P.answer(p, 'x', false, 100);
  assert.equal(p.words.x.ease, 2.2);
  P.answer(p, 'x', true, 100);
  assert.equal(p.words.x.ease, 2.3);
  for (let i = 0; i < 9; i++) P.answer(p, 'x', false, 100);
  assert.equal(p.words.x.ease, 1.3);
  assert.deepEqual([p.words.x.right, p.words.x.wrong, p.words.x.last], [2, 10, 100]);
  let day = 100;
  for (let i = 0; i < 20; i++) { P.answer(p, 'x', true, day); day = p.words.x.due; }
  assert.equal(p.words.x.ease, 2.5);
});
test('lastige woorden komen eerder terug dan makkelijke', () => {
  const wait = (ease, level) => { const p = fresh(); p.words.x = { level: level - 1, due: 100, ease }; P.answer(p, 'x', true, 100); return p.words.x.due - 100; };
  assert.deepEqual([2, 3, 4, 5].map((l) => wait(2.5, l)), [1, 3, 7, 14]);
  assert.deepEqual([2, 3, 4, 5].map((l) => wait(1.3, l)), [1, 2, 4, 8]);
});
test('herhaling binnen een ronde: telt mee voor de reeks, niet voor het niveau', () => {
  const p = fresh();
  P.answer(p, 'x', false, 100);
  P.answer(p, 'x', true, 100, { again: true });
  assert.deepEqual([p.words.x.level, p.words.x.streak, p.words.x.ease], [1, 1, 2.2]);
  P.answer(p, 'x', false, 100, { again: true });
  assert.deepEqual([p.words.x.level, p.words.x.streak, p.words.x.wrong], [1, 0, 2]);
});
test('schatje wordt een sticker na 3 keer achter elkaar goed', () => {
  const p = fresh();
  for (let i = 0; i < 5; i++) P.answer(p, 'makkelijk', true, 100);
  assert.deepEqual(p.stickers, []);
  P.answer(p, 'x', false, 100);
  assert.deepEqual(P.treasures(p), ['x']);
  P.answer(p, 'x', true, 100); P.answer(p, 'x', true, 101); P.answer(p, 'x', false, 102);
  P.answer(p, 'x', true, 102); P.answer(p, 'x', true, 103);
  assert.deepEqual(p.stickers, []);
  P.answer(p, 'x', true, 104);
  assert.deepEqual([p.stickers, P.treasures(p)], [['x'], []]);
  P.answer(p, 'x', false, 105);
  assert.deepEqual([p.stickers, P.treasures(p)], [['x'], ['x']]);
  for (let i = 0; i < 3; i++) P.answer(p, 'x', true, 106);
  assert.deepEqual(p.stickers, ['x']);
});
test('ouderoverzicht: alleen woorden met fouten, lastigste eerst, hooguit 10', () => {
  const p = fresh();
  P.answer(p, 'goed', true, 100);
  P.answer(p, 'een', false, 100);
  for (let i = 0; i < 3; i++) P.answer(p, 'drie', false, 100);
  assert.deepEqual(P.hardest(p).map((w) => [w.fr, w.wrong]), [['drie', 3], ['een', 1]]);
  for (let i = 0; i < 12; i++) P.answer(p, `w${i}`, false, 100);
  assert.equal(P.hardest(p).length, 10);
});
test('voortgang wissen raakt alleen die speler en houdt naam en dier', () => {
  const a = fresh(); const b = fresh();
  done(a, lessons[0], 100); done(b, lessons[0], 100); P.practised(a, 100); a.stickers.push('a0');
  const { id } = a;
  P.resetProgress(a);
  assert.deepEqual(a, { id, name: 'Test', animal: '🐱', words: {}, lessons: {}, stories: {}, days: [], stickers: [] });
  assert.equal(P.isDone(b, lessons[0]), true);
});
test('voortgang van de vorige versie en onzin in de opslag worden netjes aangevuld', () => {
  const words = { a0: { level: 3, due: 120 }, a1: { level: 'x', due: 1 }, a2: null, a3: { level: 2, due: 100, ease: 99, wrong: -4, streak: 'q' } };
  const s = storage({ [P.KEY]: JSON.stringify({ profiles: [{ id: '1', name: 'Oud', animal: '🐱', words, lessons: { a: 1 }, days: 'x' }] }) });
  const [p] = P.load(s).data.profiles;
  assert.deepEqual(p.words.a0, { level: 3, due: 120, right: 0, wrong: 0, streak: 0, ease: 2.5, last: 0, treasure: false });
  assert.deepEqual(Object.keys(p.words), ['a0', 'a3']);
  assert.deepEqual([p.words.a3.ease, p.words.a3.wrong, p.words.a3.streak], [2.5, 0, 0]);
  assert.deepEqual([p.days, p.stickers, p.lessons], [[], [], { a: 1 }]);
  assert.equal(P.reviewRound(p, lessons, 130).length, 2);
});
test('kapotte JSON: de app begint opnieuw en bewaart een kopie', () => {
  const s = storage({ [P.KEY]: '{"profiles":[{"id"' });
  assert.deepEqual(P.load(s).data.profiles, []);
  assert.equal(s.m[`${P.KEY}-broken`], '{"profiles":[{"id"');
});
test('volgende les: eerste die niet gedaan is, dan het verhaal van een afgeronde wereld', () => {
  const p = fresh();
  const worlds = [{ id: 'w1', lessons: ['a', 'b'], story: {} }, { id: 'w2', lessons: ['c', 'd'] }];
  assert.deepEqual(P.nextUp(p, worlds), { lesson: 'a' });
  p.lessons.b = 1; p.lessons.c = 1;
  assert.deepEqual(P.nextUp(p, worlds), { lesson: 'a' });
  p.lessons.a = 1;
  assert.deepEqual(P.nextUp(p, worlds), { story: 'w1' });
  p.stories.w1 = true;
  assert.deepEqual(P.nextUp(p, worlds), { lesson: 'd' });
  p.lessons.d = 1;
  assert.deepEqual(P.nextUp(p, worlds), {});
});
test('oude instelling voor sloten verdwijnt: alles is open', () => {
  const s = storage({ [P.KEY]: '{"settings":{"judge":"normal","allOpen":false},"profiles":[]}' });
  assert.deepEqual(P.load(s).data.settings, { judge: 'normal', inOrder: false });
});
test('herhaalronde: niets geleerd is leeg, een les is alleen die les', () => {
  const p = fresh();
  assert.equal(P.reviewRound(p, lessons, 100).length, 0);
  done(p, lessons[0], 100);
  assert.equal(P.reviewRound(p, lessons, 100).length, 4);
});
test('oefenvorm: nieuw is luisteren, later ook zeggen en lezen, spelletjes altijd', () => {
  const forms = (level) => new Set([0, 1, 2, 3, 4, 5, 6, 7].map((i) => P.formFor(level, i)));
  assert.deepEqual(forms(1), new Set(['balloons', 'feed', 'listen']));
  assert.deepEqual(forms(2), new Set(['recall', 'balloons', 'feed', 'listen']));
  for (const level of [3, 4, 5]) assert.deepEqual(forms(level), new Set(['recall', 'balloons', 'read', 'feed']));
});
test('mix in een les: alleen oude woorden, die aan de beurt zijn eerst', () => {
  const p = fresh();
  assert.deepEqual(P.mixIn(p, lessons, lessons[1], 100, 3), []);
  done(p, lessons[0], 100); done(p, lessons[1], 100);
  Object.values(p.words).forEach((w) => { w.due = 200; });
  p.words.a3.due = 99;
  const mix = P.mixIn(p, lessons, lessons[1], 100, 3).map((w) => w.fr);
  assert.equal(mix[0], 'a3');
  assert.equal(mix.length, 3);
  assert.ok(mix.every((k) => k.startsWith('a')));
});
test('profielen staan los van elkaar en overleven opslaan en laden', () => {
  const s = storage();
  const { data } = P.load(s);
  data.profiles.push(P.newProfile('Eén', '🐱'), P.newProfile('Twee', '🐶'));
  assert.notEqual(data.profiles[0].id, data.profiles[1].id);
  done(data.profiles[0], lessons[0], 100);
  assert.ok(P.save(s, data));
  const again = P.load(s).data;
  assert.deepEqual(again, data);
  assert.equal(P.isDone(again.profiles[0], lessons[0]), true);
  assert.deepEqual(again.profiles[1].words, {});
});
test('oude voortgang: sterren blijven gelijk, voor elk kind, en de oude gegevens blijven staan', () => {
  const old = JSON.stringify({ stars: { a: 3, b: 1, onbekend: 2 }, settings: { mic: false } });
  const s = storage({ [P.LEGACY_KEY]: old });
  const { data, legacy } = P.load(s);
  assert.deepEqual(data.settings, { judge: 'off', inOrder: false });
  assert.equal(P.load(storage()).data.settings.judge, 'soft');
  assert.equal(P.load(storage({ [P.KEY]: '{"settings":{"judge":"x"}}' })).data.settings.judge, 'soft');
  for (const name of ['Eén', 'Twee']) {
    const p = P.takeOver(P.newProfile(name, '🐱'), legacy, lessons, 100);
    assert.deepEqual(p.lessons, { a: 3, b: 1 });
    assert.equal(P.updateStars(p, lessons[0]), 3);
    assert.equal(P.levelOf(p, 'a0'), 3);
    assert.equal(P.isOpen(p, lessons, 2), true);
    data.profiles.push(p);
  }
  P.save(s, data);
  assert.equal(s.m[P.LEGACY_KEY], old);
  assert.ok(P.load(s).legacy);
});
test('kapotte of geblokkeerde opslag laat de app niet crashen', () => {
  for (const bad of ['{', 'null', '5', '{"profiles":7}', '{"profiles":[null,{}]}']) assert.deepEqual(P.load(storage({ [P.KEY]: bad })).data.profiles, []);
  const blocked = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } };
  assert.deepEqual(P.load(blocked).data.profiles, []);
  assert.equal(P.save(blocked, {}), false);
});
test('een dag is een kalenderdag, ook rond middernacht en zomertijd', () => {
  assert.equal(P.dayNumber(new Date(2026, 11, 27, 0, 5)) - P.dayNumber(new Date(2026, 11, 26, 23, 55)), 1);
  assert.equal(P.dayNumber(new Date(2027, 2, 29, 1)) - P.dayNumber(new Date(2027, 2, 28, 1)), 1);
});
test('oefendagen tellen op en gaan nooit terug', () => {
  const p = fresh();
  P.practised(p, 100); P.practised(p, 100);
  assert.equal(P.practised(p, 130), 2);
});
