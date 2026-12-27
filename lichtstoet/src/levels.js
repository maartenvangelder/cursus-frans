/* Level data for Lichtstoet. World height is always 720 units.
   Shapes: b = rounded box [x0,y0,x1,y1,radius], p = closed outline [[x,y],...].
   These seven are drawn by hand; levels-more.js adds fifty that are composed from a route. */
(function (root) {
  const LEVELS = [
    {
      name: 'Onder de zoden', theme: 'dusk', width: 1280, count: 10, need: 7,
      hint: 'De stoet zit opgesloten. Kies de graver en klik op een lampion: die graaft een schacht naar beneden.',
      spawn: { x: 330, y: 110 }, home: { x: 1120, y: 465 },
      soil: [['b', 60, 330, 1000, 385, 14], ['b', -40, 170, 90, 760, 20], ['b', 930, 200, 1010, 385, 18], ['b', -40, 465, 1320, 760, 10]],
      rock: [],
      skills: { digger: 5 },
      solution: [{ x: [500, 640], y: [300, 340], skill: 'digger' }],
    },
    {
      name: 'Over de sloot', theme: 'moon', width: 1500, count: 12, need: 9,
      hint: 'Zet eerst een wachter neer die de stoet tegenhoudt. Laat een ander de brug bouwen en klik daarna nog eens op de wachter om hem vrij te laten.',
      spawn: { x: 200, y: 210 }, home: { x: 1360, y: 440 },
      soil: [['b', -40, 440, 520, 760, 12], ['b', -40, 200, 60, 760, 20], ['b', 620, 440, 940, 760, 12], ['b', 1030, 440, 1540, 760, 12]],
      rock: [],
      skills: { builder: 5, blocker: 3 },
      solution: [
        { x: [500, 510], y: [400, 445], skill: 'builder' },
        { x: [455, 475], y: [400, 445], skill: 'blocker', id: 'w1' },
        { x: [915, 928], y: [400, 445], skill: 'builder' },
        { x: [1040, 1200], y: [380, 445], skill: 'release', of: 'w1' },
      ],
    },
    {
      name: 'Dwars door de dijk', theme: 'mist', width: 1500, count: 15, need: 11,
      hint: 'Een tunnelaar loopt door tot hij een wand raakt en boort dan recht vooruit. Door grijs basalt komt niemand heen.',
      spawn: { x: 180, y: 260 }, home: { x: 1370, y: 480 },
      soil: [['b', -40, 480, 1540, 760, 10], ['b', -40, 240, 60, 760, 20], ['b', 480, 250, 680, 760, 40], ['b', 960, 230, 1160, 760, 40]],
      rock: [['b', 975, 441, 1150, 700, 6]],
      skills: { tunneler: 3, builder: 3, blocker: 1 },
      solution: [
        { x: [250, 460], y: [440, 490], skill: 'tunneler' },
        { x: [838, 850], y: [440, 490], skill: 'builder' },
        { x: [850, 960], y: [425, 472], skill: 'tunneler', quiet: true },
      ],
    },
    {
      name: 'Springzwammen', theme: 'aurora', width: 1560, count: 15, need: 12,
      hint: 'Een zwammenplanter zet een springzwam neer. Iedereen die erop stapt, veert omhoog. Plant hem vlak voor een richel.',
      spawn: { x: 180, y: 330 }, home: { x: 1420, y: 352 },
      soil: [['b', -40, 540, 1600, 760, 10], ['b', -40, 300, 60, 760, 20], ['b', 560, 450, 1600, 760, 14], ['b', 960, 360, 1130, 760, 14], ['b', 1220, 352, 1600, 760, 14]],
      rock: [],
      skills: { planter: 4, builder: 2 },
      solution: [
        { x: [495, 515], y: [500, 545], skill: 'planter' },
        { x: [895, 915], y: [420, 455], skill: 'planter' },
        { x: [1160, 1175], y: [420, 455], skill: 'planter' },
      ],
    },
    {
      name: 'De diepe put', theme: 'moon', width: 1400, count: 12, need: 10,
      hint: 'Deze val overleeft niemand, behalve met een parasol. Een springzwam beneden vangt de rest zacht op.',
      spawn: { x: 180, y: 120 }, home: { x: 1240, y: 560 },
      soil: [['b', -40, 290, 540, 760, 14], ['b', -40, 60, 60, 760, 20], ['b', -40, 560, 1440, 760, 10]],
      rock: [['b', 380, 310, 541, 548, 14]],
      skills: { floater: 1, planter: 2, blocker: 2 },
      solution: [
        { x: [200, 480], y: [250, 295], skill: 'floater' },
        { x: [440, 470], y: [250, 295], skill: 'blocker', id: 'w1', after: 1 },
        { x: [520, 600], y: [550, 565], skill: 'planter' },
        { x: [620, 900], y: [550, 565], skill: 'release', of: 'w1' },
      ],
    },
    {
      name: 'Klein gezelschap', theme: 'aurora', width: 1400, count: 4, need: 4,
      hint: 'Vier lampionnen, en ze moeten alle vier thuiskomen. Een klimmer kan tegen elke wand op, ook tegen basalt.',
      spawn: { x: 160, y: 300 }, home: { x: 1260, y: 510 },
      soil: [['b', -40, 510, 1440, 760, 10], ['b', -40, 260, 60, 760, 20], ['b', 860, 330, 1000, 760, 30]],
      rock: [['b', 480, 270, 600, 740, 12]],
      skills: { climber: 4, floater: 4, tunneler: 1 },
      solution: [
        { x: [100, 470], y: [460, 515], skill: 'climber', all: true },
        { x: [100, 470], y: [460, 515], skill: 'floater', all: true },
        { x: [605, 850], y: [505, 515], skill: 'tunneler' },
      ],
    },
    {
      name: 'De lange weg naar huis', theme: 'dusk', width: 2200, count: 20, need: 14,
      hint: 'Alles komt samen. Pas op voor de tocht: een koude windvlaag blaast elk lichtje uit.',
      spawn: { x: 160, y: 90 }, home: { x: 2090, y: 580 },
      soil: [['b', -40, 290, 520, 345, 14], ['b', -40, 100, 50, 760, 20], ['b', -40, 430, 760, 760, 12], ['b', 850, 430, 1900, 760, 12],
        ['b', 1000, 240, 1150, 760, 40], ['b', 1360, 340, 1900, 760, 14], ['b', 1700, 580, 2240, 760, 10]],
      rock: [['b', 470, 170, 522, 346, 12], ['b', 1760, 360, 1901, 568, 14]],
      drafts: [{ x: 1580, y: 340, w: 30, h: 18 }],
      skills: { digger: 2, builder: 4, tunneler: 2, planter: 3, floater: 2, blocker: 3 },
      solution: [
        { x: [300, 400], y: [260, 295], skill: 'digger' },
        { x: [742, 750], y: [400, 435], skill: 'builder' },
        { x: [700, 715], y: [400, 435], skill: 'blocker', id: 'w1' },
        { x: [860, 990], y: [380, 435], skill: 'tunneler' },
        { x: [1295, 1312], y: [400, 435], skill: 'planter' },
        { x: [1490, 1503], y: [310, 355], skill: 'builder' },
        { x: [1625, 1750], y: [290, 355], skill: 'floater' },
        { x: [1895, 1990], y: [570, 585], skill: 'planter' },
        { x: [1930, 2200], y: [555, 600], skill: 'release', of: 'w1' },
      ],
    },
  ];
  root.LS = root.LS || {};
  root.LS.LEVELS = LEVELS;
})(globalThis);
