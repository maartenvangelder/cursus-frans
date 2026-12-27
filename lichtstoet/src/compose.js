/* Turns a short route description into a full level: landscape, stock and a scripted test solution.
   A route is a list of obstacles, read in walking direction:
     flat:N rise:H fall:H down:H        scenery without a task (down = cliff that is safe to fall from)
     bridge:W   water, needs a builder per 108 units       jump:W    water, one mushroom
     up:H       ledge, one mushroom                        stair:H   ledge, a builder per 44 units
     wall:WxH   soil, one tunneler                         dike:WxH  soil on basalt: builder, then tunneler
     windb:W    cold draught, one builder                  windj:W   cold draught, one mushroom
     drop:H     deadly fall: parasol first, mushroom below climb:WxH basalt wall, everybody climbs
     dig:H      closed room, one digger                    turn      down to the next storey, walking back
   Add "r" for a basalt face, so tunnelling is no way out (up:80r). */
(function (root) {
  const BOTTOM = 760, CORNER = 11, STOREY = 280, SLAB = 50;
  const PLANK_RUN = 128, PLANK_RISE = 48;

  /* Rounds the sharp corners of a closed outline. */
  function round(points) {
    const out = [], n = points.length;
    points.forEach((p, i) => {
      const a = points[(i + n - 1) % n], b = points[(i + 1) % n];
      const la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]);
      const r = Math.min(CORNER, la / 2, lb / 2);
      if (r < 1) { out.push(p); return; }
      const s = [p[0] + ((a[0] - p[0]) * r) / la, p[1] + ((a[1] - p[1]) * r) / la];
      const e = [p[0] + ((b[0] - p[0]) * r) / lb, p[1] + ((b[1] - p[1]) * r) / lb];
      for (const t of [0, 0.33, 0.67, 1]) {
        const u = 1 - t;
        out.push([0, 1].map((k) => Math.round((u * u * s[k] + 2 * u * t * p[k] + t * t * e[k]) * 10) / 10));
      }
    });
    return out;
  }

  function compose(recipe, pad = 0) {
    const { start = 'blocker', ground = 480, count = 12 } = recipe;
    const steps = recipe.route.trim().split(/\s+/).map((t) => {
      const [name, arg = ''] = t.split(':'), [a, b] = arg.replace('r', '').split('x').map(Number);
      return { name, a, b, rock: arg.endsWith('r') };
    });
    const two = steps.some((s) => s.name === 'turn');
    const soil = [['b', -40, ground - 230, 60, BOTTOM, 20]], rock = [], drafts = [], solution = [], used = {};
    const lead = start === 'blocker' || start === 'pen' ? 0 : undefined;
    let dir = 1, base = 0, s = 0, g = ground, clear = 0, outline = [[-40, ground]], upper = two, turned = false, width = 0;
    let gliding = false; /* a leader with a parasol drifts much further after a bounce */

    const X = (v) => base + dir * v;
    const point = (v, y) => outline.push([X(v), y]);
    const box = (list, v0, y0, v1, y1, r) => list.push(['b', Math.min(X(v0), X(v1)), y0, Math.max(X(v0), X(v1)), y1, r]);
    const rule = (skill, from, to, y0, y1, extra) => {
      const xs = [X(from), X(to)].sort((p, q) => p - q);
      solution.push({ skill, x: xs, y: [y0, y1], ...(dir < 0 && { dir }), ...(lead !== undefined && { who: lead }), ...extra });
      if (skill !== 'release' && skill !== 'mark') used[skill] = (used[skill] || 0) + (extra && extra.all ? count : 1);
    };
    const near = (skill, from, to, extra) => rule(skill, from, to, g - 14, g + 9, extra);
    const close = (y) => { outline.push([outline[outline.length - 1][0], y], [outline[0][0], y]); soil.push(['p', round(outline)]); outline = []; };
    const floor = () => (upper ? ground + SLAB : BOTTOM);
    const approach = (room) => { s = Math.max(s, clear + room); };
    const build = (from, times) => {
      near('builder', from, from + 9);
      for (let i = 1; i < times; i++) rule('builder', from + PLANK_RUN * i - 14, from + PLANK_RUN * i + 40, g - PLANK_RISE * i - 9, g - PLANK_RISE * i + 9);
    };
    const water = (w) => { point(s, g); close(floor()); s += w; point(s, g); };
    const draught = (w) => { const xs = [X(s), X(s + w)]; drafts.push({ x: Math.min(...xs), y: g, w, h: 18 }); s += w; };

    const parts = {
      flat: ({ a }) => { s = Math.max(s, clear) + a; },
      rise: ({ a }) => { approach(20); point(s, g); g -= a; s += a * 2.4; point(s, g); clear = s; },
      fall: ({ a }) => { approach(20); point(s, g); g += a; s += a * 2.4; point(s, g); clear = s; },
      down: ({ a }) => { approach(30); point(s, g); g += a; point(s, g); clear = s + 20; },
      bridge: ({ a }) => {
        approach(40);
        const e = s, times = Math.ceil(a / 108);
        build(e - 15, times); water(a); clear = e + PLANK_RUN * times + 15;
      },
      jump: ({ a }) => { approach(45); const e = s; near('planter', e - 17, e - 7); water(a); clear = e + (gliding ? 250 : 130); },
      up: ({ a, rock: r }) => {
        approach(90); near('planter', s - 62, s - 47); point(s, g);
        if (r) box(rock, s + 2, g - a + 13, s + 70, g + 40, 10);
        g -= a; point(s, g); clear = s + (gliding ? 200 : 85);
      },
      stair: ({ a, rock: r }) => {
        const run = (a * 8) / 3 + 8, times = Math.ceil(a / 44);
        approach(run + 40); build(s - run - 4, times); point(s, g);
        if (r) box(rock, s + 2, g - a + 13, s + 70, g + 40, 10);
        g -= a; point(s, g); clear = s - run + PLANK_RUN * times + 20;
      },
      wall: ({ a, b }) => {
        approach(100); near('tunneler', s - 75, s - 15);
        point(s, g); point(s, g - b); s += a; point(s, g - b); point(s, g); clear = s + 25;
      },
      dike: ({ a, b }) => {
        approach(165); near('builder', s - 121, s - 111);
        rule('tunneler', s - 116, s + 2, g - 60, g - 8);
        box(rock, s + 14, g - 38, s + a - 12, g + 60, 6);
        point(s, g); point(s, g - b); s += a; point(s, g - b); point(s, g); clear = s + 40;
      },
      windb: ({ a }) => { approach(130); near('builder', s - 92, s - 80); const e = s; draught(a); clear = e + 65; },
      windj: ({ a }) => { approach(50); near('planter', s - 26, s - 16); const e = s; draught(a); clear = e + (gliding ? 245 : 125); },
      drop: ({ a, rock: r }) => {
        approach(110); if (!gliding) near('floater', s - 95, s - 15); gliding = true; point(s, g);
        if (r) box(rock, s - 90, g + 18, s - 1, g + a - 8, 12);
        g += a; point(s, g); near('planter', s - 8, s + 60); clear = s + 270;
      },
      climb: ({ a, b }) => {
        approach(60);
        box(rock, s, g - b, s + a, g + 60, 12); s += a; clear = s + 25;
      },
      dig: ({ a, rock: r }) => {
        if (soil.length > 1) throw new Error(`${recipe.name}: dig must come before water`);
        approach(330); const hole = s - 150;
        near('digger', hole - 14, hole + 14);
        if (r) { box(rock, 70, g + 12, hole - 45, g + SLAB - 8, 8); box(rock, hole + 45, g + 12, s + 50, g + SLAB - 8, 8); }
        point(s, g); point(s, g - 120); s += 70; point(s, g - 120); point(s, g + SLAB);
        outline.push([-40, g + SLAB]); soil.push(['p', round(outline)]);
        g += a; outline = [[-40, g]]; clear = s + 25; /* no jumping under the low ceiling */
      },
      turn: () => {
        if (g !== ground) throw new Error(`${recipe.name}: turn needs the starting height`);
        approach(60 + pad); point(s, g); close(floor());
        width = X(s) + 130; const wall = X(s) + 70;
        soil.push(['b', wall, ground - 170, width + 40, BOTTOM, 16], ['b', X(s) - 34, ground + STOREY / 2, wall + 20, ground + STOREY / 2 + 40, 14],
          ['b', wall - 30, ground + 66, wall + 20, ground + 96, 8]); /* the overhang sends climbers back down */
        base = width; dir = -1; g = ground + STOREY; upper = false; turned = true;
        outline = [[width + 40, g]]; s = 60; clear = 190;
      },
    };

    /* Opening: how the group is kept safe while the leader works ahead. */
    let gate = null;
    if (start === 'blocker') { rule('blocker', 262, 278, g - 14, g + 9, { who: undefined, after: 1, id: 'guard' }); clear = 345; }
    if (start === 'pen') {
      near('climber', 80, 250); point(300, g); point(300, g - 125); point(365, g - 125); point(365, g); s = 365; clear = 400; gate = [200, 285];
    }
    if (start === 'climbers') {
      for (const skill of steps.some((q) => q.name === 'climb' && q.b > 140) ? ['climber', 'floater'] : ['climber']) near(skill, 70, 330, { all: true });
      gliding = steps.some((q) => q.name === 'climb' && q.b > 140); clear = 330;
    }
    if (start === 'open') clear = 230;
    if (start === 'pen' || start === 'climbers') soil.push(['b', 30, ground - 84, 96, ground - 54, 8]); /* overhang: climbers who walk back come down again */

    for (const step of steps) {
      if (!parts[step.name]) throw new Error(`${recipe.name}: unknown part ${step.name}`);
      parts[step.name](step);
    }
    s = Math.max(s, clear);
    if (start === 'blocker') near('release', s, s + 110, { of: 'guard' });
    if (start === 'pen') {
      near('mark', s, s + 110);
      solution.push({ skill: 'tunneler', x: gate, y: [ground - 14, ground + 9] });
      used.tunneler = (used.tunneler || 0) + 1;
    }
    const home = { x: Math.round(X(s + 125)), y: g };
    if (turned) {
      if (home.x < 130) return compose(recipe, pad + 130 - home.x);
      outline.push([-40, g]);
    } else { width = Math.round(X(s + 250)); outline.push([width + 40, g]); }
    close(BOTTOM);
    const skills = {};
    for (const [k, n] of [...Object.entries(used), ...Object.entries(recipe.spare || {})]) skills[k] = (skills[k] || 0) + n;
    return {
      name: recipe.name, theme: recipe.theme, chapter: recipe.chapter, hint: recipe.hint, width: Math.round(width), count, need: recipe.need,
      spawn: { x: 150, y: Math.max(95, ground - 170) }, home, soil, rock, drafts, skills, solution,
    };
  }

  root.LS = root.LS || {};
  root.LS.compose = compose;
})(globalThis);
