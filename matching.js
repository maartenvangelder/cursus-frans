'use strict';
// Decides whether what the browser heard counts as the word a child tried to say. Pure logic, tested by tests/matching.test.js.
// Recognisers are poor at children's voices and single short words: they write down some other French word that sounds alike.
// So the default ('soft') compares sounds instead of letters.
const Matching = (() => {
  const LEVELS = ['soft', 'normal', 'strict', 'off'];
  const ARTICLES = ['le', 'la', 'les', 'l', 'un', 'une', 'des', 'du'];

  const norm = (s) => s.toLowerCase().replace(/œ/g, 'oe').replace(/ç/g, 's').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  function stripArticle(s) {
    const parts = s.split(' ');
    while (parts.length > 1 && ARTICLES.includes(parts[0])) parts.shift();
    while (parts.length > 1 && ['le', 'la', 'les', 'l'].includes(parts[parts.length - 1])) parts.pop();
    return parts.join(' ');
  }

  // cost(x, y) is what replacing x by y costs, from 0 (same) to 1.
  function distance(a, b, cost = (x, y) => (x === y ? 0 : 1)) {
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) {
      for (let j = 1; j <= b.length; j++) {
        d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost(a[i - 1], b[j - 1]));
      }
    }
    return d[a.length][b.length];
  }
  const similar = (a, b) => 1 - distance(a, b) / Math.max(a.length, b.length, 1);

  // A rough French sound key. Capitals are sounds of more letters: S = ch, A E O = an in on, U = ou, W = oi, Q = eu.
  const DIGITS = { 1: 'un', 2: 'deux', 3: 'trois', 4: 'quatre', 5: 'cinq', 6: 'six', 7: 'sept', 8: 'huit', 9: 'neuf', 10: 'dix' };
  const FIXED = { six: 'sis', dix: 'dis', sept: 'set', cinq: 'sEk', un: 'E', est: 'e', et: 'e', les: 'le', des: 'de', nez: 'ne', pied: 'pie', clef: 'kle', oeil: 'Qi', eau: 'o', oh: 'o' };
  function wordSound(word) {
    const w = DIGITS[word] || word;
    if (FIXED[w]) return FIXED[w];
    let s = w.replace(/(.)\1/g, (m, c) => (c === 's' ? 'ss' : c))
      .replace(/([^aeiou])es?$|([aeiou])e$/, '$1$2_') // a silent e keeps the consonant before it
      .replace(/([^_])(?:[dtpxzsg]|ds|ts|ps)$/, '$1')
      .replace(/er$/, w.length > 4 ? 'e' : 'er').replace(/_$/, '');
    s = s.replace(/sch|sh|ch/g, 'S').replace(/ph/g, 'f').replace(/qu/g, 'k').replace(/gn/g, 'n').replace(/g(?=[eiy])/g, 'j').replace(/gu(?=[ei])/g, 'g')
      .replace(/c(?=[eiy])/g, 's').replace(/[cq]/g, 'k').replace(/ss/g, 's').replace(/h/g, '')
      .replace(/eau|au/g, 'o').replace(/oi/g, 'W').replace(/ou/g, 'U').replace(/oeu|eu|oe/g, 'Q')
      .replace(/(?:ain|ein|aim|in|im|yn)(?![aeiouyWUQ])/g, 'E').replace(/ien(?![aeiouyn])/g, 'iE').replace(/(?:an|en|am|em)(?![aeiouyWUQn])/g, 'A')
      .replace(/(?:on|om)(?![aeiouyWUQn])/g, 'O').replace(/un$/, 'E').replace(/ai|ei/g, 'e').replace(/ill|ll/g, 'i').replace(/y/g, 'i').replace(/w/g, 'v').replace(/x/g, 'ks');
    return s.replace(/(.)\1/g, '$1');
  }
  const sound = (text) => norm(text).split(' ').map(wordSound).join('');

  // Sounds that children and recognisers mix up cost less than unrelated ones.
  const RELATED = ['sSjz', 'pb', 'td', 'kg', 'fv', 'mn', 'rl'];
  const VOWELS = 'aeiouAEOUWQ';
  function soundCost(x, y) {
    if (x === y) return 0;
    if (RELATED.some((g) => g.includes(x) && g.includes(y))) return 0.4;
    return VOWELS.includes(x) && VOWELS.includes(y) ? 0.5 : 1;
  }
  const soundLike = (a, b) => (a && b ? 1 - distance(a, b, soundCost) / Math.max(a.length, b.length) : 0);

  // Best likeness between the word and any run of words in what was heard, so it may sit anywhere in a sentence.
  function bestSound(word, heard) {
    const targets = [...new Set([stripArticle(norm(word.fr)), ...(word.strict ? word.strict.map(norm) : [])])];
    let best = 0;
    for (const h of heard) {
      const words = norm(h).split(' ').filter(Boolean);
      for (const target of targets) {
        const key = sound(target);
        const size = target.split(' ').length;
        for (let i = 0; i < words.length; i++) {
          for (let n = 1; n <= size + 2 && i + n <= words.length; n++) {
            best = Math.max(best, soundLike(key, sound(words.slice(i, i + n).join(' '))));
          }
        }
      }
    }
    return best;
  }

  function lettersMatch(word, heard, whole, single) {
    // Look-alikes ("je joue", "je cours") must contain the word that makes the difference.
    if (word.strict && !heard.some((h) => norm(h).split(' ').some((w) => word.strict.map(norm).some((x) => w === x || (x.length > 3 && similar(w, x) >= 0.7))))) return false;
    const full = norm(word.fr);
    const targets = [full, stripArticle(full), ...(word.accept || []).map(norm)];
    return heard.some((h) => {
      const t = norm(h);
      if (!t) return false;
      const bare = stripArticle(t); // compare without articles: "le chat" vs "le chien" is not close
      return targets.some((target) => (` ${t} `).includes(` ${target} `)
        || similar(bare, stripArticle(target)) >= whole
        || t.split(' ').some((w) => w.length > 1 && similar(w, target) >= single));
    });
  }

  // heard: every transcript the recogniser offered; one good one is enough.
  // others: words of the same lesson. If one of those sounds closer, the child said that word instead.
  function matches(word, heard, level = 'soft', others = []) {
    if (level === 'strict') return lettersMatch(word, heard, 0.88, 0.9);
    if (lettersMatch(word, heard, 0.6, 0.7)) return true;
    if (level !== 'soft') return false;
    const score = bestSound(word, heard);
    return score >= 0.6 && !others.some((o) => o !== word && bestSound(o, heard) > score);
  }

  return { LEVELS, norm, sound, matches };
})();
if (typeof module !== 'undefined') module.exports = Matching;
