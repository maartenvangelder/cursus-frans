/* Fifty extra levels in five chapters. The route language is explained in compose.js.
   Always add new levels at the end: saved progress is stored by level number. */
(function (root) {
  const { LEVELS, compose } = root.LS;
  const DUSK = 'dusk', MOON = 'moon', MIST = 'mist', AURORA = 'aurora';
  const CHAPTERS = [
    ['Langs de sloten', [
      { name: 'Twee plankjes', theme: MOON, count: 10, need: 7, route: 'bridge:90 flat:60 bridge:100', spare: { builder: 2, blocker: 1 }, hint: 'Een wachter houdt de groep droog. Eén lampion loopt vooruit en bouwt twee bruggen.' },
      { name: 'Kikkersprong', theme: AURORA, start: 'open', ground: 500, count: 10, need: 7, route: 'jump:70 flat:40 jump:85', spare: { planter: 2 }, hint: 'Een springzwam vlak voor de sloot, en iedereen springt eroverheen.' },
      { name: 'Het tuinmuurtje', theme: DUSK, start: 'open', count: 12, need: 9, route: 'wall:80x120 flat:60 wall:140x170', spare: { tunneler: 1 }, hint: 'Twee wanden van aarde. Voor elke wand heb je een tunnelaar nodig.' },
      { name: 'Trapje op', theme: MIST, ground: 540, count: 12, need: 9, route: 'stair:40 flat:40 stair:42r flat:30 rise:30', spare: { builder: 1, blocker: 1 }, hint: 'Te hoog om te stappen, maar een schuine brug werkt ook als trap.' },
      { name: 'Onder het luik', theme: DUSK, start: 'open', ground: 330, count: 12, need: 9, route: 'dig:135 jump:80', spare: { digger: 1, planter: 1 }, hint: 'Eerst omlaag, dan over het water. De voorste lampion moet op tijd zijn.' },
      { name: 'Heuvel en sloot', theme: MIST, ground: 520, count: 12, need: 9, route: 'rise:60 fall:40 bridge:100 rise:50 jump:80', spare: { builder: 1, planter: 1 }, hint: 'Over de ene sloot een brug, over de andere een sprong.' },
      { name: 'De lange plank', theme: MOON, ground: 460, count: 12, need: 9, route: 'bridge:200 flat:40 fall:40', spare: { builder: 1, blocker: 1 }, hint: 'Deze plas is te breed voor één brug. Geef de bouwer op tijd een tweede stapel planken.' },
      { name: 'Molenwerf', theme: DUSK, ground: 520, count: 14, need: 11, route: 'wall:90x130 bridge:95 up:70', spare: { builder: 1, tunneler: 1 }, hint: 'Een wand, een sloot en een richel, mooi achter elkaar.' },
      { name: 'Hazenpad', theme: AURORA, start: 'open', ground: 560, count: 14, need: 11, route: 'up:70 flat:30 up:80r down:90 jump:75', spare: { planter: 2 }, hint: 'Alles gaat hier met zwammen. Let op hoe ver iedereen doorveert.' },
      { name: 'Over de polder', theme: MIST, ground: 480, count: 15, need: 12, route: 'jump:85 wall:110x150 bridge:100 fall:40 stair:42', spare: { builder: 1, planter: 1 }, hint: 'Een wandeling langs alles wat je tot nu toe geleerd hebt.' },
    ]],
    ['Door de dijken', [
      { name: 'Over de schutting', theme: MOON, start: 'pen', count: 10, need: 8, route: 'bridge:100 flat:40', spare: { climber: 1 }, hint: 'De groep zit veilig achter een wand. Stuur één klimmer vooruit en boor de rest pas los als de brug er ligt.' },
      { name: 'Basaltvoet', theme: MIST, count: 12, need: 9, route: 'dike:180x210 flat:40', spare: { builder: 1 }, hint: 'Onderin zit basalt. Begin met tunnelen als je hoog genoeg staat.' },
      { name: 'Drie muren', theme: DUSK, start: 'open', ground: 500, count: 14, need: 11, route: 'wall:70x140 rise:40 wall:120x160 fall:50 wall:90x190', hint: 'Drie wanden en precies drie tunnelaars.' },
      { name: 'Kelderluik', theme: MOON, start: 'open', ground: 340, count: 14, need: 11, route: 'dig:135r wall:100x110 jump:85', spare: { digger: 1 }, hint: 'De vloer is van basalt, op één plek na. Zoek de aarde.' },
      { name: 'Verkenner', theme: AURORA, start: 'pen', ground: 520, count: 12, need: 10, route: 'up:80r bridge:100 down:100', spare: { planter: 1 }, hint: 'Laat de verkenner zijn hele route afmaken voordat je de groep bevrijdt.' },
      { name: 'Dubbele dijk', theme: MIST, ground: 500, count: 14, need: 11, route: 'dike:160x200 dike:200x230', spare: { builder: 1 }, hint: 'Tweemaal basalt. Bouw niet te dicht bij de wand en ook niet te ver ervandaan.' },
      { name: 'Vier klimmers', theme: DUSK, start: 'climbers', count: 4, need: 4, route: 'climb:90x130 wall:100x130 climb:80x120', hint: 'Vier lampionnen, drie wanden. Niemand mag achterblijven.' },
      { name: 'Zwam op de dijk', theme: AURORA, ground: 560, count: 14, need: 11, route: 'up:85r wall:120x140 up:80r jump:85', hint: 'Boor je te vroeg, dan heb je straks niets meer over.' },
      { name: 'De sluiswachter', theme: MOON, ground: 470, count: 15, need: 13, route: 'bridge:105 wall:100x170 bridge:190 fall:50', hint: 'De wachter staat goed. Laat hem pas gaan als de laatste brug droog ligt.' },
      { name: 'Dijkdoorbraak', theme: DUSK, start: 'pen', ground: 500, count: 15, need: 13, route: 'wall:80x150 dike:170x200 jump:90', hint: 'Bewaar één tunnelaar voor de groep, want die zit nog achter de wand.' },
    ]],
    ['Wind en zwammen', [
      { name: 'Eerste tocht', theme: AURORA, count: 12, need: 9, route: 'windb:30 flat:60 windj:50', spare: { builder: 1, planter: 1 }, hint: 'Een koude tocht blaast elk lichtje uit. Ga eroverheen, met een brug of met een sprong.' },
      { name: 'Zachte landing', theme: MOON, ground: 270, count: 12, need: 10, route: 'drop:240r flat:40', spare: { planter: 1 }, hint: 'Alleen een parasol overleeft deze val. Beneden vangt een zwam de rest op.' },
      { name: 'Tochtgat', theme: MIST, start: 'open', ground: 500, count: 14, need: 11, route: 'windj:60 wall:100x150 windj:55 jump:80', spare: { planter: 1 }, hint: 'Achter elke bocht waait het weer. De voorste lampion heeft de zwammen.' },
      { name: 'Twee kliffen', theme: DUSK, ground: 200, count: 12, need: 10, route: 'drop:180 drop:190', spare: { blocker: 1 }, hint: 'Wie eenmaal een parasol heeft, houdt hem. Je hebt er maar één nodig.' },
      { name: 'Winderige brug', theme: MOON, ground: 480, count: 14, need: 11, route: 'windb:32 bridge:190 windb:30', spare: { builder: 1 }, hint: 'Bruggen genoeg, maar begin op tijd: de tocht wacht niet.' },
      { name: 'Klif met uitzicht', theme: AURORA, start: 'pen', ground: 260, count: 12, need: 10, route: 'drop:230r wall:110x150 jump:85', hint: 'De klimmer krijgt ook de parasol. Pas daarna mag de groep over de rand.' },
      { name: 'Zwammenlaan', theme: DUSK, start: 'open', ground: 590, count: 15, need: 12, route: 'up:75 windj:50 up:80r windj:55 up:75 jump:85', hint: 'Zes zwammen, zes plekken. Er is er niet één over.' },
      { name: 'Koude kelder', theme: MIST, ground: 360, count: 14, need: 12, route: 'dig:135r windj:55 bridge:100', spare: { blocker: 1 }, hint: 'Houd de groep boven, tot het beneden veilig is.' },
      { name: 'Vuurtorenpad', theme: MOON, ground: 280, count: 14, need: 12, route: 'windb:30 drop:220r bridge:105 up:80r', hint: 'Denk aan de parasol voordat je bij de rand bent.' },
      { name: 'De stormdijk', theme: AURORA, ground: 500, count: 15, need: 13, route: 'windj:60 dike:180x210 windb:32 jump:90', hint: 'Een brug, een tunnel en nog een brug. Verspil geen plank.' },
    ]],
    ['Boven en beneden', [
      { name: 'Heen en terug', theme: DUSK, ground: 290, count: 12, need: 9, route: 'bridge:95 turn bridge:95', spare: { builder: 1, blocker: 1 }, hint: 'Aan het eind valt iedereen een verdieping lager en loopt daar terug.' },
      { name: 'Kamer onder kamer', theme: MIST, start: 'open', ground: 290, count: 12, need: 9, route: 'wall:90x120 flat:60 turn wall:120x120', spare: { tunneler: 1 }, hint: 'Boven naar rechts, beneden naar links. Tunnelen kan beide kanten op.' },
      { name: 'Echo', theme: AURORA, start: 'open', ground: 290, count: 14, need: 11, route: 'jump:80 windj:50 turn windj:50 jump:80', spare: { planter: 1 }, hint: 'Beneden komt alles terug, maar dan in spiegelbeeld.' },
      { name: 'Boekenplank', theme: MOON, ground: 290, count: 14, need: 11, route: 'stair:42 flat:40 fall:42 bridge:100 turn jump:80', spare: { builder: 1 }, hint: 'Wie boven misstapt, valt te diep.' },
      { name: 'Twee gangen', theme: DUSK, start: 'pen', ground: 290, count: 12, need: 10, route: 'bridge:100 turn wall:110x120 bridge:95', hint: 'De verkenner loopt de hele route, heen en terug. Dan pas is de rest aan de beurt.' },
      { name: 'Dubbeldekker', theme: MIST, ground: 290, count: 15, need: 12, route: 'wall:100x130 jump:85 turn stair:42r bridge:100', spare: { blocker: 1 }, hint: 'Een trap naar links werkt net zo goed als een trap naar rechts.' },
      { name: 'Wind in de gang', theme: AURORA, ground: 290, count: 15, need: 12, route: 'windb:30 jump:85 turn windb:30 wall:100x110', hint: 'Boven tocht het, en beneden ook.' },
      { name: 'Vier trappen', theme: MOON, start: 'climbers', ground: 290, count: 4, need: 4, route: 'climb:80x100 jump:80 turn climb:90x120 wall:90x110', hint: 'Een klein gezelschap met een lange weg. Iedereen telt.' },
      { name: 'Basalt boven water', theme: MIST, ground: 290, count: 15, need: 13, route: 'dike:150x150 bridge:100 turn up:75r jump:85', hint: 'De moeilijkste wand staat vooraan.' },
      { name: 'Het grachtenhuis', theme: DUSK, start: 'pen', ground: 290, count: 16, need: 14, route: 'jump:85 wall:90x130 turn windj:55 bridge:105 up:70r', hint: 'Eén verkenner opent het hele huis.' },
    ]],
    ['De langste nacht', [
      { name: 'Lange adem', theme: MOON, ground: 470, count: 16, need: 13, route: 'bridge:210 wall:110x170 bridge:200 windj:60', hint: 'Twee brede plassen. Tel je planken.' },
      { name: 'Precies genoeg', theme: AURORA, ground: 540, count: 16, need: 14, route: 'up:85r bridge:105 stair:44r wall:120x140 jump:90', hint: 'Voor alles is er precies één hulpje.' },
      { name: 'Afdaling', theme: DUSK, ground: 180, count: 15, need: 13, route: 'windb:30 drop:170r jump:90 drop:180r wall:90x140', hint: 'Van heel hoog naar heel laag, met één parasol.' },
      { name: 'Zes op pad', theme: MIST, start: 'climbers', ground: 500, count: 6, need: 6, route: 'climb:90x210 wall:100x150 climb:80x130 windj:55 jump:85', hint: 'Een hoge wand omhoog is ook een hoge wand omlaag.' },
      { name: 'De dubbele bodem', theme: MOON, ground: 350, count: 16, need: 14, route: 'dig:135r dike:170x170 bridge:105 up:80r', hint: 'Zoek de zachte plek in de vloer. Daarna begint het pas.' },
      { name: 'Trappenhuis', theme: DUSK, ground: 580, count: 16, need: 14, route: 'stair:44r stair:84r up:85r bridge:105 stair:44r', hint: 'Een hoge trede kost twee stapels planken, een zwam kost er geen.' },
      { name: 'Noorderstorm', theme: AURORA, start: 'pen', ground: 480, count: 16, need: 14, route: 'windb:32 windj:65 jump:90 windb:32 bridge:200', hint: 'Overal tocht en water. Alleen de verkenner hoeft het goed te doen.' },
      { name: 'De omweg', theme: MIST, ground: 290, count: 18, need: 16, route: 'windj:60 wall:100x140 bridge:105 turn dike:150x150 windb:32 jump:90', hint: 'Twee verdiepingen, zes hindernissen en geen enkel reservehulpje.' },
      { name: 'Stil water', theme: MOON, ground: 250, count: 18, need: 16, route: 'jump:90 drop:200r bridge:210 dike:180x210 up:80r', hint: 'Rustig aan. Een goed moment kiezen is hier het halve werk.' },
      { name: 'Thuis voor het ochtendgloren', theme: DUSK, ground: 290, count: 20, need: 18, route: 'stair:44r bridge:105 windb:32 wall:110x120 fall:44 turn jump:90 dike:150x150 windj:60 bridge:105', hint: 'De allerlaatste tocht. Alles wat je kunt, op twee verdiepingen.' },
    ]],
  ];
  LEVELS[0].chapter = 'De eerste avond';
  for (const [chapter, recipes] of CHAPTERS) {
    recipes.forEach((recipe, i) => LEVELS.push(compose(i ? recipe : { ...recipe, chapter })));
  }
})(globalThis);
