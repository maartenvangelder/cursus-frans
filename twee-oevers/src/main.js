import * as S from './sim.js';
import { W, N, NORTH, BRIDGE_X, riverTop, idx, inside, bankOf } from './world.js';
import { Scene } from './scene.js';
import { Link } from './net.js';

const $ = (id) => document.getElementById(id), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text !== undefined) e.textContent = text; if (cls) e.className = cls; return e; };
const setText = (node, text) => { if (node.textContent !== text) node.textContent = text; };
const euro = (v) => '€' + Math.floor(v).toLocaleString('nl-NL');
const store = { get(k) { try { return JSON.parse(localStorage.getItem('twee-oevers-' + k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem('twee-oevers-' + k, JSON.stringify(v)); } catch { /* private mode: play on without saving */ } }, drop(k) { try { localStorage.removeItem('twee-oevers-' + k); } catch { /* nothing to remove */ } } };

let game = null;      // { state, bank, mode: 'solo' | 'host' | 'guest' }
let link = null, tool = null, cursor = null, seen = 0, clock = null, inviteUrl = '', answerUrl = '', linkText = '', said = '', saidUntil = 0;
let scene;
try { scene = new Scene($('stage'), { calm }); } catch { $('menuTitle').after(el('p', 'Dit apparaat kan geen 3D tonen in de browser (WebGL ontbreekt). Probeer een andere browser of een ander apparaat.')); }

// ---- Sound ----------------------------------------------------------------------------------------
let audio, soundOn = store.get('sound') !== false;
function tone(notes, type = 'triangle', gap = .09, volume = .06) {
  if (!soundOn || navigator.userActivation?.hasBeenActive === false) return;
  try {
    audio ||= new AudioContext(); if (audio.state === 'suspended') audio.resume();
    notes.forEach((f, i) => { const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * gap; o.type = type; o.frequency.value = f; g.gain.setValueAtTime(volume, t); g.gain.exponentialRampToValueAtTime(.0001, t + .28); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + .3); });
  } catch { /* no sound available */ }
}
const SOUND = { good: [523, 659], bad: [220, 175, 147], warn: [392, 392, 330], goal: [523, 659, 784, 1047], point: [880, 660] };

// ---- Tools ----------------------------------------------------------------------------------------
const TOOLS = [
  { id: 'look', name: 'Kijken', hint: 'Tik op een gebouw om te zien wat het nodig heeft.' },
  { id: 'road', name: 'Weg', type: S.ROAD, drag: true, hint: 'Sleep om een weg te leggen.' },
  { id: 'house', name: 'Huis', type: S.HOUSE, hint: 'Zet een huis direct naast een weg.' },
  { id: 'work', name: 'Bedrijf', type: S.WORK, hint: 'Hier werken mensen. Zet het direct naast een weg.' },
  { id: 'field', name: 'Akker', type: S.FIELD, drag: true, hint: 'Sleep om akkers aan te leggen. Een akker geeft eten en heeft geen weg nodig.' },
  { id: 'turbine', name: 'Windmolen', type: S.TURBINE, hint: 'Geeft stroom en heeft geen weg nodig.' },
  { id: 'park', name: 'Park', type: S.PARK, hint: 'Huizen binnen vier vakjes worden groter en blijer.' },
  { id: 'school', name: 'School', type: S.SCHOOL, hint: 'Huizen binnen negen vakjes kunnen nog groter worden.' },
  { id: 'dike', name: 'Dijk', type: S.DIKE, drag: true, hint: 'Sleep langs het water. Alleen een rij zonder gaten houdt de storm tegen.' },
  { id: 'remove', name: 'Slopen', type: S.EMPTY, hint: 'Tik op wat weg mag. Je krijgt een kwart van het geld terug.' },
  { id: 'point', name: 'Aanwijzen', hint: 'Tik op een plek. Je medespeler ziet daar een speld.' },
];
for (const t of TOOLS) {
  const b = el('button'); b.type = 'button'; b.dataset.tool = t.id;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), use = document.createElementNS('http://www.w3.org/2000/svg', 'use'); svg.setAttribute('aria-hidden', 'true'); use.setAttribute('href', '#i-' + t.id); svg.append(use);
  b.append(svg, el('span', t.name)); if (t.type) b.append(el('small', '€' + S.COST[t.type]));
  b.addEventListener('click', () => choose(t)); $('tools').append(b);
}
const toolButtons = [...$('tools').children];
function choose(t) {
  tool = t; $('stage').classList.toggle('build', t.id !== 'look');
  toolButtons.forEach((b) => { const on = b.dataset.tool === t.id; b.setAttribute('aria-pressed', on); b.tabIndex = on ? 0 : -1; });
  scene?.drawPlan([], []); tell(t.hint, 5);
}
$('tools').addEventListener('keydown', (e) => {
  const i = toolButtons.indexOf(document.activeElement), to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: toolButtons.length - 1 }[e.key]; if (i < 0 || to === undefined) return;
  e.preventDefault(); const b = toolButtons[(to + toolButtons.length) % toolButtons.length]; toolButtons.forEach((q) => { q.tabIndex = q === b ? 0 : -1; }); b.focus();
});

// ---- Playing --------------------------------------------------------------------------------------
function tell(text, seconds = 4) { said = text; saidUntil = performance.now() + seconds * 1000; status(); }
function status() { setText($('status'), performance.now() < saidUntil ? said : game ? S.advice(game.state, game.bank) : ''); }

function act(c) {
  if (!game) return;
  if (game.state.paused && c.do === 'build') tell('Het spel staat op pauze. Je kunt wel bouwen.');
  if (game.mode === 'guest') { if (!link?.open || link.lost) return tell('De verbinding is weg. Bouwen kan pas weer als die terug is.'); link.send({ t: 'do', c }); return; }
  result(S.command(game.state, game.bank, c), c); changed();
}
function result(r, c) { if (!r.ok) { tell(r.text); tone([200], 'sine'); } else if (c.do === 'build') tone(c.type === S.EMPTY ? [180, 140] : [330, 440], 'triangle', .05, .04); }
function changed() { refresh(); if (game.mode === 'host') broadcast(); }
const broadcast = () => link?.send({ t: 'state', s: S.pack(game.state) });
let beat = 0;
function tickOnce() {
  if (!game) return;
  if (game.mode === 'guest') { if (++beat % 2 === 0) link?.send({ t: 'beat' }); return; }
  for (let i = 0; i < game.state.speed; i++) S.step(game.state);
  changed(); if (++beat % 5 === 0) save();
}
function save() { if (game && game.mode !== 'guest') store.set(game.mode === 'solo' ? 'solo' : 'together', { s: S.pack(game.state), bank: game.bank }); }
addEventListener('pagehide', save);
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });

function begin(state, bank, mode) {
  if (mode !== 'guest') { link?.close(); link = null; }
  game = { state, bank, mode }; seen = state.eventId; linkText = mode === 'host' ? 'nog niet verbonden' : ''; cursor = null;
  $('top').hidden = $('bottom').hidden = false; $('switch').hidden = mode !== 'solo';
  document.querySelectorAll('dialog[open]').forEach((d) => d.close());
  choose(TOOLS[0]); saidUntil = 0; goHome(); scene?.show(state, bank, true); refresh(); clearInterval(clock); clock = setInterval(tickOnce, 1000); save();
}
function goHome() { const top = riverTop(BRIDGE_X); scene?.look(BRIDGE_X + .5, game.bank === NORTH ? top - 3 : top + 7, innerWidth < 760 ? 21 : 19); }

function news(e) {
  const p = el('p', e.text, e.kind); $('news').append(p); while ($('news').children.length > 2) $('news').firstChild.remove();
  setTimeout(() => p.remove(), e.kind === 'warn' || e.kind === 'goal' ? 12000 : 8000); tone(SOUND[e.kind] || SOUND.good);
  if (e.kind === 'goal') scene?.party();
  if (e.tile !== undefined) { scene?.point(e.tile); if (e.bank !== game.bank || game.mode === 'solo') scene?.look(e.tile % W, (e.tile / W) | 0); }
}

function refresh() {
  if (!game) return;
  const s = game.state, c = s.city[game.bank], m = s.city[1 - game.bank];
  scene?.show(s, game.bank);
  setText($('cityName'), c.name); setText($('people'), String(c.people)); setText($('money'), euro(c.money));
  setText($('income'), (c.income < 0 ? '−' : '+') + Math.abs(c.income).toLocaleString('nl-NL') + ' per dag'); setText($('happy'), c.happy + '%');
  for (const [id, [have, need]] of [['power', c.power], ['food', c.food], ['work', [c.employed, c.workers]]]) { setText($(id), id === 'work' ? `${c.jobs} banen` : `${have} van ${need}`); $(id + 'Box').classList.toggle('short', have < need && (id !== 'work' || need > have + 10)); }
  setText($('mateName'), m.name); setText($('matePeople'), String(m.people)); setText($('linkState'), linkText);
  $('pause').classList.toggle('main', s.paused); setText($('pause'), s.paused ? 'Verder' : 'Pauze');
  for (const b of toolButtons) { const t = TOOLS.find((q) => q.id === b.dataset.tool); if (t.type) b.setAttribute('aria-disabled', c.money < S.COST[t.type]); }
  for (const e of s.events) if (e.id > seen) { seen = e.id; news(e); }
  status(); if (!$('panel').hidden) panel();
}

let panelKey = '';
function panel() {
  const s = game.state, c = s.city[game.bank], key = JSON.stringify([s.goals, s.projects, game.bank, s.city.map((q) => q.name), Object.values(S.PROJECTS).map((p) => c.money >= p.cost), c.money >= 100, c.money >= 500]);
  if (key === panelKey) return; panelKey = key;
  const focus = document.activeElement?.dataset?.project;
  $('goals').replaceChildren(...S.GOALS.map((g, i) => { const li = el('li', g.text, i < s.goals ? 'done' : i === s.goals ? 'now' : ''); if (i < s.goals) li.append(' (gehaald)'); return li; }));
  $('projects').replaceChildren(...Object.entries(S.PROJECTS).map(([k, p]) => {
    const li = el('li'), mine = s.projects[k][game.bank], theirs = s.projects[k][1 - game.bank]; li.append(el('b', p.name), el('p', S.built(s, k) ? `Klaar. ${p.text}.` : `${p.text}. ${theirs ? 'De helft van de overkant staat er al.' : 'De overkant heeft nog niet betaald.'}`));
    if (!mine) { const b = el('button', `Betaal jouw helft: ${euro(p.cost)}`); b.type = 'button'; b.dataset.project = k; b.setAttribute('aria-disabled', c.money < p.cost); b.addEventListener('click', () => act({ do: 'fund', project: k })); li.append(b); } else if (!theirs) li.append(el('p', 'Jouw helft staat er.'));
    return li;
  }));
  document.querySelectorAll('[data-gift]').forEach((b) => b.setAttribute('aria-disabled', c.money < +b.dataset.gift));
  if (focus) (document.querySelector(`[data-project="${focus}"]`) || $('panelClose')).focus();
}
function showPanel(on) { $('panel').hidden = !on; $('together').setAttribute('aria-expanded', on); if (on) { panelKey = ''; panel(); $('panelClose').focus(); } else $('together').focus(); }
$('together').addEventListener('click', () => showPanel($('panel').hidden)); $('panelClose').addEventListener('click', () => showPanel(false));
$('panel').addEventListener('keydown', (e) => { if (e.key === 'Escape') showPanel(false); });
document.querySelectorAll('[data-gift]').forEach((b) => b.addEventListener('click', () => act({ do: 'gift', amount: +b.dataset.gift })));
$('pause').addEventListener('click', () => act({ do: 'pause', on: !game.state.paused }));
$('switch').addEventListener('click', () => { game.bank = 1 - game.bank; goHome(); refresh(); tell(`Je bouwt nu aan ${game.state.city[game.bank].name}.`); });
const camera = { in: () => scene?.zoom(.8), out: () => scene?.zoom(1.25), left: () => scene?.turn(-Math.PI / 8), right: () => scene?.turn(Math.PI / 8) };
document.querySelectorAll('[data-cam]').forEach((b) => b.addEventListener('click', () => camera[b.dataset.cam]()));

// ---- Pointing at the map ----------------------------------------------------------------------------
function describe(i) {
  const s = game.state, x = i % W, z = (i / W) | 0, t = s.type[i];
  if (s.ground[i] !== 1) return s.ground[i] === 2 ? 'Een sloot.' : 'De rivier.';
  if (t === S.HOUSE || t === S.WORK) { const l = s.level[i], o = S.obstacle(s, x, z); return `${S.NAME[t]}, ${l ? 'grootte ' + l + ' van 3' : 'in aanbouw'}${l ? `, ${t === S.HOUSE ? S.PEOPLE[l] + ' inwoners' : S.JOBS[l] + ' banen'}` : ''}. ${o || 'Groeit'}.`; }
  if (s.wet[i]) return `${S.NAME[t]}, onder water.`;
  const b = bankOf(x, z); return t === S.FIELD ? `Akker: ${S.FOOD_YIELD[b]} eten.` : t === S.TURBINE ? `Windmolen: ${S.POWER_YIELD[b]} stroom.` : S.NAME[t] + '.';
}
function use(tiles) {
  if (!game || !tiles.length) return;
  if (tool.id === 'look') return tell(describe(tiles[0]), 7);
  if (tool.id === 'point') return act({ do: 'point', tile: tiles[0] });
  act({ do: 'build', type: tool.type, tiles: tiles.slice(0, 64) });
}
function preview(tiles) {
  if (tool.type === undefined) return;
  let left = game.state.city[game.bank].money, cost = 0; const why = [];
  const okay = tiles.map((i) => { const r = S.canBuild(game.state, game.bank, i % W, (i / W) | 0, tool.type), price = S.COST[tool.type] || 0; if (r.ok && price <= left) { left -= price; cost += price; return true; } why.push(r.text || 'Daar heb je nog niet genoeg geld voor'); return false; });
  scene.drawPlan(tiles, okay); return { cost, why };
}
const stage = $('stage'), fingers = new Map(); let gesture = null;
const between = () => { const [a, b] = [...fingers.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y), a: Math.atan2(b.y - a.y, b.x - a.x) }; };
function drag(fromX, fromY, toX, toY) { const a = scene.ground3(fromX, fromY), b = scene.ground3(toX, toY); if (a && b) { const g = scene.goal, k = Math.min(1, 6 / Math.max(.01, Math.hypot(a.x - b.x, a.z - b.z))); scene.look(g.x + (a.x - b.x) * k, g.z + (a.z - b.z) * k); if (!calm) { scene.view.x = g.x; scene.view.z = g.z; } } }
stage.addEventListener('contextmenu', (e) => e.preventDefault());
stage.addEventListener('pointerdown', (e) => {
  if (!game || !scene) return; stage.setPointerCapture(e.pointerId); fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (fingers.size === 2) { scene.drawPlan([], []); gesture = { kind: 'pinch', ...between() }; return; }
  if (fingers.size > 2) return;
  const tile = scene.tile(e.clientX, e.clientY);
  gesture = e.button === 2 || e.button === 1 ? { kind: 'turn' } : { kind: 'tap', x: e.clientX, y: e.clientY, tile, path: tile === null ? [] : [tile] };
  if (gesture.kind === 'tap' && tool.drag && tile !== null) { gesture.kind = 'paint'; preview(gesture.path); }
});
stage.addEventListener('pointermove', (e) => {
  if (!game || !scene) return; const f = fingers.get(e.pointerId);
  if (!f) { const t = scene.tile(e.clientX, e.clientY); if (tool.type !== undefined && t !== null) preview([t]); else scene.drawPlan([], []); return; }
  const fx = f.x, fy = f.y; f.x = e.clientX; f.y = e.clientY; if (!gesture) return;
  if (gesture.kind === 'pinch' && fingers.size === 2) { const b = between(); scene.zoom(gesture.d / Math.max(20, b.d)); let da = b.a - gesture.a; da = Math.atan2(Math.sin(da), Math.cos(da)); scene.turn(da); drag(gesture.x, gesture.y, b.x, b.y); Object.assign(gesture, b); }
  else if (gesture.kind === 'turn') scene.turn(-(e.clientX - fx) * .006, (e.clientY - fy) * .005);
  else if (gesture.kind === 'tap' && Math.hypot(e.clientX - gesture.x, e.clientY - gesture.y) > 8) gesture.kind = 'pan';
  else if (gesture.kind === 'paint') {
    const t = scene.tile(e.clientX, e.clientY), path = gesture.path; if (t === null) return;
    let last = path[path.length - 1], x = last % W, z = (last / W) | 0; const tx = t % W, tz = (t / W) | 0;
    while ((x !== tx || z !== tz) && path.length < 64) { if (Math.abs(tx - x) >= Math.abs(tz - z)) x += Math.sign(tx - x); else z += Math.sign(tz - z); const i = idx(x, z), back = path.indexOf(i); if (back >= 0) path.length = back + 1; else path.push(i); }
    const r = preview(path); if (r) tell(r.cost ? `${path.length} vakjes, samen ${euro(r.cost)}.` : r.why[0], 2);
  }
  if (gesture.kind === 'pan') drag(fx, fy, e.clientX, e.clientY);
});
function lift(e) {
  if (!fingers.delete(e.pointerId) || !gesture) return;
  if (e.type === 'pointerup' && (gesture.kind === 'tap' || gesture.kind === 'paint') && gesture.path.length) { use(gesture.path); if (e.pointerType !== 'mouse') scene.drawPlan([], []); }
  gesture = null; if (e.type !== 'pointerup') scene.drawPlan([], []);
}
stage.addEventListener('pointerup', lift); stage.addEventListener('pointercancel', lift); stage.addEventListener('pointerleave', () => { if (!fingers.size) scene?.drawPlan([], []); });
stage.addEventListener('wheel', (e) => { e.preventDefault(); scene?.zoom(Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * .004)); }, { passive: false });
stage.addEventListener('keydown', (e) => {
  if (!game || !scene || e.ctrlKey || e.metaKey || e.altKey) return; const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (step) {
    e.preventDefault(); if (cursor === null) cursor = idx(BRIDGE_X + 1, game.bank === NORTH ? riverTop(BRIDGE_X) - 3 : riverTop(BRIDGE_X) + 6);
    else { const turns = ((Math.round(scene.goal.yaw / (Math.PI / 2)) % 4) + 4) % 4; let [a, b] = step; for (let i = 0; i < turns; i++) [a, b] = [b, -a]; const x = (cursor % W) + a, z = ((cursor / W) | 0) + b; if (inside(x, z)) cursor = idx(x, z); }
    scene.mark(scene.cursor, cursor); const x = cursor % W, z = (cursor / W) | 0; if (Math.hypot(x - scene.goal.x, z - scene.goal.z) > scene.goal.dist * .25) scene.look(x, z);
    const r = preview([cursor]); tell(`Kolom ${x + 1}, rij ${z + 1}. ${describe(cursor)}${r?.why.length ? ' ' + r.why[0] + '.' : ''}`, 6);
  } else if ((e.key === 'Enter' || e.key === ' ') && cursor !== null) { e.preventDefault(); use([cursor]); }
  else if (e.key === '+' || e.key === '=') camera.in(); else if (e.key === '-') camera.out(); else if (e.key === 'q') camera.left(); else if (e.key === 'e') camera.right();
});
stage.addEventListener('blur', () => { scene?.mark(scene.cursor, null); });

// ---- Connecting -------------------------------------------------------------------------------------
const base = location.origin + location.pathname;
function setLink(text) { linkText = text; if (game) setText($('linkState'), text); }
async function share(url, title, state) {
  if (navigator.share) { try { await navigator.share({ title, url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  await copy(url, state);
}
async function copy(url, state) { try { await navigator.clipboard.writeText(url); setText(state, 'Gekopieerd. Plak de link in een bericht.'); } catch { setText(state, 'Kopiëren lukt niet. Selecteer deze link zelf: ' + url); } }

async function invite() {
  link?.close(); store.drop('answer'); inviteUrl = ''; $('answerInput').value = '';
  for (const b of ['shareInvite', 'copyInvite']) $(b).setAttribute('aria-disabled', 'true');
  setText($('inviteState'), 'De link wordt gemaakt…'); if (!$('invite').open) $('invite').showModal();
  const mine = link = new Link({
    onOpen: () => { if (mine !== link) return; setLink('verbonden'); mine.send({ t: 'hello', v: S.VERSION, bank: 1 - game.bank }); broadcast(); if ($('invite').open) $('invite').close(); tone(SOUND.goal); tell('Jullie zijn verbonden. Veel plezier samen!', 6); },
    onMessage: (m) => { if (mine !== link || game?.mode !== 'host') return; if (m.t === 'do') { const guest = 1 - game.bank, r = S.command(game.state, guest, m.c); mine.send({ t: 'done', ok: r.ok, text: r.text, build: m.c?.do === 'build', gone: m.c?.type === S.EMPTY }); if (r.ok) changed(); } },
    onLost: () => { if (mine === link) { setLink('verbinding weg'); tell('De verbinding is weg. Kies in het menu Medespeler uitnodigen.', 10); } },
    onBack: () => { if (mine === link) setLink('verbonden'); },
  });
  try { inviteUrl = `${base}#i=${await mine.invite()}`; if (mine !== link) return; setText($('inviteState'), 'De link is klaar. Wacht op het antwoord.'); for (const b of ['shareInvite', 'copyInvite']) $(b).removeAttribute('aria-disabled'); }
  catch { setText($('inviteState'), 'Het lukt niet om een link te maken. Laat je browser verbindingen met andere apparaten toe?'); }
}
async function accept(text) {
  if (!link || link.accepted) return; try { setText($('inviteState'), 'Verbinden…'); await link.accept(text); link.accepted = true; const mine = link; setTimeout(() => { if (mine === link && !mine.open) setText($('inviteState'), 'Verbinden lukt niet. Zet beide apparaten op dezelfde wifi en maak een nieuwe uitnodiging via het menu.'); }, 20000); }
  catch (e) { setText($('inviteState'), (/code|uitnodiging/.test(e.message) ? e.message : 'Dit antwoord hoort niet bij deze uitnodiging') + '.'); }
}
$('shareInvite').addEventListener('click', () => inviteUrl && share(inviteUrl, 'Speel mee met Twee Oevers', $('inviteState'))); $('copyInvite').addEventListener('click', () => inviteUrl && copy(inviteUrl, $('inviteState')));
$('acceptAnswer').addEventListener('click', () => accept($('answerInput').value)); $('inviteClose').addEventListener('click', () => $('invite').close());
// When the answer link is opened on this device it lands in another tab, which leaves it here.
setInterval(() => { if (game?.mode !== 'host' || !link || link.open || link.accepted) return; const a = store.get('answer'); if (typeof a === 'string') { store.drop('answer'); accept(a); } }, 1000);

function joinWith(code) {
  $('join').showModal();
  $('joinGo').addEventListener('click', async () => {
    const name = S.cleanName($('joinName').value); $('joinStart').hidden = true; setText($('joinState'), 'Het antwoord wordt gemaakt…'); let bank = null;
    link = new Link({
      onOpen: () => { setLink('verbonden'); if (name) link.send({ t: 'do', c: { do: 'rename', name } }); },
      onMessage: (m) => {
        if (m.t === 'hello') { if (m.v !== S.VERSION) { setText($('joinState'), 'Jullie hebben niet dezelfde versie van het spel. Ververs op allebei de apparaten de pagina.'); link.close(); return; } if (m.bank === 0 || m.bank === 1) bank = m.bank; }
        else if (m.t === 'state' && bank !== null) { const s = S.unpack(m.s); if (!s) return; if (game?.mode !== 'guest') { begin(s, bank, 'guest'); setLink('verbonden'); tone(SOUND.goal); tell(`Jij bouwt op de ${bank === NORTH ? 'noordoever' : 'zuidoever'}. Veel plezier samen!`, 7); } else { game.state = s; refresh(); } }
        else if (m.t === 'done') result({ ok: m.ok === true, text: String(m.text || '').slice(0, 120) }, { do: m.build === true ? 'build' : '', type: m.gone === true ? S.EMPTY : S.ROAD });
      },
      onLost: () => { setLink('verbinding weg'); tell('De verbinding is weg. Vraag je medespeler om een nieuwe uitnodiging. Het spel is daar bewaard.', 30); },
      onBack: () => setLink('verbonden'),
    });
    try { answerUrl = `${base}#a=${await link.answer(code)}`; $('joinAnswer').hidden = false; setText($('joinState'), 'Het antwoord is klaar.'); $('shareAnswer').focus(); }
    catch (e) { $('joinStart').hidden = false; setText($('joinState'), (/code|uitnodiging/.test(e.message) ? e.message : 'Deze uitnodiging werkt niet meer. Vraag een nieuwe') + '.'); }
  });
  $('shareAnswer').addEventListener('click', () => share(answerUrl, 'Antwoord voor Twee Oevers', $('joinState'))); $('copyAnswer').addEventListener('click', () => copy(answerUrl, $('joinState')));
}

// ---- Menu -------------------------------------------------------------------------------------------
const saved = (k) => { const o = store.get(k), s = S.unpack(o?.s); return s && { s, bank: o.bank === 1 ? 1 : 0 }; };
function openMenu() {
  save(); $('resume').hidden = !game; $('startTogether').classList.toggle('main', !game);
  for (const [id, k, label] of [['loadTogether', 'together', 'Verder met zijn tweeën'], ['loadSolo', 'solo', 'Verder alleen']]) { const g = saved(k), here = game && game.mode === (k === 'solo' ? 'solo' : 'host'); $(id).hidden = !g || !!here; if (g) setText($(id), `${label}: ${g.s.city[0].name} en ${g.s.city[1].name}, dag ${g.s.tick}`); }
  $('inviteAgain').hidden = game?.mode !== 'host' || (link?.open && !link.lost); soundLabel(); $('menu').showModal();
}
let wanted = 'host';
function openCreate(mode) {
  wanted = mode; $('menu').close(); const old = saved(mode === 'solo' ? 'solo' : 'together'); setText($('createTitle'), mode === 'solo' ? 'Nieuw spel voor één speler' : 'Nieuw spel met zijn tweeën');
  $('createWarning').hidden = !old; if (old) setText($('createWarning'), `Let op: je bewaarde spel van dag ${old.s.tick} verdwijnt als je begint.`);
  $('nameInput').value = ''; $('create').returnValue = ''; $('create').showModal(); $('nameInput').focus();
}
$('create').addEventListener('close', () => {
  if ($('create').returnValue !== 'ok') { if (!game) openMenu(); return; }
  const bank = +new FormData($('createForm')).get('bank') === 1 ? 1 : 0, s = S.create(crypto.getRandomValues(new Uint32Array(1))[0] % 100000), name = S.cleanName($('nameInput').value); if (name) s.city[bank].name = name;
  begin(s, bank, wanted); if (wanted === 'host') invite();
});
$('menuButton').addEventListener('click', openMenu); $('resume').addEventListener('click', () => $('menu').close());
$('startTogether').addEventListener('click', () => openCreate('host')); $('startSolo').addEventListener('click', () => openCreate('solo'));
$('loadTogether').addEventListener('click', () => { const g = saved('together'); if (g) { begin(g.s, g.bank, 'host'); invite(); } }); $('loadSolo').addEventListener('click', () => { const g = saved('solo'); if (g) begin(g.s, g.bank, 'solo'); });
$('inviteAgain').addEventListener('click', () => { $('menu').close(); invite(); });
$('sound').addEventListener('click', () => { soundOn = !soundOn; store.set('sound', soundOn); soundLabel(); tone(SOUND.good); });
function soundLabel() { setText($('sound'), soundOn ? 'Geluid uitzetten' : 'Geluid aanzetten'); }
$('menu').addEventListener('cancel', (e) => { if (!game) e.preventDefault(); }); $('join').addEventListener('cancel', (e) => e.preventDefault());

let last = performance.now();
function loop(now) { const dt = Math.min(.1, (now - last) / 1000); last = now; if (!document.hidden) { scene.frame(dt); if (said && now > saidUntil) { said = ''; status(); } } requestAnimationFrame(loop); }
if (scene) {
  const demo = S.create(4); scene.show(demo, 0, true); scene.look(BRIDGE_X, 15, 34); requestAnimationFrame(loop);
  const hash = location.hash; if (hash) history.replaceState(null, '', base);
  if (hash.startsWith('#a=')) { store.set('answer', hash.slice(3)); $('joinStart').hidden = true; setText($('joinTitle'), 'Antwoord ontvangen'); setText($('joinState'), 'Ga terug naar het tabblad waar je spel openstaat. Dit tabblad mag dicht.'); $('join').showModal(); }
  else if (hash.startsWith('#i=')) joinWith(hash.slice(3)); else openMenu();
  addEventListener('hashchange', () => { if (/^#[ai]=/.test(location.hash)) location.reload(); });
} else $('menu').showModal();
export { scene, S };
export const debug = { get game() { return game; }, get link() { return link; }, begin, refresh, act };
