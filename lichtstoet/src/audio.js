/* All sound is synthesised here: short effects plus a slow, generated music-box tune. */
(function (root) {
  const LS = root.LS;
  let ac = null, master, echo, muted = false, timer = null, step = 0, motif = [];
  const SCALE = [0, 2, 3, 7, 9], ROOTS = [0, -4, 3, -2];
  const hz = (n) => 220 * Math.pow(2, n / 12);
  function start() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    master = ac.createGain(); master.gain.value = muted ? 0 : 0.5; master.connect(ac.destination);
    echo = ac.createDelay(1); echo.delayTime.value = 0.42;
    const fb = ac.createGain(); fb.gain.value = 0.36; echo.connect(fb); fb.connect(echo); echo.connect(master);
    timer = setInterval(music, 420);
  }
  function tone(f, { type = 'sine', len = 0.2, vol = 0.2, to, wet, attack = 0.005, delay = 0 } = {}) {
    if (!ac || muted) return;
    const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g); g.connect(master); if (wet) g.connect(echo);
    o.start(t); o.stop(t + len + 0.05);
  }
  function noise(len, vol, freq) {
    if (!ac || muted) return;
    const n = Math.floor(ac.sampleRate * len), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = b; f.type = 'lowpass'; f.frequency.value = freq; g.gain.value = vol;
    s.connect(f); f.connect(g); g.connect(master); s.start();
  }
  function music() {
    if (muted || document.hidden) return;
    const bar = Math.floor(step / 8), beat = step % 8, base = ROOTS[bar % 4];
    if (bar % 8 === 0 && beat === 0) motif = Array.from({ length: 8 }, () => (Math.random() < 0.55 ? Math.floor(Math.random() * 8) : -1));
    if (beat === 0) for (const n of [-24, -12, -5]) tone(hz(base + n), { type: 'triangle', len: 3.6, vol: 0.05, attack: 0.9 });
    const m = motif[beat];
    if (m >= 0) tone(hz(base + 12 + SCALE[m % 5] + (m > 4 ? 12 : 0)), { len: 1.1, vol: 0.055, wet: true });
    step++;
  }
  const FX = {
    assign: () => tone(740, { len: 0.12, vol: 0.12, to: 990 }),
    release: () => tone(620, { len: 0.12, vol: 0.12, to: 880 }),
    denied: () => tone(180, { type: 'triangle', len: 0.16, vol: 0.16, to: 130 }),
    dig: () => noise(0.08, 0.16, 700),
    clang: () => { tone(1480, { type: 'triangle', len: 0.3, vol: 0.12 }); tone(2210, { len: 0.2, vol: 0.06 }); },
    plank: (e) => tone(e.left <= 3 ? 900 : 420, { type: 'triangle', len: 0.07, vol: 0.14 }),
    bounce: () => tone(240, { len: 0.28, vol: 0.18, to: 720 }),
    splash: () => noise(0.45, 0.32, 1100),
    crash: () => { noise(0.16, 0.25, 500); tone(300, { len: 0.4, vol: 0.1, to: 90 }); },
    snuffed: () => noise(0.6, 0.2, 2400),
    home: () => [0, 4, 7].forEach((n, i) => tone(hz(24 + n), { len: 0.4, vol: 0.09, delay: i * 0.07, wet: true })),
    win: () => [0, 4, 7, 12, 16].forEach((n, i) => tone(hz(12 + n), { len: 0.9, vol: 0.13, delay: i * 0.13, wet: true })),
    lose: () => [7, 3, 0].forEach((n, i) => tone(hz(n), { type: 'triangle', len: 0.7, vol: 0.13, delay: i * 0.22 })),
  };
  LS.audio = {
    start,
    play: (name, e) => FX[name] && FX[name](e || {}),
    get muted() { return muted; },
    set muted(v) { muted = v; if (master) master.gain.setTargetAtTime(v ? 0 : 0.5, ac.currentTime, 0.05); },
  };
})(globalThis);
