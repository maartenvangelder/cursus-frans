/* Game loop, input, HUD and dialogs. */
(function (root) {
  const LS = root.LS, { LEVELS, Sim, audio } = LS, $ = (id) => document.getElementById(id);
  const INFO = {
    climber: ['Klimmer', 'Klimt voortaan tegen wanden op', '<path d="M18 3v18M6 21c0-6 9-4 9-10M6 21l-2-3M15 11l-4-3m4 3 0-6"/>'],
    floater: ['Parasol', 'Daalt voortaan zacht neer', '<path d="M3 12a9 9 0 0 1 18 0c-2-2-4-2-6 0-2-2-4-2-6 0-2-2-4-2-6 0ZM12 12v7a2 2 0 0 0 4 0"/>'],
    blocker: ['Wachter', 'Houdt de stoet tegen; nog eens klikken laat los', '<path d="M12 9v12M4 10l8-1 8 1M12 3a3 3 0 1 1 0 6 3 3 0 0 1 0-6M3 6v8M21 6v8"/>'],
    builder: ['Bouwer', 'Bouwt een schuine brug van zestien planken', '<path d="M3 20h5v-4h5v-4h5V8h3"/><path d="M4 11l7-7M8 4h3v3"/>'],
    tunneler: ['Tunnelaar', 'Boort recht vooruit door de eerste wand', '<path d="M2 8h9M2 17h9M11 5l10 7.5L11 20ZM14 8v9"/>'],
    digger: ['Graver', 'Graaft recht naar beneden', '<path d="M12 2v10M9 2h6M7 12h10v3c0 3-3 5-5 7-2-2-5-4-5-7Z"/>'],
    planter: ['Zwam', 'Plant een springzwam die iedereen omhoog veert', '<path d="M3 13C3 3 21 3 21 13c-5 2-13 2-18 0ZM10 14l-1 7h6l-1-7"/>'],
  };
  const canvas = $('stage'), view = new LS.Renderer(canvas);
  let sim, index = 0, skill = null, paused = true, fast = false, ended = false, pointer = null, target = null, picked = -1, acc = 0, last = 0, warned = false;
  const keys = new Set();

  let saved = {};
  try { saved = JSON.parse(localStorage.getItem('lichtstoet') || '{}') || {}; } catch { saved = {}; }
  const store = () => { try { localStorage.setItem('lichtstoet', JSON.stringify(saved)); } catch { /* private mode: progress is simply not kept */ } };
  const say = (text) => { $('status').textContent = text; };

  function load(i) {
    index = i;
    const level = LEVELS[i];
    sim = new Sim(level);
    view.load(level);
    skill = LS.SKILLS.find((s) => level.skills[s]);
    ended = false; warned = false; picked = -1; target = null; fast = false;
    buildSkills(); setPaused(false); hud(true);
    $('levelName').textContent = `${i + 1}. ${level.name}`;
    say(level.hint);
  }
  function restart() { sim = new Sim(sim.level); view.terrain.reset(); view.parts = []; ended = false; warned = false; picked = -1; setPaused(false); hud(true); say(sim.level.hint); }
  function rewind() {
    sim = Sim.rewind(sim, Math.max(0, sim.tick - 480));
    view.terrain.reset(); view.parts = []; ended = false; warned = false;
    setPaused(true); hud(true);
    say('Acht seconden terug. Het spel staat op pauze, zodat je rustig kunt kiezen.');
  }
  function setPaused(p) {
    paused = p;
    $('pause').setAttribute('aria-pressed', p); $('pauseLabel').textContent = p ? 'Verder' : 'Pauze';
    $('pauseIcon').innerHTML = p ? '<path d="M7 4l13 8-13 8Z"/>' : '<path d="M8 4v16M16 4v16"/>';
  }

  function buildSkills() {
    $('skills').replaceChildren(...LS.SKILLS.filter((s) => sim.level.skills[s]).map((s, i) => {
      const b = document.createElement('button'), [name, text, icon] = INFO[s];
      b.type = 'button'; b.className = 'skill'; b.dataset.skill = s; b.title = `${text} (toets ${i + 1})`;
      b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${icon}</svg><span class="name">${name}</span><span class="count"></span>`;
      b.addEventListener('click', (e) => { choose(s); backToStage(e); });
      return b;
    }));
  }
  function choose(s) { skill = s; hud(true); say(`${INFO[s][0]}: ${INFO[s][1].toLowerCase()}.`); }
  const backToStage = (e) => { if (e.detail > 0) canvas.focus({ preventScroll: true }); };

  let shown = '';
  function hud(force) {
    const state = [sim.home, sim.lost, sim.active, sim.spawned, skill, fast, ...Object.values(sim.stock)].join();
    if (!force && state === shown) return;
    shown = state;
    $('home').textContent = sim.home; $('need').textContent = sim.level.need;
    $('out').textContent = sim.active + sim.level.count - sim.spawned; $('lost').textContent = sim.lost;
    $('meter').style.width = `${Math.min(100, (sim.home / sim.level.need) * 100)}%`;
    $('fast').setAttribute('aria-pressed', fast);
    $('finish').hidden = !sim.won || ended;
    for (const b of $('skills').children) {
      const n = sim.stock[b.dataset.skill];
      b.setAttribute('aria-pressed', b.dataset.skill === skill);
      b.classList.toggle('empty', !n);
      b.querySelector('.count').textContent = n;
      b.setAttribute('aria-label', `${INFO[b.dataset.skill][0]}, nog ${n}. ${INFO[b.dataset.skill][1]}`);
    }
    if (!warned && !sim.won && sim.level.count - sim.lost < sim.level.need) {
      warned = true;
      say('Er zijn te weinig lampionnen over om het doel te halen. Spoel terug of begin opnieuw.');
    }
  }

  function findTarget() {
    if (pointer) {
      const p = view.toWorld(pointer.x, pointer.y), reach = Math.max(24, (pointer.touch ? 34 : 22) / view.cam.scale);
      let best = null, score = Infinity;
      for (const w of sim.walkers) {
        if (w.gone || w.state === 'home') continue;
        const d = Math.hypot(w.x - p.x, w.y - 11 - p.y);
        if (d > reach) continue;
        const s = d + (sim.canAssign(w, skill) ? 0 : 100);
        if (s < score) { score = s; best = w; }
      }
      return best;
    }
    const w = sim.walkers[picked];
    return w && !w.gone ? w : null;
  }
  function useSkill(w) {
    if (!w || ended) return;
    if (sim.assign(w.id, skill)) { hud(true); return; }
    audio.play('denied');
    say(sim.stock[skill] ? `${INFO[skill][0]} kan nu niet bij deze lampion.` : `Je hebt geen ${INFO[skill][0].toLowerCase()} meer over.`);
  }
  function cycle(step) {
    const list = sim.walkers.filter((w) => !w.gone && w.state !== 'home');
    if (!list.length) return;
    pointer = null;
    let i = list.findIndex((w) => w.id === picked);
    i = i < 0 ? 0 : (i + step + list.length) % list.length;
    picked = list[i].id;
    view.centre(list[i].x, list[i].y);
    say(`Lampion ${picked + 1} gekozen. Druk op Enter voor ${INFO[skill][0].toLowerCase()}.`);
  }

  function finish() {
    if (ended) return;
    ended = true;
    const won = sim.won, level = sim.level;
    if (won) { saved[index] = Math.max(saved[index] || 0, sim.home); store(); }
    audio.play(won ? 'win' : 'lose');
    $('resultTitle').textContent = won ? (sim.home === level.count ? 'Iedereen is thuis' : 'De stoet is thuis') : 'Het bleef te donker';
    $('resultText').textContent = won
      ? `${sim.home} van de ${level.count} lampionnen haalden de voordeur. Je had er ${level.need} nodig.`
      : `${sim.home} van de ${level.count} kwamen thuis en je had er ${level.need} nodig. Terugspoelen kan nog.`;
    $('next').hidden = !won || index === LEVELS.length - 1;
    $('undo').hidden = won;
    $('result').showModal();
  }

  function menu() {
    setPaused(true);
    const blocks = [];
    let list = null;
    const upNext = LEVELS.findIndex((_, i) => !saved[i]);
    LEVELS.forEach((l, i) => {
      if (l.chapter) {
        const section = document.createElement('section'), title = document.createElement('h3');
        list = document.createElement('ol'); list.className = 'levels'; list.start = i + 1;
        title.id = `chapter${i}`; title.textContent = l.chapter;
        section.setAttribute('aria-labelledby', title.id);
        section.append(title, list); blocks.push(section);
      }
      const li = document.createElement('li'), b = document.createElement('button'), best = saved[i];
      b.type = 'button'; b.className = `level ${l.theme}`;
      b.innerHTML = '<span class="num"></span><span class="lname"></span><span class="best"></span>';
      b.children[0].textContent = i + 1; b.children[1].textContent = l.name;
      b.children[2].textContent = best ? `${best} van ${l.count} thuis` : `${l.count} lampionnen`;
      b.classList.toggle('done', !!best);
      b.autofocus = i === Math.max(0, upNext);
      b.addEventListener('click', () => { audio.start(); $('menu').close(); load(i); canvas.focus({ preventScroll: true }); });
      li.append(b); list.append(li);
    });
    $('levels').replaceChildren(...blocks);
    const done = LEVELS.filter((_, i) => saved[i]).length;
    $('progress').textContent = done ? `${done} van de ${LEVELS.length} levels gehaald` : `${LEVELS.length} levels in ${blocks.length} hoofdstukken`;
    $('close').hidden = !started;
    if (!$('menu').open) $('menu').showModal();
    $('levels').querySelector('[autofocus]').scrollIntoView({ block: 'center' });
  }
  let started = false;
  $('menu').addEventListener('close', () => { started = true; });
  $('menu').addEventListener('cancel', (e) => { if (!started) e.preventDefault(); });
  $('result').addEventListener('cancel', (e) => e.preventDefault());

  /* ---------- controls ---------- */
  const on = (id, fn) => $(id).addEventListener('click', (e) => { audio.start(); fn(); backToStage(e); });
  const toggleFast = () => { fast = !fast; hud(true); };
  on('pause', () => setPaused(!paused)); on('fast', toggleFast); on('rewind', rewind); on('restart', restart);
  on('finish', finish); on('open', menu); on('close', () => { $('menu').close(); setPaused(false); });
  on('next', () => { $('result').close(); load(index + 1); }); on('again', () => { $('result').close(); restart(); });
  on('undo', () => { $('result').close(); rewind(); }); on('choose', () => { $('result').close(); menu(); });
  function mute(m) { audio.muted = m; saved.muted = m; store(); $('sound').setAttribute('aria-pressed', !m); }
  on('sound', () => mute(!audio.muted)); mute(!!saved.muted);

  let drag = null;
  const place = (e) => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, touch: e.pointerType === 'touch' }; };
  canvas.addEventListener('pointerdown', (e) => { audio.start(); pointer = place(e); drag = { ...pointer, cam: { ...view.cam }, moved: false }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => {
    pointer = place(e);
    if (!drag) return;
    const dx = pointer.x - drag.x, dy = pointer.y - drag.y;
    if (Math.hypot(dx, dy) > 9) drag.moved = true;
    if (drag.moved) { view.cam.x = drag.cam.x - dx / view.cam.scale; view.cam.y = drag.cam.y - dy / view.cam.scale; view.clampCamera(); }
  });
  canvas.addEventListener('pointerup', (e) => { pointer = place(e); if (drag && !drag.moved) useSkill(findTarget()); drag = null; if (e.pointerType === 'touch') pointer = null; });
  canvas.addEventListener('pointercancel', () => { drag = null; pointer = null; });
  canvas.addEventListener('pointerleave', () => { if (!drag) pointer = null; });
  canvas.addEventListener('wheel', (e) => { 
    e.preventDefault();
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) { view.cam.x += e.deltaX / view.cam.scale; view.clampCamera(); return; }
    const p = place(e);
    view.zoomBy(Math.exp(-e.deltaY * 0.002), p.x, p.y);
  }, { passive: false });

  addEventListener('keydown', (e) => {
    if ($('menu').open || $('result').open || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target.closest('button') && (e.key === ' ' || e.key === 'Enter')) return;
    const list = LS.SKILLS.filter((s) => sim.level.skills[s]), k = e.key.toLowerCase();
    if (list[+k - 1]) choose(list[+k - 1]);
    else if (k === ' ') setPaused(!paused);
    else if (k === 'f') toggleFast();
    else if (k === 'z') rewind();
    else if (k === 'n') cycle(1);
    else if (k === 'b') cycle(-1);
    else if (k === 'enter') useSkill(target);
    else if (k === '+' || k === '=') view.zoomBy(1.25);
    else if (k === '-') view.zoomBy(0.8);
    else if (k.startsWith('arrow')) keys.add(k);
    else return;
    e.preventDefault();
  });
  addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  addEventListener('blur', () => keys.clear());
  document.addEventListener('visibilitychange', () => { if (document.hidden && sim && !ended) setPaused(true); });
  new ResizeObserver(() => view.resize()).observe(canvas);

  /* ---------- loop: fixed 60 steps per second, independent of screen refresh ---------- */
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(100, now - last); last = now;
    if (!paused && !ended) {
      acc += dt * (fast ? 3 : 1);
      while (acc >= 1000 / 60) { acc -= 1000 / 60; sim.step(); }
    }
    for (const ev of sim.events) { view.react(ev); audio.play(ev.type, ev); }
    sim.events.length = 0;
    const pan = dt * 0.7;
    if (keys.size) {
      view.cam.x += (keys.has('arrowright') - keys.has('arrowleft')) * pan;
      view.cam.y += (keys.has('arrowdown') - keys.has('arrowup')) * pan;
      view.clampCamera();
    }
    target = findTarget();
    canvas.style.cursor = drag?.moved ? 'grabbing' : target ? 'pointer' : 'grab';
    view.draw(sim, { target, allowed: target && sim.canAssign(target, skill) });
    hud();
    if (sim.finished && !ended) finish();
  }
  load(Math.max(0, LEVELS.findIndex((_, i) => !saved[i]))); menu();
  requestAnimationFrame((t) => { last = t; frame(t); });
  root.LS.debug = { get sim() { return sim; }, load, view, setPaused };
})(globalThis);
