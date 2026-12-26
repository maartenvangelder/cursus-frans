'use strict';

const app = document.getElementById('app');
const STORE_KEY = 'cursus-frans-v1';
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;

// ---------- persistent state ----------
const store = (() => {
  let data = {};
  try { data = JSON.parse(localStorage.getItem(STORE_KEY)) || {}; } catch (e) { data = {}; }
  data.stars ||= {};
  data.settings ||= { mic: !!SR };
  const save = () => localStorage.setItem(STORE_KEY, JSON.stringify(data));
  return { data, save };
})();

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
      r.maxAlternatives = 5;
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
const useMic = () => !!SR && store.data.settings.mic && !mic.off;
// Returns true when the microphone should be given up on for now.
function micFailed(error) {
  const temporary = ['network', 'aborted', 'audio-capture'].includes(error);
  if (temporary && ++mic.hiccups < 2) return false;
  mic.off = error;
  return true;
}

const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();

function stripArticle(s) {
  const parts = s.split(' ');
  if (parts.length > 1 && ['le', 'la', 'les', 'l', 'un', 'une'].includes(parts[0])) return parts.slice(1).join(' ');
  return s;
}

function levenshtein(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
  }
  return d[a.length][b.length];
}
const similar = (a, b) => 1 - levenshtein(a, b) / Math.max(a.length, b.length, 1);

// Young children pronounce imperfectly; we're deliberately generous.
function matches(word, heard) {
  const full = norm(word.fr);
  const targets = [full, stripArticle(full), ...(word.accept || []).map(norm)];
  return heard.some((h) => {
    const t = norm(h);
    if (!t) return false;
    const bare = stripArticle(t); // compare without articles: "le chat" vs "le chien" is not close
    return targets.some((target) => {
      if ((' ' + t + ' ').includes(' ' + target + ' ')) return true;
      if (similar(bare, stripArticle(target)) >= 0.6) return true;
      return t.split(' ').some((w) => w.length > 1 && similar(w, target) >= 0.7);
    });
  });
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
// The French word with its pronunciation in Dutch letters underneath.
const wordHtml = (word) => `<div class="word" lang="fr">${word.fr}</div>${word.sound ? `<div class="sound">${word.sound}</div>` : ''}`;
function starsHtml(n) {
  return [0, 1, 2].map((i) => `<span class="${i < n ? '' : 'star-off'}">⭐</span>`).join('');
}
const PRAISE = ['Goed zo!', 'Super!', 'Knap hoor!', 'Bravo!', 'Wauw!'];
const praise = () => PRAISE[Math.floor(Math.random() * PRAISE.length)];

// ---------- home ----------
function renderHome() {
  token++;
  hush();
  app.innerHTML = '';
  const header = el(`<div class="home-header">
      <div><span class="mascot">🐸</span> <h1 style="display:inline">Frans met Coco</h1></div>
      <button class="icon-btn" aria-label="Instellingen voor ouders">⚙️</button>
    </div>`);
  header.querySelector('.icon-btn').onclick = renderSettings;
  header.querySelector('.mascot').onclick = () => say('Bonjour! Ik ben Coco. Kies maar een plaatje!', 'nl');
  app.append(header);

  const grid = el('<div class="lesson-grid"></div>');
  for (const lesson of LESSONS) {
    const tile = el(`<button class="lesson-tile" style="background:${lesson.color}">
        <div class="big">${lesson.emoji}</div>
        <div class="name">${lesson.title}</div>
        <div class="stars">${starsHtml(store.data.stars[lesson.id] || 0)}</div>
      </button>`);
    tile.onclick = () => startLesson(lesson);
    grid.append(tile);
  }
  app.append(grid);
}

// ---------- settings (for parents) ----------
function renderSettings() {
  token++;
  hush();
  app.innerHTML = '';
  const panel = el(`<div class="stage"><div class="panel">
      <h2>Voor ouders</h2>
      <label><input type="checkbox" id="mic" ${store.data.settings.mic ? 'checked' : ''} ${SR ? '' : 'disabled'}>
        Microfoon gebruiken bij "zeg het na"</label>
      <small>${SR
        ? 'Uit: je kind zegt het hardop en jij tikt op ✅. Handig als de microfoon het niet goed verstaat.'
        : 'Deze browser kan geen spraak herkennen. Je kind zegt het hardop en jij tikt op ✅.'}
        ${mic.off ? `<br><strong>Nu uit: ${micReason(mic.off)}.</strong>` : ''}</small>
      <p>Franse stem: <strong id="voice-fr">...</strong><br>Nederlandse stem: <strong id="voice-nl">...</strong></p>
      <p><small>Klinkt de stem als een computer? Op een iPhone kun je gratis een betere downloaden: Instellingen → Toegankelijkheid →
        Gesproken materiaal → Stemmen → Frans. Kies een stem uit Frankrijk met "Verbeterd" of "Premium" erbij, bijvoorbeeld
        Audrey of Thomas. Open de app daarna opnieuw; staat de naam hierboven, dan gebruikt de app hem.</small></p>
      <p><small>Onder elk Frans woord staat in Nederlandse klanken hoe je het ongeveer zegt. De n in woorden als
        <em>bon</em>-zjoer en la-<em>pen</em> hoor je bijna niet: die klank gaat door de neus. Luister met 🔊 hoe het echt klinkt.</small></p>
      <p><button class="text-btn" id="test">🔊 Test Franse stem</button>
         <button class="text-btn" id="reset">Sterren wissen</button></p>
      <p><button class="text-btn" id="check">🩺 Test geluid en microfoon</button></p>
      <pre id="report" role="status" style="white-space:pre-wrap;text-align:left"></pre>
      <p><button class="text-btn" id="back">⬅️ Terug</button></p>
    </div></div>`);
  panel.querySelector('#mic').onchange = (e) => { store.data.settings.mic = e.target.checked; store.save(); mic.off = null; mic.hiccups = 0; };
  voicesReady().then(() => {
    for (const lang of ['fr', 'nl']) {
      const [best] = rankVoices(lang);
      panel.querySelector(`#voice-${lang}`).textContent = best ? `${best.name} (${best.lang})` : 'geen stem gevonden op dit apparaat';
    }
  });
  panel.querySelector('#test').onclick = () => say('Bonjour! Je suis Coco la grenouille.');
  panel.querySelector('#reset').onclick = () => {
    if (confirm('Alle sterren wissen?')) { store.data.stars = {}; store.save(); }
  };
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
function buildSteps(lesson) {
  const steps = [];
  for (const w of lesson.words) {
    steps.push({ type: 'intro', word: w });
    steps.push({ type: 'speak', word: w });
  }
  const picks = shuffle([...lesson.words, ...shuffle(lesson.words).slice(0, 2)]);
  for (const w of picks) steps.push({ type: 'pick', word: w });
  // finish with one more speaking round in random order
  for (const w of shuffle(lesson.words).slice(0, 2)) steps.push({ type: 'speak', word: w });
  return steps;
}

function startLesson(lesson) {
  const run = { lesson, steps: buildSteps(lesson), i: 0, scored: 0, firstTry: 0 };
  say(lesson.title, 'nl');
  renderStep(run);
}

function shell(run) {
  app.innerHTML = '';
  const top = el(`<div class="topbar">
      <button class="icon-btn" aria-label="Stoppen">✖️</button>
      <div class="progress"><div style="width:${(run.i / run.steps.length) * 100}%"></div></div>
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

function renderStep(run) {
  token++;
  const t = token;
  const step = run.steps[run.i];
  const stage = shell(run);
  ({ intro: stepIntro, speak: stepSpeak, pick: stepPick })[step.type](run, step.word, stage, t);
}

// 1. Introduce a new word: picture, Dutch meaning, French word.
function stepIntro(run, word, stage, t) {
  const card = el(`<button class="card pop"><div class="pic">${pictureHtml(word.emoji)}</div>${wordHtml(word)}</button>`);
  const row = el(`<div class="row">
      <button class="big-btn" aria-label="Nog eens luisteren">🔊</button>
      <button class="big-btn go" aria-label="Verder" disabled>➡️</button>
    </div>`);
  const [replay, go] = row.querySelectorAll('button');
  card.onclick = replay.onclick = () => { hush(); say(word.fr); };
  go.onclick = () => { hush(); next(run); };
  stage.append(card, row);
  (async () => {
    await wait(300);
    hush();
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

// 2. Say it yourself (speech recognition, or parent confirmation as fallback).
function stepSpeak(run, word, stage, t) {
  const withMic = useMic();
  let tries = 0;
  if (!run.steps[run.i].counted) { run.steps[run.i].counted = true; run.scored++; }
  const card = el(`<button class="card pop"><div class="pic">${pictureHtml(word.emoji)}</div>${wordHtml(word)}</button>`);
  const hint = el('<div class="hint">Luister goed... 👂</div>');
  const row = el('<div class="row"></div>');
  const replay = el('<button class="big-btn" aria-label="Nog eens luisteren">🔊</button>');
  const action = withMic
    ? el('<button class="big-btn mic" aria-label="Inspreken" disabled>🎤</button>')
    : el('<button class="big-btn go" aria-label="Gezegd!" disabled>✅</button>');
  // Way out whenever the microphone does not cooperate.
  const skip = el('<button class="big-btn go" aria-label="Verder zonder microfoon" hidden>➡️</button>');
  skip.onclick = () => { hush(); next(run); };
  row.append(replay, action, skip);
  stage.append(card, hint, row);
  if (mic.off && store.data.settings.mic) {
    const note = el('<div class="note" role="status"></div>');
    note.textContent = `Zonder microfoon: ${micReason(mic.off)}.`;
    stage.append(note);
  }
  card.onclick = replay.onclick = () => { hush(); say(word.fr); };

  const success = async (first) => {
    if (first) run.firstTry++;
    action.disabled = true;
    replay.disabled = true;
    skip.hidden = true;
    chime(true);
    hint.textContent = praise() + ' 🎉';
    card.classList.remove('pop'); void card.offsetWidth; card.classList.add('pop');
    await say(hint.textContent.replace(' 🎉', ''), 'nl');
    if (alive(t)) next(run);
  };

  const again = () => { action.disabled = false; hint.textContent = 'Druk op de microfoon 🎤'; };
  if (!withMic) {
    action.onclick = () => success(true);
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
      if (!alive(t)) return;
      action.classList.remove('listening');
      if (cancelled) return again();
      if (matches(word, heard)) return success(tries === 0);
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
      chime(false);
      if (tries >= 3) {
        // Never get stuck: a good attempt is good enough.
        hint.textContent = 'Goed geprobeerd! 👍';
        await say('Goed geprobeerd!', 'nl');
        if (alive(t)) next(run);
        return;
      }
      skip.hidden = false;
      // Only claim silence when there really was silence.
      const [text, spoken] = heard.length ? ['Bijna! Nog een keer 🙂', 'Bijna! Luister nog een keer.']
        : sound ? ['Ik verstond het niet goed. Nog een keer 🙂', 'Ik verstond het niet goed. Luister nog een keer.']
          : ['Ik hoorde niks. Iets harder? 🙂', 'Ik hoorde niks. Zeg het wat harder.'];
      hint.textContent = text;
      await say(spoken, 'nl');
      if (!alive(t)) return;
      await say(word.fr);
      if (alive(t)) again();
    };
  }

  (async () => {
    await wait(300);
    hush();
    await say(word.fr);
    if (!alive(t)) return;
    await say('Zeg jij het maar!', 'nl');
    if (!alive(t)) return;
    action.disabled = false;
    hint.textContent = withMic ? 'Druk op de microfoon 🎤' : 'Zeg het hardop en tik op ✅';
  })();
}

// 3. Listen and pick the right picture.
function stepPick(run, word, stage, t) {
  run.scored++;
  let wrong = false;
  const others = shuffle(run.lesson.words.filter((w) => w !== word)).slice(0, 2);
  const options = shuffle([word, ...others]);
  const hint = el('<div class="hint">Waar is...? 👂</div>');
  const replay = el('<button class="big-btn" aria-label="Nog eens luisteren">🔊</button>');
  const choices = el('<div class="choices"></div>');
  let locked = true;
  const ask = async () => {
    hush();
    await say('Waar is', 'nl');
    if (!alive(t)) return;
    await say(word.fr);
    locked = false;
  };
  for (const opt of options) {
    const b = el(`<button class="choice">${pictureHtml(opt.emoji)}</button>`);
    b.onclick = async () => {
      if (locked) return;
      if (opt === word) {
        locked = true;
        if (!wrong) run.firstTry++;
        b.classList.add('right');
        chime(true);
        hint.textContent = praise() + ' 🎉';
        hush();
        await say(word.fr);
        if (!alive(t)) return;
        await say(hint.textContent.replace(' 🎉', ''), 'nl');
        if (alive(t)) next(run);
      } else {
        wrong = true;
        b.classList.remove('wrong'); void b.offsetWidth; b.classList.add('wrong');
        chime(false);
        hint.textContent = 'Oeps, nog een keer! 🙂';
        locked = true;
        await say(opt.fr);
        if (!alive(t)) return;
        await ask();
      }
    };
    choices.append(b);
  }
  replay.onclick = ask;
  stage.append(hint, choices, replay);
  wait(300).then(() => alive(t) && ask());
}

// ---------- end of lesson ----------
function renderDone(run) {
  token++;
  const ratio = run.firstTry / Math.max(run.scored, 1);
  const stars = ratio >= 0.85 ? 3 : ratio >= 0.55 ? 2 : 1;
  const id = run.lesson.id;
  store.data.stars[id] = Math.max(store.data.stars[id] || 0, stars);
  store.save();

  app.innerHTML = '';
  const stage = el(`<div class="stage">
      <div class="mascot" style="font-size:120px">🐸</div>
      <div class="done-stars pop">${starsHtml(stars)}</div>
      <div class="hint">Bravo! Les klaar!</div>
      <div class="row">
        <button class="big-btn" aria-label="Nog een keer">🔁</button>
        <button class="big-btn go" aria-label="Naar huis">🏠</button>
      </div>
    </div>`);
  const [again, home] = stage.querySelectorAll('.row button');
  again.onclick = () => startLesson(run.lesson);
  home.onclick = renderHome;
  app.append(stage);
  chime(true);
  confetti();
  say('Bravo! Super goed gedaan!', 'nl');
}

function confetti() {
  const bits = ['🎉', '⭐', '🎈', '🌟', '💛', '🐸'];
  for (let i = 0; i < 28; i++) {
    const c = el(`<div class="confetti">${bits[i % bits.length]}</div>`);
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
renderHome();
