// Lesson content. Each word: fr (spoken/recognised), sound (how a Dutch child would read it aloud), nl (Dutch meaning, spoken in intro),
// emoji (the picture), accept (extra transcripts the recogniser may return).
// Sound spelling: Dutch letter values. sj = ch, zj = j/ge, oe = ou, uu = u, uh = the e in 'le', è as in 'hè'.
// French nasal vowels are written with a plain n (bon, pen); check new words against fr.wiktionary.org.
const LESSONS = [
  {
    id: 'hallo', title: 'Hallo!', emoji: '👋', color: '#ffb703',
    words: [
      { fr: 'bonjour', sound: 'bon-zjoer', nl: 'hallo', emoji: '🌞' },
      { fr: 'au revoir', sound: 'oo ruh-vwaar', nl: 'dag dag', emoji: '👋', accept: ['revoir', 'orevoir'] },
      { fr: 'merci', sound: 'mer-sie', nl: 'dank je wel', emoji: '🎁', accept: ['mercy'] },
      { fr: 'bonne nuit', sound: 'bon nwie', nl: 'welterusten', emoji: '🌙', accept: ['bonne nuit', 'bon nuit'] },
    ],
  },
  {
    id: 'dieren', title: 'Dieren', emoji: '🐱', color: '#fb8500',
    words: [
      { fr: 'le chat', sound: 'luh sja', nl: 'de kat', emoji: '🐱', accept: ['chat', 'sha', 'shah'] },
      { fr: 'le chien', sound: 'luh sjie-en', nl: 'de hond', emoji: '🐶', accept: ['chien'] },
      { fr: 'la vache', sound: 'la vasj', nl: 'de koe', emoji: '🐮', accept: ['vache'] },
      { fr: 'le poisson', sound: 'luh pwa-son', nl: 'de vis', emoji: '🐟', accept: ['poisson', 'poison'] },
    ],
  },
  {
    id: 'boerderij', title: 'Boerderij', emoji: '🐷', color: '#8ecae6',
    words: [
      { fr: 'le cheval', sound: 'luh sjuh-val', nl: 'het paard', emoji: '🐴', accept: ['cheval'] },
      { fr: "l'oiseau", sound: 'lwa-zoo', nl: 'de vogel', emoji: '🐦', accept: ['oiseau', 'les oiseaux', 'loiseau'] },
      { fr: 'le lapin', sound: 'luh la-pen', nl: 'het konijn', emoji: '🐰', accept: ['lapin'] },
      { fr: 'le cochon', sound: 'luh ko-sjon', nl: 'het varken', emoji: '🐷', accept: ['cochon'] },
    ],
  },
  {
    id: 'kleuren', title: 'Kleuren', emoji: '🎨', color: '#e63946',
    words: [
      { fr: 'rouge', sound: 'roezj', nl: 'rood', emoji: '🔴' },
      { fr: 'bleu', sound: 'bleu', nl: 'blauw', emoji: '🔵', accept: ['bleue', 'bleus'] },
      { fr: 'vert', sound: 'ver', nl: 'groen', emoji: '🟢', accept: ['verre', 'vers', 'ver', 'verte'] },
      { fr: 'jaune', sound: 'zjoon', nl: 'geel', emoji: '🟡', accept: ['jaunes'] },
    ],
  },
  {
    id: 'tellen', title: 'Tellen', emoji: '⭐', color: '#2a9d8f',
    words: [
      { fr: 'un', sound: 'un', nl: 'één', emoji: '⭐', accept: ['1', 'hein', 'un', 'une'] },
      { fr: 'deux', sound: 'deu', nl: 'twee', emoji: '⭐⭐', accept: ['2', 'de', 'deu'] },
      { fr: 'trois', sound: 'trwa', nl: 'drie', emoji: '⭐⭐⭐', accept: ['3', 'troi'] },
      { fr: 'quatre', sound: 'kat-ruh', nl: 'vier', emoji: '⭐⭐⭐⭐', accept: ['4', 'catre', 'katre'] },
    ],
  },
  {
    id: 'eten', title: 'Eten', emoji: '🍎', color: '#90be6d',
    words: [
      { fr: 'la pomme', sound: 'la pom', nl: 'de appel', emoji: '🍎', accept: ['pomme', 'paume'] },
      { fr: 'la banane', sound: 'la ba-nan', nl: 'de banaan', emoji: '🍌', accept: ['banane'] },
      { fr: 'le pain', sound: 'luh pen', nl: 'het brood', emoji: '🍞', accept: ['pain', 'pin', 'pins'] },
      { fr: 'le lait', sound: 'luh lè', nl: 'de melk', emoji: '🥛', accept: ['lait', 'laid', 'lay'] },
    ],
  },
  {
    id: 'familie', title: 'Familie', emoji: '👨‍👩‍👧', color: '#b5838d',
    words: [
      { fr: 'maman', sound: 'ma-man', nl: 'mama', emoji: '👩', accept: ['mamans'] },
      { fr: 'papa', sound: 'pa-pa', nl: 'papa', emoji: '👨', accept: ['papas'] },
      { fr: 'le bébé', sound: 'luh bee-bee', nl: 'de baby', emoji: '👶', accept: ['bébé', 'bebe'] },
      { fr: 'la fille', sound: 'la fiej', nl: 'het meisje', emoji: '👧', accept: ['fille', 'fi'] },
    ],
  },
  {
    id: 'lijf', title: 'Mijn lijf', emoji: '🖐️', color: '#5e60ce',
    words: [
      { fr: 'la main', sound: 'la men', nl: 'de hand', emoji: '✋', accept: ['main', 'mains', 'demain'] },
      { fr: 'le nez', sound: 'luh nee', nl: 'de neus', emoji: '👃', accept: ['nez', 'né', 'nes'] },
      { fr: 'la bouche', sound: 'la boesj', nl: 'de mond', emoji: '👄', accept: ['bouche', 'bouches'] },
      { fr: 'le pied', sound: 'luh pjee', nl: 'de voet', emoji: '🦶', accept: ['pied', 'pieds', 'pier'] },
    ],
  },
  {
    id: 'kleren', title: 'Kleren', emoji: '👗', color: '#b5179e',
    words: [
      { fr: 'le pantalon', sound: 'luh pan-ta-lon', nl: 'de broek', emoji: '👖', accept: ['pantalon', 'pantalons'] },
      { fr: 'la robe', sound: 'la rob', nl: 'de jurk', emoji: '👗', accept: ['robe', 'robes'] },
      { fr: 'le chapeau', sound: 'luh sja-poo', nl: 'de hoed', emoji: '🎩', accept: ['chapeau', 'chapeaux'] },
      { fr: 'la chaussure', sound: 'la sjoo-suur', nl: 'de schoen', emoji: '👟', accept: ['chaussure', 'chaussures'] },
    ],
  },
  {
    id: 'weer', title: 'Het weer', emoji: '🌈', color: '#0077b6',
    words: [
      { fr: 'le soleil', sound: 'luh so-lej', nl: 'de zon', emoji: '☀️', accept: ['soleil', 'soleils'] },
      { fr: 'la pluie', sound: 'la plwie', nl: 'de regen', emoji: '🌧️', accept: ['pluie', 'pluies'] },
      { fr: 'la neige', sound: 'la nèzj', nl: 'de sneeuw', emoji: '❄️', accept: ['neige', 'neiges'] },
      { fr: "l'arc-en-ciel", sound: 'lar-kan-sie-el', nl: 'de regenboog', emoji: '🌈', accept: ['arc en ciel', 'arcs en ciel'] },
    ],
  },
  {
    id: 'onderweg', title: 'Onderweg', emoji: '🚗', color: '#2d6a4f',
    words: [
      { fr: 'la voiture', sound: 'la vwa-tuur', nl: 'de auto', emoji: '🚗', accept: ['voiture', 'voitures'] },
      { fr: 'le vélo', sound: 'luh vee-loo', nl: 'de fiets', emoji: '🚲', accept: ['vélo', 'vélos'] },
      { fr: 'le train', sound: 'luh tren', nl: 'de trein', emoji: '🚂', accept: ['train', 'trains'] },
      { fr: "l'avion", sound: 'la-vjon', nl: 'het vliegtuig', emoji: '✈️', accept: ['avion', 'avions'] },
    ],
  },
];
