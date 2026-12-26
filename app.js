'use strict';

const app = document.getElementById('app');
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;

// ---------- persistent state ----------
const store = (() => {
  const { data, legacy } = Progress.load(window.localStorage);
  return { data, legacy, save: () => Progress.save(window.localStorage, data) };
})();
let profile = null; // the child that is playing

// Every new screen bumps the token, so stale async speech sequences stop.
let token = 0;
const alive = (t) => t === token;

// ---------- speech output ----------
let voices = [];
function loadVoices() { voices = speechSynthesis.getVoices(); }
if ('speechSynthesis' in window) {
  loadVoices();
  speechSynthesis.onvoiceschanged = loadVoices;
}
// Chrome (notably on ChromeOS) can deliver the voice list late.
async function voicesReady() {
  for (let i = 0; i < 15 && !voices.length; i++) { await wait(100); loadVoices(); }
}
// Best voice first: right country, then the most natural sounding, then on-device (works offline).
const GOOD_VOICE = /premium|enhanced|verbeterd|natural|neural/i;
const ROBOT_VOICE = /eloquence|\b(eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley)\b/i; // Apple's old-style voices
function voiceQuality(v) {
  const id = `${v.name} ${v.voiceURI || ''}`;
  if (GOOD_VOICE.test(id)) return 3;
  if (/google/i.test(id)) return 2;
  return ROBOT_VOICE.test(id) ? 0 : 1;
}
function rankVoices(lang) {
  const exact = lang === 'fr' ? 'fr-fr' : 'nl-nl';
  const code = (v) => v.lang.replace('_', '-').toLowerCase();
  const score = (v) => (code(v) === exact ? 10 : 0) + voiceQuality(v) * 2 + (v.localService ? 1 : 0);
  return voices.filter((v) => code(v).startsWith(lang)).sort((a, b) => score(b) - score(a));
}

let speechRun = 0; // bumped by hush(), so a cancelled sentence is never retried
let speechBroken = false; // every voice failed: try only one per sentence, so lessons keep moving
let current = null; // keeps the utterance referenced: Chrome drops its events otherwise

// Speaks with one voice; resolves to 'ok', 'cancelled' or the reason it failed.
function speakWith(text, lang, voice) {
  return new Promise((resolve) => {
    const u = new SpeechSynthesisUtterance(text);
    current = u;
    u.lang = voice ? voice.lang : (lang === 'fr' ? 'fr-FR' : 'nl-NL');
    if (voice) u.voice = voice;
    u.rate = lang === 'fr' ? 0.8 : 0.95;
    u.pitch = 1.1;
    let started = false;
    let settled = false;
    const settle = (result) => { if (!settled) { settled = true; resolve(result); } };
    u.onstart = () => { started = true; };
    u.onend = () => settle(started ? 'ok' : 'niet gestart');
    u.onerror = (e) => settle(['canceled', 'interrupted'].includes(e.error) ? 'cancelled' : e.error || 'fout');
    speechSynthesis.resume();
    speechSynthesis.speak(u);
    setTimeout(() => { if (!started) settle('geen reactie'); }, 3000);
    setTimeout(() => settle('ok'), 5000 + text.length * 120); // Chrome sometimes never fires onend
  });
}

// Tries up to three voices, then the browser default. Returns what happened, for the test screen.
async function say(text, lang = 'fr') {
  if (!('speechSynthesis' in window)) return { ok: false, log: ['deze browser kan niet spreken'] };
  const run = speechRun;
  await voicesReady();
  await wait(60); // speaking right after cancel() can be swallowed
  const log = [];
  for (const voice of speechBroken ? [null] : [...rankVoices(lang).slice(0, 3), null]) {
    if (run !== speechRun) return { ok: false, log };
    const result = await speakWith(text, lang, voice);
    log.push(`${voice ? voice.name : 'standaardstem'}: ${result}`);
    if (result === 'ok') { speechBroken = false; return { ok: true, log }; }
    if (result === 'cancelled' || run !== speechRun) return { ok: false, log };
    speechSynthesis.cancel();
    await wait(60);
  }
  speechBroken = true;
  return { ok: false, log };
}
function hush() { speechRun++; stopListening(); if ('speechSynthesis' in window) speechSynthesis.cancel(); }
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// iOS only allows sound that starts directly in a tap; one silent start unlocks the rest.
document.addEventListener('click', () => {
  if ('speechSynthesis' in window) {
    const u = new SpeechSynthesisUtterance(' ');
    u.volume = 0;
    speechSynthesis.speak(u);
  }
}, { once: true, capture: true });

// ---------- little sound effects (no audio files needed) ----------
let audioCtx;
function chime(good) {
  try {
    audioCtx ||= new (window.AudioContext || window.webkitAudioContext)();
    audioCtx.resume();
    const notes = good ? [523, 659, 784, 1047] : [330, 262];
    notes.forEach((f, i) => {
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.type = good ? 'triangle' : 'sine';
      o.frequency.value = f;
      const t = audioCtx.currentTime + i * 0.11;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.25, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
      o.connect(g).connect(audioCtx.destination);
      o.start(t);
      o.stop(t + 0.3);
    });
  } catch (e) { /* sound is optional */ }
}

// ---------- speech recognition + lenient matching ----------
const LISTEN = {
  window: 8000, // listening time, counted from the moment the microphone really is open
  open: 20000, // opening may take long: the browser can be asking for permission
  grace: 2500, // after stop() the browser gets this long to answer
  slow: 5000, // after this long without an open microphone the skip button appears
};
let stopListening = () => {};

// Must be called directly from a tap (iOS). Always resolves, also when the browser never answers.
// Result: heard (transcripts), sound (something was audible), error (technical reason or null),
// cancelled (another screen or sound took over), log (for the test screen).
function listen({ isGood = () => false, onReady = () => {} } = {}) {
  stopListening();
  return new Promise((resolve) => {
    const heard = new Set();
    const log = [];
    const began = Date.now();
    let sound = false;
    let readyAt = 0;
    let settled = false;
    let recogniser;
    let restarted = false;
    let timer;
    const note = (what) => log.push(`${((Date.now() - began) / 1000).toFixed(1)}s ${what}`);
    const settle = (error, cancelled = false) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      stopListening = () => {};
      try { recogniser.abort(); } catch (e) { /* not running */ }
      resolve({ heard: [...heard], sound, error, cancelled, log });
    };
    stopListening = () => settle(null, true);

    const ready = () => {
      if (readyAt || settled) return;
      readyAt = Date.now();
      note('microfoon open');
      onReady();
      clearTimeout(timer);
      timer = setTimeout(() => {
        note('luistertijd voorbij');
        try { recogniser.stop(); } catch (e) { /* already stopped */ }
        timer = setTimeout(() => settle(heard.size ? null : 'timeout'), LISTEN.grace);
      }, LISTEN.window);
    };

    const start = () => {
      const r = new SR();
      let error = null;
      recogniser = r;
      r.lang = 'fr-FR';
      r.maxAlternatives = 10;
      r.interimResults = true; // a short word often only shows up as an interim result
      r.onstart = () => setTimeout(() => { if (recogniser === r) ready(); }, 1500); // if audiostart never comes
      r.onaudiostart = ready;
      r.onsoundstart = r.onspeechstart = (e) => { sound = true; note(e.type === 'speechstart' ? 'stem gehoord' : 'geluid gehoord'); };
      r.onresult = (e) => {
        if (settled) return;
        sound = true;
        for (const res of e.results) for (const alt of res) if (alt.transcript.trim()) heard.add(alt.transcript.trim());
        note(`verstaan: ${[...heard].join(' / ')}`);
        if (isGood([...heard])) settle(null);
      };
      r.onerror = (e) => { error = e.error || 'onbekend'; note(`fout: ${error}`); };
      r.onend = () => {
        if (settled || recogniser !== r) return;
        note('gestopt');
        // A restart outside a tap may be refused (iOS); that says nothing about the microphone.
        if (error && error !== 'no-speech') return settle(restarted ? null : error);
        // Chrome gives up early on silence; keep listening until the child had the full time.
        if (!heard.size && readyAt && Date.now() - readyAt < LISTEN.window * 0.7) {
          restarted = true;
          try { start(); return; } catch (e) { note('herstart mislukt'); }
        }
        settle(null);
      };
      r.start();
    };
    timer = setTimeout(() => settle('timeout'), LISTEN.open);
    try { start(); } catch (e) { note(String(e)); settle('start-failed'); }
  });
}

// Microphone trouble lasts for this visit only, so one hiccup never switches it off for good.
const mic = { off: null, hiccups: 0 };
const MIC_REASONS = {
  'not-allowed': 'de browser mag de microfoon niet gebruiken',
  'service-not-allowed': 'spraakherkenning staat uit op dit apparaat (op een iPhone: zet Siri en Dicteren aan en gebruik Safari, niet de app op het beginscherm)',
  'audio-capture': 'er is geen werkende microfoon gevonden',
  network: 'spraakherkenning heeft internet nodig',
  timeout: 'de browser gaf geen antwoord',
};
const micReason = (error) => MIC_REASONS[error] || `spraakherkenning werkt hier niet (${error})`;
const useMic = () => !!SR && store.data.settings.judge !== 'off' && !mic.off;
// Returns true when the microphone should be given up on for now.
function micFailed(error) {
  const temporary = ['network', 'aborted', 'audio-capture'].includes(error);
  if (temporary && ++mic.hiccups < 2) return false;
  mic.off = error;
  return true;
}

// Does what was heard count for this word? How lenient is a setting for parents.
function matches(word, heard) {
  const lesson = LESSONS.find((l) => l.words.includes(word));
  return Matching.matches(word, heard, store.data.settings.judge, lesson ? lesson.words : []);
}

// ---------- helpers ----------
const shuffle = (arr) => arr.map((v) => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
function el(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}
// Splits on what a person sees as one picture, so a family emoji stays whole.
const graphemes = (s) => [...new Intl.Segmenter('nl', { granularity: 'grapheme' }).segment(s)].map((x) => x.segment);
// Lays any number of emoji out in rows; each cell scales its emoji, so the box never overflows.
function pictureHtml(emoji) {
  const parts = graphemes(emoji);
  const cols = Math.ceil(Math.sqrt(parts.length));
  const rows = Math.ceil(parts.length / cols);
  const cells = parts.map((p) => `<span class="cell"><span class="glyph">${p}</span></span>`).join('');
  return `<span class="picture" style="--cols:${cols};--rows:${rows}">${cells}</span>`;
}
// Articles get a colour and a shape per gender (le/un, la/une); l' only when the word tells its gender.
const ARTICLES = { le: 'm', un: 'm', la: 'f', une: 'f' };
function frenchHtml(item) {
  const mark = (article, gender) => `<span class="article ${gender}">${article}</span>`;
  if (item.gender && item.fr.startsWith("l'")) return mark("l'", item.gender) + item.fr.slice(2);
  if (!item.gender && !item.fr.includes(' ')) return item.fr; // "un" as a number is no article
  return item.fr.split(' ').map((part) => (ARTICLES[part.toLowerCase()] ? mark(part, ARTICLES[part.toLowerCase()]) : part)).join(' ');
}
// The French words with their pronunciation in Dutch letters underneath.
const wordHtml = (item) => `<div class="word" lang="fr">${frenchHtml(item)}</div>${item.sound ? `<div class="sound">${item.sound}</div>` : ''}`;
const starsHtml = (n) => `<span role="img" aria-label="${n} van 3 sterren">${[0, 1, 2].map((i) => `<span class="${i < n ? '' : 'star-off'}">⭐</span>`).join('')}</span>`;
const PRAISE = ['Goed zo!', 'Super!', 'Knap hoor!', 'Bravo!', 'Wauw!'];
const praise = () => PRAISE[Math.floor(Math.random() * PRAISE.length)];
const today = () => Progress.dayNumber();
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// ---------- profiles ----------
const ANIMALS = [['🐱', 'kat'], ['🐶', 'hond'], ['🐰', 'konijn'], ['🦊', 'vos'], ['🐼', 'panda'], ['🦁', 'leeuw'], ['🐵', 'aap'], ['🦄', 'eenhoorn']];

function clearScreen() {
  token++;
  hush();
  app.innerHTML = '';
}
function chooseProfile(p) {
  profile = p;
  store.data.lastProfile = p.id;
  store.save();
  renderHome();
}
function renderProfiles() {
  if (!store.data.profiles.length) return renderNewProfile();
  clearScreen();
  const stage = el('<div class="stage"><h1 class="title">Wie gaat er spelen?</h1><div class="choices profiles"></div></div>');
  const list = stage.querySelector('.choices');
  for (const p of store.data.profiles) {
    const b = el('<button class="profile"><span class="animal"></span><span class="who"></span></button>');
    b.querySelector('.animal').textContent = p.animal;
    b.querySelector('.who').textContent = p.name;
    b.onclick = () => chooseProfile(p);
    list.append(b);
  }
  const add = el('<button class="profile"><span class="animal">➕</span><span class="who">Nieuw</span></button>');
  add.onclick = renderNewProfile;
  list.append(add);
  app.append(stage);
}
function renderNewProfile() {
  clearScreen();
  const stage = el(`<div class="stage"><form class="panel">
      <h1 class="title">Wie ben jij?</h1>
      <label class="field">Je naam <input id="name" maxlength="14" autocomplete="off" required></label>
      <fieldset><legend>Kies je dier</legend><div class="animals">${ANIMALS.map(([a, n], i) => `<label class="animal-choice">
        <input type="radio" name="animal" value="${a}" aria-label="${n}" ${i ? '' : 'checked'}><span>${a}</span></label>`).join('')}</div></fieldset>
      ${store.legacy ? '<label><input type="checkbox" id="takeover" checked> Ik heb hier al eerder gespeeld: neem de sterren mee</label>' : ''}
      <p><button class="text-btn main" type="submit">Spelen!</button>
        ${store.data.profiles.length ? '<button class="text-btn" type="button" id="cancel">⬅️ Terug</button>' : ''}</p>
      <small>Je naam en sterren blijven op dit apparaat.</small>
    </form></div>`);
  const form = stage.querySelector('form');
  form.onsubmit = (e) => {
    e.preventDefault();
    const name = form.querySelector('#name').value.trim().slice(0, 14);
    if (!name) { form.querySelector('#name').focus(); return; }
    const p = Progress.newProfile(name, form.querySelector('[name=animal]:checked').value);
    if (form.querySelector('#takeover')?.checked) Progress.takeOver(p, store.legacy, LESSONS, today());
    store.data.profiles.push(p);
    chooseProfile(p);
  };
  const cancel = form.querySelector('#cancel');
  if (cancel) cancel.onclick = renderProfiles;
  app.append(stage);
}

// ---------- home ----------
function renderHome() {
  if (!profile) return renderProfiles();
  clearScreen();
  const header = el(`<header class="home-header">
      <div class="brand"><button class="mascot" aria-label="Coco">🐸</button><h1>Frans met Coco</h1></div>
      <div class="brand"><button class="who-btn" aria-label="Andere speler kiezen"></button>
      <button class="icon-btn" aria-label="Instellingen voor ouders">⚙️</button></div>
    </header>`);
  header.querySelector('.who-btn').textContent = `${profile.animal} ${profile.name}`;
  header.querySelector('.who-btn').onclick = renderProfiles;
  header.querySelector('.icon-btn').onclick = renderSettings;
  header.querySelector('.mascot').onclick = () => say('Bonjour! Ik ben Coco. Kies maar een plaatje!', 'nl');
  const main = el('<div class="home"></div>');
  app.append(header, main);

  const learned = Progress.learnedWords(profile, LESSONS).length;
  const due = Progress.dueWords(profile, LESSONS, today()).length;
  const review = el(`<button class="review" ${learned ? '' : 'disabled'}><span class="big">🔁</span><span><strong>Herhalen met Coco</strong><br>${
    !learned ? 'Doe eerst een les' : due > 10 ? 'Er willen woorden je weer zien' : due ? `${plural(due, 'woord wil', 'woorden willen')} je weer zien` : 'Alles is bij! Oefenen mag altijd'}</span></button>`);
  review.onclick = startReview;
  main.append(review);
  const treasures = Progress.treasures(profile).length;
  if (treasures || profile.stickers.length) {
    const book = el(`<button class="review book"><span class="big">📒</span><span><strong>Stickerboek</strong><br>${plural(profile.stickers.length, 'sticker', 'stickers')}${
      treasures ? `, ${plural(treasures, 'schatje', 'schatjes')} 💎 te verdienen` : ''}</span></button>`);
    book.onclick = renderStickers;
    main.append(book);
  }
  if (profile.days.length) main.append(el(`<p class="days">🌱 Al ${plural(profile.days.length, 'dag', 'dagen')} geoefend</p>`));

  const { inOrder } = store.data.settings;
  const next = Progress.nextUp(profile, WORLDS);
  const badge = '<span class="next">Volgende</span>';
  for (const world of WORLDS) {
    const section = el(`<section><h2>${world.emoji} ${world.title}</h2><div class="lesson-grid"></div></section>`);
    const grid = section.querySelector('.lesson-grid');
    for (const id of world.lessons) {
      const index = LESSONS.findIndex((l) => l.id === id);
      const lesson = LESSONS[index];
      const open = !inOrder || Progress.isOpen(profile, LESSONS, index);
      const tile = el(`<button class="lesson-tile" style="--tile:${lesson.color}" ${open ? '' : 'disabled'}>${next.lesson === id ? badge : ''}
          <span class="big">${lesson.emoji}</span><span class="name">${lesson.title}</span>
          <span class="stars">${open ? starsHtml(profile.lessons[id] || 0) : '🔒 <span class="hidden-text">nog dicht</span>'}</span>
        </button>`);
      tile.onclick = () => startLesson(lesson);
      grid.append(tile);
    }
    if (world.story) {
      const open = !inOrder || storyOpen(world);
      const tile = el(`<button class="lesson-tile story" ${open ? '' : 'disabled'}>${next.story === world.id ? badge : ''}
          <span class="big">📖</span><span class="name">${world.story.title}</span>
          <span class="stars">${open ? (profile.stories[world.id] ? '✅ gelezen' : 'Verhaal') : '🔒 <span class="hidden-text">nog dicht</span>'}</span>
        </button>`);
      tile.onclick = () => startStory(world);
      grid.append(tile);
    }
    main.append(section);
  }
}
const storyOpen = (world) => world.lessons.every((id) => profile.lessons[id]);

// ---------- settings (for parents) ----------
// For parents: which words are hard for this child, and a way to start over.
function overview(p) {
  const words = Progress.hardest(p);
  const box = el(`<section class="overview"><h2></h2>${words.length ? `<table><thead><tr><th scope="col">Lastigste woorden</th><th scope="col">Goed</th><th scope="col">Fout</th></tr></thead>
      <tbody></tbody></table>` : '<p><small>Nog geen lastige woorden.</small></p>'}<p><button class="text-btn">Voortgang wissen</button></p></section>`);
  box.querySelector('h2').textContent = `${p.animal} ${p.name}`;
  for (const w of words) {
    const row = el('<table><tr><th scope="row" lang="fr"></th><td></td><td></td></tr></table>').querySelector('tr');
    [w.fr, w.right, w.wrong].forEach((value, i) => { row.children[i].textContent = value; });
    box.querySelector('tbody').append(row);
  }
  const button = box.querySelector('button');
  button.setAttribute('aria-label', `Voortgang wissen van ${p.name}`);
  button.onclick = () => {
    if (!confirm(`Alle sterren, stickers en woorden van ${p.name} wissen? Dit kan niet terug.`)) return;
    Progress.resetProgress(p);
    store.save();
    renderSettings();
  };
  return box;
}
const JUDGE = [['soft', 'Soepel (aanbevolen)'], ['normal', 'Normaal'], ['strict', 'Streng'], ['off', 'Uit, zonder microfoon']];
function renderSettings() {
  const { inOrder } = store.data.settings;
  clearScreen();
  const panel = el(`<div class="stage"><div class="panel">
      <h1 class="title">Voor ouders</h1>
      <label class="field">Uitspraak beoordelen
        <select id="judge" ${SR ? '' : 'disabled'}>${JUDGE.map(([value, name]) => `<option value="${value}" ${store.data.settings.judge === value ? 'selected' : ''}>${name}</option>`).join('')}</select></label>
      <small>${SR
        ? 'De microfoon verstaat kinderstemmen vaak slecht. Soepel telt alles wat er ongeveer zo klinkt. Bij uit zegt je kind het hardop en tikt op ✅. Een gemiste poging telt nooit als fout.'
        : 'Deze browser kan geen spraak herkennen. Je kind zegt het hardop en tikt op ✅.'}
        ${mic.off ? `<br><strong>Nu uit: ${micReason(mic.off)}.</strong>` : ''}</small>
      <p>Franse stem: <strong id="voice-fr">...</strong><br>Nederlandse stem: <strong id="voice-nl">...</strong></p>
      <p><small>Klinkt de stem als een computer? Op een iPhone kun je gratis een betere downloaden: Instellingen → Toegankelijkheid →
        Gesproken materiaal → Stemmen → Frans. Kies een stem uit Frankrijk met "Verbeterd" of "Premium" erbij, bijvoorbeeld
        Audrey of Thomas. Open de app daarna opnieuw; staat de naam hierboven, dan gebruikt de app hem.</small></p>
      <p><small>Onder elk Frans woord staat in Nederlandse klanken hoe je het ongeveer zegt. De n in woorden als
        <em>bon</em>-zjoer en la-<em>pen</em> hoor je bijna niet: die klank gaat door de neus. Luister met 🔊 hoe het echt klinkt.</small></p>
      <p><button class="text-btn" id="test">🔊 Test Franse stem</button>
      </p>
      <label><input type="checkbox" id="in-order" ${inOrder ? 'checked' : ''}> Lessen op volgorde vrijspelen</label>
      <p><small>Lidwoorden hebben een vaste kleur en vorm: <span lang="fr"><span class="article m">le, un</span></span> is mannelijk,
        <span lang="fr"><span class="article f">la, une</span></span> is vrouwelijk.</small></p>
      <p><small>Sterren: 1 = les gedaan, 2 en 3 = de woorden ook na een paar dagen nog weten. Dat gaat via "Herhalen met Coco".
        De voortgang staat alleen op dit apparaat; wie de browsergegevens wist, wist ook de sterren.</small></p>
      <div id="overview"></div>
      ${profile ? '<p><button class="text-btn" id="rename">Naam wijzigen</button><button class="text-btn" id="reset">Deze speler verwijderen</button></p>' : ''}
      <p><button class="text-btn" id="check">🩺 Test geluid en microfoon</button></p>
      <pre id="report" role="status" style="white-space:pre-wrap;text-align:left"></pre>
      <p><button class="text-btn" id="back">⬅️ Terug</button></p>
    </div></div>`);
  panel.querySelector('#judge').onchange = (e) => { store.data.settings.judge = e.target.value; store.save(); mic.off = null; mic.hiccups = 0; };
  voicesReady().then(() => {
    for (const lang of ['fr', 'nl']) {
      const [best] = rankVoices(lang);
      panel.querySelector(`#voice-${lang}`).textContent = best ? `${best.name} (${best.lang})` : 'geen stem gevonden op dit apparaat';
    }
  });
  panel.querySelector('#test').onclick = () => say('Bonjour! Je suis Coco la grenouille.');
  store.data.profiles.forEach((p) => panel.querySelector('#overview').append(overview(p)));
  panel.querySelector('#in-order').onchange = (e) => { store.data.settings.inOrder = e.target.checked; store.save(); };
  if (profile) {
    panel.querySelector('#rename').onclick = () => {
      const name = (prompt('Nieuwe naam', profile.name) || '').trim().slice(0, 14);
      if (name) { profile.name = name; store.save(); }
    };
    panel.querySelector('#reset').onclick = () => {
      if (!confirm(`${profile.name} en alle sterren van deze speler verwijderen? Dit kan niet terug.`)) return;
      store.data.profiles = store.data.profiles.filter((p) => p !== profile);
      profile = null;
      store.save();
      renderHome();
    };
  }
  panel.querySelector('#check').onclick = (e) => runCheck(e.currentTarget, panel.querySelector('#report'));
  panel.querySelector('#back').onclick = renderHome;
  app.append(panel);
}

// Shows on screen why sound or microphone fails, so a parent can pass it on.
// The microphone goes first: iOS only opens it directly in a tap.
async function runCheck(button, report) {
  const t = token;
  const add = (line) => { report.textContent += line + '\n'; };
  button.disabled = true;
  report.textContent = '';
  hush();
  if (!SR) add('Microfoon: deze browser heeft geen spraakherkenning');
  else {
    add('Microfoon: wacht even...');
    const { heard, sound, error, log } = await listen({
      isGood: (h) => matches({ fr: 'bonjour' }, h),
      onReady: () => add('Zeg nu "bonjour"!'),
    });
    if (!alive(t)) return;
    add(`Verstaan: ${heard.join(' / ') || (sound ? 'wel geluid, geen woord' : 'niets')}${error ? `\nMISLUKT: ${micReason(error)}` : ''}\n  ${log.join('\n  ')}`);
  }
  chime(true);
  await wait(900);
  add(`Tonen: ${audioCtx ? audioCtx.state : 'niet beschikbaar'} (hoorde je vier tonen?)`);
  for (const [lang, name, text] of [['nl', 'Nederlands', 'Hallo, hoor je mij?'], ['fr', 'Frans', 'Bonjour!']]) {
    speechBroken = false;
    const { ok, log } = await say(text, lang);
    if (!alive(t)) return;
    add(`${name}: ${ok ? 'afgespeeld' : 'MISLUKT'} (${rankVoices(lang).length} stemmen)\n  ${log.join('\n  ')}`);
  }
  const standalone = navigator.standalone || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
  add(`Geopend als: ${standalone ? 'app op het beginscherm' : 'webpagina'}\nBrowser: ${navigator.userAgent}`);
  button.disabled = false;
}

// ---------- lesson ----------
// Fixed order: discover, recognise, say, use, and a closing mix with older words. See docs/didactiek.md.
function buildLesson(lesson) {
  const words = lesson.words;
  const steps = words.map((word) => ({ type: 'intro', word }));
  const picks = [...shuffle(words), ...shuffle(words).slice(0, 2)];
  picks.forEach((word, i) => steps.push({ type: 'pick', word, options: 2 + Math.floor((i * 3) / picks.length) }));
  for (const word of shuffle(words)) steps.push({ type: 'speak', word });
  for (const word of lesson.phrases || []) steps.push({ type: 'phrase', word });
  const old = profile ? Progress.mixIn(profile, LESSONS, lesson, today(), 3) : [];
  steps.push(...shuffle([
    ...shuffle(words).slice(0, 3).map((word) => ({ type: 'pick', word, options: 4 })),
    ...old.map((word, i) => reviewStep(word, Progress.formFor(Progress.levelOf(profile, word.fr), i))),
  ]));
  return steps;
}
function reviewStep(word, form) {
  if (form === 'recall') return { type: 'recall', word };
  const lesson = LESSONS.find((l) => l.words.includes(word));
  const known = profile && Progress.levelOf(profile, word.fr) >= 3;
  const step = { type: 'pick', word, options: 4, read: form === 'read' };
  if (form === 'feed' && lesson.give) step.game = 'feed';
  else if (form === 'balloons' || form === 'feed') Object.assign(step, { game: 'balloons', words: known });
  return step;
}
// A review is a string of small games. Yes-or-no warms up the hardest word, memory is a break halfway.
function buildReview(round) {
  const steps = round.map(({ word, form }) => reviewStep(word, form));
  if (steps.length < 3) return steps;
  const [first, ...rest] = steps;
  rest.splice(2, 0, first);
  rest.splice(Math.ceil(rest.length / 2) + 1, 0, { type: 'memory', word: round[0].word, words: shuffle(round.map((x) => x.word)).slice(0, 4) });
  return [{ type: 'yesno', word: round[0].word }, ...rest];
}

const newRun = (kind, steps, extra) => ({ kind, steps, i: 0, seen: new Set(), grown: 0, need: {}, turns: {}, found: [], ...extra });
function startLesson(lesson) {
  say(lesson.title, 'nl');
  renderStep(newRun('lesson', buildLesson(lesson), { lesson }));
}
function startReview() {
  const round = Progress.reviewRound(profile, LESSONS, today());
  say('We gaan herhalen!', 'nl');
  renderStep(newRun('review', buildReview(round)));
}
function startStory(world) {
  say(world.story.title, 'nl');
  renderStep(newRun('story', [
    ...world.story.lines.map((word) => ({ type: 'line', word })),
    ...world.story.questions.map((word) => ({ type: 'question', word })),
  ], { world }));
}

// Only the first answer to a word in a round can raise its level; later ones count for the streak.
function record(run, word, right) {
  if (!profile || !run.seen) return;
  const again = run.seen.has(word.fr);
  run.seen.add(word.fr);
  const before = Progress.levelOf(profile, word.fr);
  const stickers = profile.stickers.length;
  if (Progress.answer(profile, word.fr, right, today(), { again }) > before) run.grown++;
  if (profile.stickers.length > stickers) run.found.push(word);
  const lesson = LESSONS.find((l) => l.words.includes(word));
  if (lesson) Progress.updateStars(profile, lesson);
  store.save();
}
// A missed word comes back a few questions later, until it went right twice in a row. Never more than 5 times: tomorrow is another day.
function comeBack(run, word, right) {
  if (!run.need) return;
  if (!right) run.need[word.fr] = 2;
  else if (run.need[word.fr]) run.need[word.fr]--;
  if (!run.need[word.fr] || (run.turns[word.fr] || 0) >= 5) return;
  run.turns[word.fr] = (run.turns[word.fr] || 0) + 1;
  const step = { ...reviewStep(word, run.turns[word.fr] % 2 ? 'feed' : 'listen'), options: 3, words: false };
  run.steps.splice(Math.min(run.i + 3, run.steps.length), 0, step);
}
// Wrong options come from the word's own lesson: those pictures are known to differ clearly.
const lessonOf = (run, word) => LESSONS.find((l) => l.words.includes(word)) || run.lesson;
const siblings = (run, word) => lessonOf(run, word).words.filter((w) => w !== word);

function shell(run) {
  app.innerHTML = '';
  const top = el(`<div class="topbar">
      <button class="icon-btn" aria-label="Stoppen">✖️</button>
      <div class="progress" role="progressbar" aria-label="Voortgang" aria-valuemin="0" aria-valuemax="${run.steps.length}" aria-valuenow="${run.i}"><div style="width:${(run.i / run.steps.length) * 100}%"></div></div>
    </div>`);
  top.querySelector('.icon-btn').onclick = renderHome;
  app.append(top);
  const stage = el('<div class="stage"></div>');
  app.append(stage);
  return stage;
}

function next(run) {
  run.i++;
  if (run.i >= run.steps.length) renderDone(run);
  else renderStep(run);
}

const STEPS = {
  intro: (...a) => stepIntro(...a), line: (...a) => stepIntro(...a), pick: (...a) => stepPick(...a), question: (...a) => stepQuestion(...a),
  yesno: (...a) => stepYesNo(...a), memory: (...a) => stepMemory(...a),
  speak: (...a) => stepSpeak(...a), phrase: (...a) => stepSpeak(...a), recall: (...a) => stepSpeak(...a),
};
function renderStep(run) {
  token++;
  const t = token;
  const step = run.steps[run.i];
  STEPS[step.type](run, step.word, shell(run), t);
}

// 1. Discover: picture, Dutch meaning, French. Also used for the lines of a story.
function stepIntro(run, word, stage, t) {
  const story = run.steps[run.i]?.type === 'line';
  const card = el(`<button class="card pop"><div class="pic">${pictureHtml(word.emoji)}</div>${wordHtml(word)}<div class="meaning">${word.nl}</div></button>`);
  const row = el(`<div class="row">
      <button class="big-btn" aria-label="Nog eens luisteren">🔊</button>
      <button class="big-btn go" aria-label="Verder" disabled>➡️</button>
    </div>`);
  const [replay, go] = row.querySelectorAll('button');
  card.onclick = replay.onclick = () => { hush(); say(word.fr); go.disabled = false; };
  go.onclick = () => { hush(); next(run); };
  stage.append(card, row);
  (async () => {
    await wait(300);
    if (!alive(t)) return;
    hush();
    if (story) {
      await say(word.fr);
      if (!alive(t)) return;
      go.disabled = false;
      return;
    }
    await say(word.nl, 'nl');
    if (!alive(t)) return;
    await wait(200);
    await say('In het Frans:', 'nl');
    if (!alive(t)) return;
    await say(word.fr);
    if (!alive(t)) return;
    go.disabled = false;
  })();
}

// 3. Say it (word), 4. use it (phrase, after a question from Coco), or recall it from the picture alone.
function stepSpeak(run, word, stage, t) {
  const type = run.steps[run.i]?.type || 'speak';
  const recall = type === 'recall';
  const withMic = useMic();
  let tries = 0;
  const card = el(`<button class="card pop"><div class="pic">${pictureHtml(word.emoji)}</div><div class="text">${
    recall ? `<div class="word">${word.nl}</div>` : `${wordHtml(word)}<div class="meaning">${word.nl}</div>`}</div></button>`);
  const hint = el('<div class="hint" role="status">Luister goed... 👂</div>');
  const row = el('<div class="row"></div>');
  const replay = el(`<button class="big-btn" aria-label="Nog eens luisteren" ${recall ? 'hidden' : ''}>🔊</button>`);
  const action = withMic
    ? el('<button class="big-btn mic" aria-label="Inspreken" disabled>🎤</button>')
    : el('<button class="big-btn go" aria-label="Gezegd!" disabled>✅</button>');
  // Way out whenever the microphone does not cooperate.
  const skip = el('<button class="big-btn go" aria-label="Verder zonder microfoon" hidden>➡️</button>');
  skip.onclick = () => { hush(); if (recall) reveal(); else next(run); };
  row.append(replay, action, skip);
  if (word.ask) stage.append(el(`<div class="bubble"><span class="coco">🐸</span><span><span lang="fr">${word.ask.fr}</span><br><small>${word.ask.nl}</small></span></div>`));
  // What the browser wrote down, so a parent can tell a poor microphone from a poor pronunciation.
  const heardLine = el('<div class="heard" lang="fr" hidden></div>');
  const showHeard = (heard) => { heardLine.hidden = !heard.length; heardLine.textContent = heard.length ? `Ik hoorde: ${heard[0]}` : ''; };
  stage.append(card, hint, heardLine, row);
  if (mic.off && store.data.settings.judge !== 'off') {
    const note = el('<div class="note" role="status"></div>');
    note.textContent = `Zonder microfoon: ${micReason(mic.off)}.`;
    stage.append(note);
  }
  const model = () => say(word.fr);
  card.onclick = replay.onclick = () => { if (recall && replay.hidden) return; hush(); model(); };
  const showAnswer = () => {
    card.querySelector('.text').innerHTML = `${wordHtml(word)}<div class="meaning">${word.nl}</div>`;
    replay.hidden = false;
  };

  const success = async () => {
    if (recall) { showAnswer(); record(run, word, true); comeBack(run, word, true); }
    action.disabled = true;
    replay.disabled = true;
    skip.hidden = true;
    chime(true);
    hint.textContent = praise() + ' 🎉';
    card.classList.remove('pop'); void card.offsetWidth; card.classList.add('pop');
    if (recall) await model();
    if (!alive(t)) return;
    await say(hint.textContent.replace(' 🎉', ''), 'nl');
    if (alive(t)) next(run);
  };
  // Recalling without a microphone: the child hears the answer and judges itself. "Not yet" is no mistake: the word
  // comes back as a picture question, and that answer counts.
  const reveal = async () => {
    showAnswer();
    action.remove();
    skip.remove();
    stage.querySelector('.note')?.remove();
    hint.textContent = 'Luister. Had je het goed?';
    const known = el('<button class="text-btn main">👍 Wist ik</button>');
    const unknown = el('<button class="text-btn main">🔁 Nog niet</button>');
    known.onclick = () => { hush(); record(run, word, true); chime(true); next(run); };
    unknown.onclick = () => { hush(); comeBack(run, word, false); next(run); };
    row.append(known, unknown);
    await model();
    if (alive(t)) await say('Had je het goed?', 'nl');
  };

  const again = () => { action.disabled = false; hint.textContent = 'Druk op de microfoon 🎤'; };
  if (!withMic) {
    action.onclick = () => (recall ? (hush(), reveal()) : success());
  } else {
    action.onclick = async () => {
      hush();
      action.disabled = true;
      hint.textContent = 'Wacht even... ⏳';
      const slow = setTimeout(() => { if (alive(t)) skip.hidden = false; }, LISTEN.slow);
      const { heard, sound, error, cancelled } = await listen({
        isGood: (h) => matches(word, h),
        onReady: () => {
          clearTimeout(slow);
          action.classList.add('listening');
          hint.textContent = 'Zeg het maar! 🗣️';
        },
      });
      clearTimeout(slow);
      if (!alive(t) || !action.isConnected) return;
      action.classList.remove('listening');
      if (cancelled) return again();
      showHeard(heard);
      if (matches(word, heard)) return success();
      if (error) {
        if (micFailed(error)) {
          hint.textContent = 'De microfoon doet het niet';
          await say('De microfoon doet het niet. Zeg het hardop en tik op het vinkje.', 'nl');
          if (alive(t)) renderStep(run);
          return;
        }
        skip.hidden = false;
        hint.textContent = 'Dat ging even mis. Nog een keer 🙂';
        await say('Dat ging even mis. Probeer het nog een keer.', 'nl');
        if (alive(t)) again();
        return;
      }
      tries++;
      if (tries >= 2) {
        // Twice is enough: the recogniser is the weak link, not the child. Hear it once more and go on; nothing counts as wrong.
        action.disabled = true;
        skip.hidden = true;
        hint.textContent = 'Goed geprobeerd! 👍';
        if (recall) { showAnswer(); comeBack(run, word, false); }
        await say('Goed geprobeerd!', 'nl');
        if (!alive(t)) return;
        await model();
        if (alive(t)) next(run);
        return;
      }
      skip.hidden = false;
      // Only claim silence when there really was silence.
      const [text, spoken] = heard.length ? ['Bijna! Nog één keer 🙂', recall ? 'Bijna! Probeer nog één keer.' : 'Bijna! Luister nog één keer.']
        : sound ? ['Ik verstond het niet goed. Nog een keer 🙂', 'Ik verstond het niet goed. Nog een keer.']
          : ['Ik hoorde niks. Iets harder? 🙂', 'Ik hoorde niks. Zeg het wat harder.'];
      hint.textContent = text;
      await say(spoken, 'nl');
      if (!alive(t)) return;
      if (!recall) await model();
      if (alive(t)) again();
    };
  }

  (async () => {
    await wait(300);
    if (!alive(t)) return;
    hush();
    if (word.ask) {
      hint.textContent = 'Coco vraagt iets 👂';
      await say(word.ask.fr);
      if (!alive(t)) return;
      await say('Jij zegt:', 'nl');
      if (!alive(t)) return;
    }
    if (recall) {
      hint.textContent = 'Hoe zeg je dit in het Frans?';
      await say(`Hoe zeg je in het Frans: ${word.nl}?`, 'nl');
    } else {
      await model();
      if (!alive(t)) return;
      await say('Zeg jij het maar!', 'nl');
    }
    if (!alive(t)) return;
    action.disabled = false;
    if (recall) hint.textContent = withMic ? 'Weet je het? Druk op de microfoon 🎤' : 'Zeg het hardop en tik op ✅';
    else hint.textContent = withMic ? 'Druk op de microfoon 🎤' : 'Zeg het hardop en tik op ✅';
  })();
}

// 2. Recognise: hear (or read) the French and choose the picture. Two games work the same way:
// balloons to pop (with the written word once it is well known) and things to give to Coco, by tapping or dragging.
function stepPick(run, word, stage, t) {
  const step = run.steps[run.i] || {};
  const read = !!step.read;
  const { game } = step;
  const prompt = { balloons: 'Prik de ballon met', feed: 'Geef Coco' }[game] || lessonOf(run, word).prompt || 'Waar is';
  let wrong = false;
  const options = shuffle([word, ...shuffle(siblings(run, word)).slice(0, (step.options || 3) - 1)]);
  const hint = el(`<div class="hint" role="status">${read ? 'Lees het woord. Welk plaatje hoort erbij? 👀' : game ? `${prompt}... 👂` : `${prompt}...? 👂`}</div>`);
  const text = el(`<div class="written" ${read ? '' : 'hidden'}><div class="word" lang="fr">${frenchHtml(word)}</div></div>`);
  const choices = el(`<div class="choices ${game || ''}"></div>`);
  const coco = game === 'feed' ? el('<div class="hungry" role="img" aria-label="Coco">🐸</div>') : null;
  const row = el(`<div class="row"><button class="big-btn" aria-label="Nog eens luisteren">🔊</button>
      <button class="big-btn small" aria-label="Laat het woord zien" ${read ? 'hidden' : ''}>👀</button></div>`);
  const [replay, show] = row.querySelectorAll('button');
  show.onclick = () => { text.hidden = false; show.hidden = true; };
  let locked = true;
  const ask = async () => {
    hush();
    if (!read) await say(prompt, 'nl');
    if (!alive(t)) return;
    const { ok } = (await say(word.fr)) || {};
    if (!alive(t)) return;
    if (ok === false && !read) text.hidden = false; // no working voice: show what cannot be heard
    locked = false;
  };
  for (const opt of options) {
    const b = step.words ? el(`<button class="choice"><span class="label" lang="fr">${opt.fr}</span></button>`)
      : el(`<button class="choice" aria-label="${opt.nl}">${pictureHtml(opt.emoji)}</button>`);
    const choose = async () => {
      if (locked) return;
      locked = true;
      if (opt === word) {
        if (!wrong) { record(run, word, true); comeBack(run, word, true); }
        b.classList.add('right');
        if (coco) coco.classList.add('happy');
        chime(true);
        text.hidden = false;
        hint.textContent = praise() + ' 🎉';
        hush();
        await say(word.fr);
        if (!alive(t)) return;
        await say(hint.textContent.replace(' 🎉', ''), 'nl');
        if (alive(t)) next(run);
      } else {
        if (!wrong) { record(run, word, false); comeBack(run, word, false); }
        wrong = true;
        b.classList.remove('wrong'); void b.offsetWidth; b.classList.add('wrong');
        chime(false);
        hint.textContent = `Dat is ${opt.nl}. Luister nog eens 🙂`;
        await say(opt.fr);
        if (!alive(t)) return;
        await wait(200);
        await ask();
        locked = false;
      }
    };
    b.onclick = choose;
    if (coco) makeDraggable(b, coco, choose);
    choices.append(b);
  }
  replay.onclick = async () => { locked = false; await ask(); };
  stage.append(hint, text, ...(coco ? [coco] : []), choices, row);
  if (read) {
    locked = false;
    say('Welk plaatje hoort bij dit woord?', 'nl');
  } else {
    wait(300).then(() => alive(t) && ask());
  }
}

// Dragging is an extra: a plain tap or the keyboard does the same (WCAG 2.5.7).
function makeDraggable(item, target, drop) {
  let from = null;
  let moved = false;
  item.onpointerdown = (e) => { from = { x: e.clientX, y: e.clientY }; moved = false; item.setPointerCapture?.(e.pointerId); };
  item.onpointermove = (e) => {
    if (!from) return;
    const x = e.clientX - from.x;
    const y = e.clientY - from.y;
    if (Math.hypot(x, y) > 10) moved = true;
    if (moved) item.style.transform = `translate(${x}px, ${y}px)`;
  };
  const release = (e) => {
    if (!from) return;
    from = null;
    setTimeout(() => { moved = false; }, 50); // after the click of this drag, before a next tap or key
    item.style.transform = '';
    const r = target.getBoundingClientRect();
    if (moved && e.type === 'pointerup' && e.clientX > r.left - 20 && e.clientX < r.right + 20 && e.clientY > r.top - 20 && e.clientY < r.bottom + 20) drop();
  };
  item.onpointerup = item.onpointercancel = release;
  // The click that follows a drag must not count as a tap.
  item.addEventListener('click', (e) => { if (moved) { moved = false; e.stopImmediatePropagation(); } }, true);
}

// Quick game: is this picture the word you hear? Half of it is luck, so a right answer does not count, only a wrong one.
function stepYesNo(run, word, stage, t) {
  const shown = Math.random() < 0.5 ? word : shuffle(siblings(run, word))[0];
  const hint = el('<div class="hint" role="status">Klopt dit? 🤔</div>');
  const card = el(`<div class="card"><div class="pic" role="img" aria-label="${shown.nl}">${pictureHtml(shown.emoji)}</div>${wordHtml(word)}</div>`);
  const row = el(`<div class="row"><button class="big-btn" aria-label="Nog eens luisteren">🔊</button>
      <button class="text-btn main">👍 Ja</button><button class="text-btn main">👎 Nee</button></div>`);
  const [replay, yes, no] = row.querySelectorAll('button');
  replay.onclick = () => { hush(); say(word.fr); };
  const reply = async (saidYes) => {
    yes.disabled = no.disabled = true;
    hush();
    const right = saidYes === (shown === word);
    chime(right);
    if (!right) { record(run, word, false); comeBack(run, word, false); }
    hint.textContent = `${right ? `${praise()} 🎉` : 'Kijk eens 🙂'} Dit is ${shown.nl}.`;
    card.querySelector('.word').innerHTML = frenchHtml(shown);
    card.querySelector('.sound').textContent = shown.sound;
    await say(shown.fr);
    if (!alive(t)) return;
    await wait(400);
    if (alive(t)) next(run);
  };
  yes.onclick = () => reply(true);
  no.onclick = () => reply(false);
  stage.append(hint, card, row);
  wait(300).then(async () => {
    if (!alive(t)) return;
    hush();
    await say('Is dit', 'nl');
    if (alive(t)) say(word.fr);
  });
}

// Memory: the French word goes with its picture. No clock; a miss is about places, not French, so nothing is recorded.
function stepMemory(run, word, stage, t) {
  const { words } = run.steps[run.i];
  const hint = el('<div class="hint" role="status">Memory: zoek het woord bij het plaatje</div>');
  const grid = el('<div class="memory"></div>');
  const cards = shuffle(words.flatMap((w) => [{ w, text: true }, { w }]));
  let open = [];
  let left = words.length;
  const cover = (c) => { c.b.className = 'memory-card'; c.b.innerHTML = '🐸'; c.b.setAttribute('aria-label', `Kaart ${c.nr}, dicht`); };
  cards.forEach((c, i) => {
    c.nr = i + 1;
    c.b = el('<button></button>');
    cover(c);
    c.b.onclick = async () => {
      if (c.found || open.includes(c)) return;
      if (open.length === 2) { open.forEach(cover); open = []; } // two wrong cards stay open until the next tap
      open.push(c);
      c.b.className = 'memory-card open';
      c.b.innerHTML = c.text ? `<span class="label" lang="fr">${frenchHtml(c.w)}</span>` : pictureHtml(c.w.emoji);
      c.b.setAttribute('aria-label', `Kaart ${c.nr}: ${c.text ? c.w.fr : `plaatje van ${c.w.nl}`}`);
      hush();
      const pair = open.length === 2 && open[0].w === open[1].w;
      if (pair) {
        open.forEach((x) => { x.found = true; x.b.classList.add('found'); });
        open = [];
        left--;
        chime(true);
        hint.textContent = `${praise()} ${c.w.fr} is ${c.w.nl} 🎉`;
      } else if (open.length === 2) hint.textContent = 'Die horen niet bij elkaar. Draai maar verder 🙂';
      if (c.text || pair) await say(c.w.fr);
      if (alive(t) && !left && pair) { await wait(500); if (alive(t)) next(run); }
    };
    grid.append(c.b);
  });
  stage.append(hint, grid);
  wait(300).then(() => { if (alive(t)) { hush(); say('Zoek het woord bij het plaatje.', 'nl'); } });
}

// ---------- sticker book ----------
// Difficult words are treasures: three times right in a row turns one into a sticker.
function renderStickers() {
  clearScreen();
  const find = (fr) => LESSONS.flatMap((l) => l.words).find((w) => w.fr === fr);
  const stage = el(`<div class="stage"><h1 class="title">📒 Stickerboek</h1><div class="stickers"></div>
      <div class="hunt"></div><div class="row"><button class="big-btn go" aria-label="Naar huis">🏠</button></div></div>`);
  const book = stage.querySelector('.stickers');
  for (const word of profile.stickers.map(find).filter(Boolean)) {
    const b = el(`<button class="sticker">${pictureHtml(word.emoji)}<span class="label" lang="fr">${word.fr}</span></button>`);
    b.onclick = () => { hush(); say(word.fr); };
    book.append(b);
  }
  const hunt = stage.querySelector('.hunt');
  const open = Progress.treasures(profile).map(find).filter(Boolean);
  if (!profile.stickers.length) book.append(el('<p class="note">Nog geen stickers. Lastige woorden zijn schatjes: heb je er een 3 keer achter elkaar goed, dan wordt het een sticker.</p>'));
  if (open.length) {
    hunt.append(el('<h2>💎 Schatjes om te verdienen</h2>'));
    const list = el('<ul></ul>');
    for (const word of open) {
      const { streak } = profile.words[word.fr];
      list.append(el(`<li><span class="mini">${word.emoji}</span> <span lang="fr">${word.fr}</span> <span role="img" aria-label="${streak} van 3 goed">${'🟢'.repeat(streak)}${'⚪'.repeat(3 - streak)}</span></li>`));
    }
    hunt.append(list);
  }
  stage.querySelector('.go').onclick = renderHome;
  app.append(stage);
}

// A question about the story, in Dutch, answered with a picture; the French line gives the answer.
function stepQuestion(run, question, stage, t) {
  const hint = el('<div class="hint" role="status"></div>');
  hint.textContent = question.nl;
  const choices = el('<div class="choices"></div>');
  const line = el(`<div class="written" hidden>${wordHtml(question)}</div>`);
  const row = el('<div class="row"><button class="big-btn" aria-label="Nog eens luisteren">🔊</button></div>');
  let done = false;
  row.firstElementChild.onclick = () => { hush(); say(question.nl, 'nl'); };
  for (const emoji of shuffle([question.answer, ...question.others])) {
    const b = el(`<button class="choice">${pictureHtml(emoji)}</button>`);
    b.onclick = async () => {
      if (done) return;
      hush();
      const right = emoji === question.answer;
      line.hidden = false; // right or wrong: hear and see the line again
      chime(right);
      if (right) { done = true; b.classList.add('right'); hint.textContent = praise() + ' 🎉'; } else {
        b.classList.remove('wrong'); void b.offsetWidth; b.classList.add('wrong');
        hint.textContent = `Luister nog eens 🙂 ${question.nl}`;
      }
      await say(question.fr);
      if (alive(t) && right) next(run);
    };
    choices.append(b);
  }
  stage.append(hint, line, choices, row);
  wait(300).then(() => { if (alive(t)) { hush(); say(question.nl, 'nl'); } });
}

// ---------- end of a round ----------
function renderDone(run) {
  token++;
  let stars = 0;
  let message = '';
  if (profile) {
    if (run.kind === 'lesson') {
      stars = Progress.finishLesson(profile, run.lesson, today());
      message = stars === 3 ? 'Deze woorden zitten er goed in!' : 'Meer sterren? Herhaal de woorden morgen met Coco!';
    } else if (run.kind === 'story') {
      profile.stories[run.world.id] = true;
      message = 'Je hebt een heel verhaal in het Frans gelezen!';
    } else message = run.grown ? `${plural(run.grown, 'woord is', 'woorden zijn')} sterker geworden!` : 'Goed geoefend!';
    Progress.practised(profile, today());
    store.save();
  }
  app.innerHTML = '';
  const title = { lesson: 'Bravo! Les klaar!', review: 'Bravo! Goed herhaald!', story: 'Bravo! Verhaal uit!' }[run.kind] || 'Bravo!';
  const stage = el(`<div class="stage">
      <div class="done-coco" aria-hidden="true">🐸</div>
      ${run.kind === 'lesson' ? `<div class="done-stars pop">${starsHtml(stars)}</div>` : ''}
      <div class="hint" role="status">${title}</div>
      <p class="note">${message}</p>
      ${run.found?.length ? `<div class="found-stickers pop"><strong>Nieuwe sticker!</strong> ${run.found.map((w) => `<span class="mini">${w.emoji}</span>`).join(' ')}</div>` : ''}
      <div class="row">
        <button class="big-btn" aria-label="Nog een keer">🔁</button>
        <button class="big-btn go" aria-label="Naar huis">🏠</button>
      </div>
    </div>`);
  const [again, home] = stage.querySelectorAll('.row button');
  again.onclick = () => ({ lesson: () => startLesson(run.lesson), review: startReview, story: () => startStory(run.world) })[run.kind]();
  home.onclick = renderHome;
  app.append(stage);
  chime(true);
  confetti();
  say(`${title} ${message}`, 'nl');
}

function confetti() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const bits = ['🎉', '⭐', '🎈', '🌟', '💛', '🐸'];
  for (let i = 0; i < 28; i++) {
    const c = el(`<div class="confetti" aria-hidden="true">${bits[i % bits.length]}</div>`);
    c.style.left = Math.random() * 100 + 'vw';
    c.style.animationDuration = 2 + Math.random() * 2 + 's';
    c.style.animationDelay = Math.random() * 0.8 + 's';
    document.body.append(c);
    setTimeout(() => c.remove(), 5000);
  }
}

// ---------- boot ----------
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
if (store.data.profiles.length === 1) profile = store.data.profiles[0];
renderHome();
