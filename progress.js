'use strict';
// Learning progress: profiles, spaced repetition and stars. Pure logic, no screen or speech.
// See docs/didactiek.md for the reasoning. Tested by tests/progress.test.js.
const Progress = (() => {
  const KEY = 'cursus-frans-v2';
  const LEGACY_KEY = 'cursus-frans-v1'; // before profiles; only ever read, so every child can take it over
  const MAX_LEVEL = 5;
  const WAIT_DAYS = [0, 0, 1, 3, 7, 14]; // days until a word of this level comes back
  const REVIEW_MIN = 8;
  const REVIEW_MAX = 12;

  // Calendar days in local time: practising at night and again next morning counts as a day later.
  const dayNumber = (date = new Date()) => Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);

  const newProfile = (name, animal) => ({
    id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`, name, animal, words: {}, lessons: {}, stories: {}, days: [],
  });
  const levelOf = (profile, key) => profile.words[key]?.level || 0;
  const isDue = (profile, key, day) => levelOf(profile, key) > 0 && profile.words[key].due <= day;

  // Right: one level up, but only when the word was due, so cramming does not count as remembering.
  // Wrong: back to level 1 and due again today.
  function answer(profile, key, right, day) {
    const level = levelOf(profile, key);
    let next = level;
    if (!right) next = 1;
    else if (level === 0 || isDue(profile, key, day)) next = Math.min(level + 1, MAX_LEVEL);
    else return level;
    profile.words[key] = { level: next, due: day + WAIT_DAYS[next] };
    return next;
  }

  const keysOf = (lesson) => lesson.words.map((w) => w.fr);
  const isDone = (profile, lesson) => (profile.lessons[lesson.id] || 0) > 0;
  // 1 star: done. 2: every word level 2. 3: every word level 3. Stars are never taken away.
  function updateStars(profile, lesson) {
    if (!isDone(profile, lesson)) return 0;
    const lowest = Math.min(...keysOf(lesson).map((k) => levelOf(profile, k)));
    profile.lessons[lesson.id] = Math.max(profile.lessons[lesson.id], Math.min(Math.max(lowest, 1), 3));
    return profile.lessons[lesson.id];
  }
  function finishLesson(profile, lesson, day) {
    for (const key of keysOf(lesson)) if (!levelOf(profile, key)) profile.words[key] = { level: 1, due: day };
    profile.lessons[lesson.id] ||= 1;
    return updateStars(profile, lesson);
  }
  // Open: the first lesson, everything after a finished lesson, and everything finished before.
  const isOpen = (profile, lessons, index) => index === 0 || isDone(profile, lessons[index]) || isDone(profile, lessons[index - 1]);

  const learnedWords = (profile, lessons) => lessons.flatMap((l) => l.words).filter((w) => levelOf(profile, w.fr) > 0);
  const dueWords = (profile, lessons, day) => learnedWords(profile, lessons).filter((w) => isDue(profile, w.fr, day))
    .sort((a, b) => profile.words[a.fr].due - profile.words[b.fr].due || levelOf(profile, a.fr) - levelOf(profile, b.fr));

  // How to ask a word: hear it first, then say it, and read it once it is well known.
  const formFor = (level, position) => {
    if (level <= 1) return 'listen';
    if (level === 2) return position % 2 ? 'listen' : 'recall';
    return ['recall', 'read', 'listen'][position % 3];
  };
  // Due words first, filled up with the weakest others so a round is worth the time.
  function reviewRound(profile, lessons, day, random = Math.random) {
    const due = dueWords(profile, lessons, day).slice(0, REVIEW_MAX);
    const rest = learnedWords(profile, lessons).filter((w) => !due.includes(w))
      .map((w) => [levelOf(profile, w.fr) + random(), w]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
    const words = [...due, ...rest.slice(0, Math.max(0, REVIEW_MIN - due.length))];
    return words.map((w) => [random(), w]).sort((a, b) => a[0] - b[0])
      .map(([, word], i) => ({ word, form: formFor(levelOf(profile, word.fr), i) }));
  }
  // Older words to mix into a lesson: due first, otherwise the weakest.
  function mixIn(profile, lessons, lesson, day, count, random = Math.random) {
    const others = lessons.filter((l) => l.id !== lesson.id);
    const due = dueWords(profile, others, day);
    const rest = learnedWords(profile, others).filter((w) => !due.includes(w)).map((w) => [levelOf(profile, w.fr) + random(), w])
      .sort((a, b) => a[0] - b[0]).map((x) => x[1]);
    return [...due, ...rest].slice(0, count);
  }

  // Counts practice days; a missed day changes nothing.
  function practised(profile, day) {
    if (!profile.days.includes(day)) profile.days.push(day);
    return profile.days.length;
  }

  // Old stars become the same stars, with word levels to match. Due days are spread to avoid a flood.
  function takeOver(profile, legacy, lessons, day) {
    lessons.forEach((lesson, i) => {
      const stars = Math.min(Math.max(Math.floor(Number(legacy?.stars?.[lesson.id]) || 0), 0), 3);
      if (!stars) return;
      profile.lessons[lesson.id] = Math.max(profile.lessons[lesson.id] || 0, stars);
      for (const key of keysOf(lesson)) if (!levelOf(profile, key)) profile.words[key] = { level: stars, due: day + (i % 4) };
    });
    return profile;
  }

  const parse = (text) => { try { const v = JSON.parse(text); return v && typeof v === 'object' ? v : null; } catch (e) { return null; } };
  function load(storage) {
    let raw = null;
    let old = null;
    try { raw = parse(storage.getItem(KEY)); old = parse(storage.getItem(LEGACY_KEY)); } catch (e) { /* storage blocked */ }
    const data = raw || {};
    const { mic, ...settings } = (raw || old)?.settings || {}; // mic was an on/off setting before judge
    data.settings = { judge: mic === false ? 'off' : 'soft', allOpen: false, ...settings };
    if (!['soft', 'normal', 'strict', 'off'].includes(data.settings.judge)) data.settings.judge = 'soft';
    data.profiles = (Array.isArray(data.profiles) ? data.profiles : []).filter((p) => p && p.id && p.name)
      .map((p) => ({ ...newProfile(p.name, p.animal), ...p }));
    const legacy = old && Object.values(old.stars || {}).some((n) => n > 0) ? old : null;
    return { data, legacy };
  }
  function save(storage, data) { try { storage.setItem(KEY, JSON.stringify(data)); return true; } catch (e) { return false; } }

  return {
    KEY, LEGACY_KEY, MAX_LEVEL, WAIT_DAYS, REVIEW_MIN, REVIEW_MAX, dayNumber, newProfile, levelOf, isDue, answer, isDone, updateStars, finishLesson,
    isOpen, learnedWords, dueWords, formFor, reviewRound, mixIn, practised, takeOver, load, save,
  };
})();
if (typeof module !== 'undefined') module.exports = Progress;
