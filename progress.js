'use strict';
// Learning progress: profiles, spaced repetition and stars. Pure logic, no screen or speech.
// See docs/didactiek.md for the reasoning. Tested by tests/progress.test.js.
const Progress = (() => {
  const KEY = 'cursus-frans-v2';
  const LEGACY_KEY = 'cursus-frans-v1'; // before profiles; only ever read, so every child can take it over
  const MAX_LEVEL = 5;
  const WAIT_DAYS = [0, 0, 1, 3, 7, 14]; // days until a word of this level comes back
  const REVIEW_MIN = 6; // words in a round; the extra games bring it to 8 to 12 turns
  const REVIEW_MAX = 10;
  const EASE = { start: 2.5, min: 1.3, wrong: -0.3, right: 0.1 }; // how easy a word is for this child, as in SM-2
  const STICKER_STREAK = 3;

  // Calendar days in local time: practising at night and again next morning counts as a day later.
  const dayNumber = (date = new Date()) => Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);

  const newProfile = (name, animal) => ({
    id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`, name, animal, words: {}, lessons: {}, stories: {}, days: [], stickers: [],
  });
  const levelOf = (profile, key) => profile.words[key]?.level || 0;
  const isDue = (profile, key, day) => levelOf(profile, key) > 0 && profile.words[key].due <= day;

  const newWord = () => ({ level: 0, due: 0, right: 0, wrong: 0, streak: 0, ease: EASE.start, last: 0, treasure: false });
  const wordOf = (profile, key) => (profile.words[key] = { ...newWord(), ...profile.words[key] });
  // Difficult words come back sooner: the wait shrinks along with the ease.
  const waitFor = (level, ease) => (level < 2 ? 0 : Math.max(1, Math.round((WAIT_DAYS[level] * ease) / EASE.start)));

  // Right: one level up, but only when the word was due, so cramming does not count as remembering.
  // Wrong: back to level 1 and due again today; the word becomes a treasure to win back.
  // again: a repeat within the same round. It counts for the streak, but a right one never raises the level.
  function answer(profile, key, right, day, { again = false } = {}) {
    const due = levelOf(profile, key) === 0 || isDue(profile, key, day);
    const w = wordOf(profile, key);
    w.last = day;
    if (!right) {
      w.wrong++;
      w.streak = 0;
      w.treasure = true;
      w.ease = Math.max(EASE.min, Math.round((w.ease + EASE.wrong) * 100) / 100);
      w.level = 1;
      w.due = day;
      return w.level;
    }
    w.right++;
    w.streak++;
    if (w.treasure && w.streak >= STICKER_STREAK) {
      w.treasure = false;
      if (!profile.stickers.includes(key)) profile.stickers.push(key);
    }
    if (again || !due) return w.level;
    w.ease = Math.min(EASE.start, Math.round((w.ease + EASE.right) * 100) / 100);
    w.level = Math.min(w.level + 1, MAX_LEVEL);
    w.due = day + waitFor(w.level, w.ease);
    return w.level;
  }
  const easeOf = (profile, key) => profile.words[key]?.ease ?? EASE.start;
  // For parents: the words that went wrong, hardest first.
  const hardest = (profile, count = 10) => Object.entries(profile.words).map(([fr, w]) => ({ fr, ...newWord(), ...w })).filter((w) => w.wrong > 0)
    .sort((a, b) => a.ease - b.ease || b.wrong - a.wrong || a.right - b.right).slice(0, count);
  const treasures = (profile) => Object.keys(profile.words).filter((key) => profile.words[key].treasure);
  function resetProgress(profile) { return Object.assign(profile, { ...newProfile(profile.name, profile.animal), id: profile.id }); }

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
    for (const key of keysOf(lesson)) if (!levelOf(profile, key)) profile.words[key] = { ...newWord(), level: 1, due: day };
    profile.lessons[lesson.id] ||= 1;
    return updateStars(profile, lesson);
  }
  // Only when parents choose to unlock lessons in order. Open: the first lesson, everything after a finished lesson, and everything finished before.
  const isOpen = (profile, lessons, index) => index === 0 || isDone(profile, lessons[index]) || isDone(profile, lessons[index - 1]);

  // What to do next: the first lesson not done yet, or the story of a world that is finished. Advice, not a lock.
  function nextUp(profile, worlds) {
    for (const world of worlds) {
      const lesson = world.lessons.find((id) => !profile.lessons[id]);
      if (lesson) return { lesson };
      if (world.story && !profile.stories[world.id]) return { story: world.id };
    }
    return {};
  }

  const learnedWords = (profile, lessons) => lessons.flatMap((l) => l.words).filter((w) => levelOf(profile, w.fr) > 0);
  const dueWords = (profile, lessons, day) => learnedWords(profile, lessons).filter((w) => isDue(profile, w.fr, day))
    .sort((a, b) => easeOf(profile, a.fr) - easeOf(profile, b.fr) || profile.words[a.fr].due - profile.words[b.fr].due || levelOf(profile, a.fr) - levelOf(profile, b.fr));

  // How to ask a word: hear it first, then say it, and read it once it is well known. The games take turns.
  const FORMS = [['balloons', 'feed', 'listen'], ['recall', 'balloons', 'feed', 'listen'], ['recall', 'balloons', 'read', 'feed']];
  function formFor(level, position) {
    const forms = FORMS[Math.min(Math.max(level, 1), 3) - 1];
    return forms[position % forms.length];
  }
  // Due words, hardest first, filled up with the weakest others so a round is worth the time.
  function reviewRound(profile, lessons, day, random = Math.random) {
    const due = dueWords(profile, lessons, day).slice(0, REVIEW_MAX);
    const rest = learnedWords(profile, lessons).filter((w) => !due.includes(w))
      .map((w) => [easeOf(profile, w.fr) + levelOf(profile, w.fr) + random(), w]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
    return [...due, ...rest.slice(0, Math.max(0, REVIEW_MIN - due.length))].map((word, i) => ({ word, form: formFor(levelOf(profile, word.fr), i) }));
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
      for (const key of keysOf(lesson)) if (!levelOf(profile, key)) profile.words[key] = { ...newWord(), level: stars, due: day + (i % 4) };
    });
    return profile;
  }

  const parse = (text) => { try { const v = JSON.parse(text); return v && typeof v === 'object' ? v : null; } catch (e) { return null; } };
  // Fills in what older versions did not store and drops what makes no sense.
  function repair(saved) {
    const p = { ...newProfile(String(saved.name), saved.animal), ...saved };
    for (const key of ['days', 'stickers']) if (!Array.isArray(p[key])) p[key] = [];
    for (const key of ['words', 'lessons', 'stories']) if (!p[key] || typeof p[key] !== 'object' || Array.isArray(p[key])) p[key] = {};
    p.words = Object.fromEntries(Object.entries(p.words).filter(([, w]) => w && w.level >= 0 && w.level <= MAX_LEVEL && Number.isFinite(w.due))
      .map(([key, w]) => {
        const word = { ...newWord(), ...w };
        for (const n of ['right', 'wrong', 'streak', 'last']) if (!(word[n] >= 0)) word[n] = 0;
        if (!(word.ease >= EASE.min && word.ease <= EASE.start)) word.ease = EASE.start;
        return [key, word];
      }));
    return p;
  }
  function load(storage) {
    let raw = null;
    let old = null;
    try {
      const text = storage.getItem(KEY);
      raw = parse(text);
      old = parse(storage.getItem(LEGACY_KEY));
      if (text && !raw) storage.setItem(`${KEY}-broken`, text); // unreadable: start fresh, but keep what was there
    } catch (e) { /* storage blocked */ }
    const data = Array.isArray(raw) ? {} : { ...raw };
    const { mic, allOpen, ...settings } = (raw || old)?.settings || {}; // settings of older versions: judge replaced mic, inOrder replaced allOpen
    data.settings = { judge: mic === false ? 'off' : 'soft', inOrder: false, ...settings };
    if (!['soft', 'normal', 'strict', 'off'].includes(data.settings.judge)) data.settings.judge = 'soft';
    data.profiles = (Array.isArray(data.profiles) ? data.profiles : []).filter((p) => p && p.id && p.name).map(repair);
    const legacy = old && Object.values(old.stars || {}).some((n) => n > 0) ? old : null;
    return { data, legacy };
  }
  function save(storage, data) { try { storage.setItem(KEY, JSON.stringify(data)); return true; } catch (e) { return false; } }

  return {
    KEY, LEGACY_KEY, MAX_LEVEL, WAIT_DAYS, REVIEW_MIN, REVIEW_MAX, dayNumber, newProfile, EASE, STICKER_STREAK, levelOf, isDue, answer, hardest, treasures, resetProgress, isDone, updateStars, finishLesson,
    isOpen, nextUp, learnedWords, dueWords, formFor, reviewRound, mixIn, practised, takeOver, load, save,
  };
})();
if (typeof module !== 'undefined') module.exports = Progress;
