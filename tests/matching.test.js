// node --test tests/matching.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { matches, sound } = require('../matching.js');
const LESSONS = new Function(`${fs.readFileSync(path.join(__dirname, '../lessons.js'), 'utf8')}; return LESSONS;`)();
const lessonOf = (fr) => LESSONS.find((l) => l.words.some((w) => w.fr === fr));
const check = (fr, heard, level) => {
  const lesson = lessonOf(fr);
  return matches(lesson.words.find((w) => w.fr === fr), [].concat(heard), level, lesson.words);
};

test('elk woord telt op elk niveau, met en zonder lidwoord, accenten, hoofdletters en leestekens', () => {
  for (const w of LESSONS.flatMap((l) => [...l.words, ...l.phrases])) {
    for (const level of ['soft', 'normal', 'strict']) {
      const plain = w.fr.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      for (const h of [w.fr, w.fr.toUpperCase(), `${w.fr} !`, plain, w.fr.replace(/^(le|la|les) |^l'/, '')]) assert.ok(matches(w, [h], level), `${level}: ${w.fr} / ${h}`);
    }
  }
});
test('een ander woord uit dezelfde les telt op geen enkel niveau', () => {
  for (const l of LESSONS) for (const w of l.words) for (const o of l.words) {
    if (o !== w) for (const level of ['soft', 'normal', 'strict']) assert.equal(matches(w, [o.fr], level, l.words), false, `${level}: ${w.fr} / ${o.fr}`);
  }
});
test('lange zinnen en andere lidwoorden', () => {
  assert.ok(check('le chat', 'alors euh le chat voilà'));
  assert.ok(check('le chat', 'un chat'));
  assert.ok(check('la voiture', 'je crois que c\'est la voiture de papa'));
  assert.ok(check("l'arc-en-ciel", 'regarde un arc en ciel'));
  assert.ok(check('la maison', 'maison la'));
});
test('een van de alternatieven is genoeg', () => assert.ok(check('le chien', ['bonjour', 'le sien', 'le chien'])));
test('soepel: klinkt hetzelfde of bijna, maar anders geschreven', () => {
  for (const [fr, ...heard] of [
    ['le chat', 'chah', 'ça', 'chats'], ['le chien', 'chiens', 'sien', 'chine'], ['la vache', 'va', 'vage'], ['le poisson', 'boisson', 'poissons'],
    ['le lapin', 'la pain', 'lapins', 'la peint'], ['le cochon', 'cocher', 'cauchon'], ['le cheval', 'cheveux', 'chevaux'], ["l'oiseau", 'les eaux oiseaux', 'loiseau'],
    ['rouge', 'rouche', 'bouge'], ['vert', 'vers', 'verre', 'fer'], ['jaune', 'chaune', 'jeune'], ['deux', 'dos', 'the'].slice(0, 1).concat('de'),
    ['quatre', 'cadre', 'catre'], ['six', '6', 'si'], ['huit', '8', 'oui'], ['le pain', 'pin', 'bain', 'peint'], ['le lait', 'les', 'laid', 'lait'],
    ['le nez', 'né', 'mes'], ['la main', 'demain', 'maintenant main'], ['la bouche', 'bouge', 'mouche'], ['le pied', 'pierre', 'pieds'], ['la robe', 'robot', 'robes'],
    ['la chaussure', 'chaussures', 'chaud sur'], ['le soleil', 'sommeil', 'soleils'], ['la pluie', 'plus', 'pluies'], ['la neige', 'neiges', 'nage'],
    ['le vélo', 'vélos', 'velo'], ['le train', 'trains', 'très'], ["l'avion", 'avions', 'la vion'], ['la sœur', 'soeur', 'sors'], ['le gâteau', 'gâteaux', 'cadeau'],
    ['la clé', 'clés', 'clef'], ['je joue', 'je joues', 'joue'], ['je dors', 'jador', 'je dort'], ["l'eau", 'lot', 'eau'], ['au revoir', 'aurevoir', 'au voir'],
    ['merci', 'mercy', 'mer si'], ['bonjour', 'bon jour', 'bonsoir'],
  ]) for (const h of heard) assert.ok(check(fr, h), `${fr} / ${h}  (${sound(fr)} / ${sound(h)})`);
});
test('ook soepel keurt niet alles goed', () => {
  for (const [fr, ...heard] of [
    ['le chat', 'bonjour', 'la pomme', 'ordinateur', 'la', 'oui', 'le'], ['la voiture', 'le chat', 'bonjour', 'fromage', 'il fait beau'],
    ['bonjour', 'chocolat', 'merci', 'le', 'il fait beau'], ['la maison', 'vélo', 'chat', 'la', 'bonjour'], ['trois', 'bonjour', 'maison'],
    ['le pantalon', 'chat', 'bonjour', 'merci beaucoup'], ['je mange', 'je', 'vélo', 'je dors'],
  ]) for (const h of heard) assert.equal(check(fr, h), false, `${fr} / ${h}  (${sound(fr)} / ${sound(h)})`);
  assert.equal(matches({ fr: 'le chat' }, []), false);
  assert.equal(matches({ fr: 'le chat' }, ['', ' ', '...']), false);
});
test('strenger is ook echt strenger', () => {
  assert.equal(check('le poisson', 'moisson', 'strict'), false);
  assert.equal(check('la bouche', 'mouche', 'strict'), false);
  assert.ok(check('la bouche', 'mouche', 'normal'));
  assert.equal(check('le lait', 'les', 'normal'), false);
  assert.ok(check('le lait', 'les', 'soft'));
});
