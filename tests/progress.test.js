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
  assert.deepEqual(p.words.x, { level: 2, due: 101 });
});
test('fout gaat van elk niveau terug naar 1 en komt vandaag terug', () => {
  for (const level of [0, 1, 2, 3, 4, 5]) {
    const p = fresh();
    if (level) p.words.x = { level, due: 150 };
    assert.equal(P.answer(p, 'x', false, 100), 1);
    assert.deepEqual(p.words.x, { level: 1, due: 100 });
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
test('herhaalronde: 8 tot 12 vragen, eerst wat aan de beurt is, geen dubbele', () => {
  const p = fresh();
  lessons.forEach((l) => done(p, l, 100));
  const round = P.reviewRound(p, lessons, 100);
  assert.equal(round.length, 12);
  assert.equal(new Set(round.map((r) => r.word.fr)).size, 12);
  Object.values(p.words).forEach((w) => { w.level = 3; w.due = 200; });
  p.words.b2.due = 90; p.words.c1.due = 95;
  const small = P.reviewRound(p, lessons, 100);
  assert.equal(small.length, 8);
  assert.ok(['b2', 'c1'].every((k) => small.some((r) => r.word.fr === k)));
  assert.deepEqual(P.dueWords(p, lessons, 100).map((w) => w.fr), ['b2', 'c1']);
});
test('herhaalronde: niets geleerd is leeg, een les is alleen die les', () => {
  const p = fresh();
  assert.equal(P.reviewRound(p, lessons, 100).length, 0);
  done(p, lessons[0], 100);
  assert.equal(P.reviewRound(p, lessons, 100).length, 4);
});
test('oefenvorm: nieuw is luisteren, later ook zeggen en lezen', () => {
  const forms = (level) => new Set([0, 1, 2, 3, 4, 5].map((i) => P.formFor(level, i)));
  assert.deepEqual(forms(1), new Set(['listen']));
  assert.deepEqual(forms(2), new Set(['recall', 'listen']));
  for (const level of [3, 4, 5]) assert.deepEqual(forms(level), new Set(['recall', 'read', 'listen']));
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
  assert.deepEqual(data.settings, { judge: 'off', allOpen: false });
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
