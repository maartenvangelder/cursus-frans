// Lesson content. Each word: fr (spoken/recognised), nl (Dutch meaning, spoken in intro),
// emoji (the picture), accept (extra transcripts the recogniser may return).
const LESSONS = [
  {
    id: 'hallo', title: 'Hallo!', emoji: '👋', color: '#ffb703',
    words: [
      { fr: 'bonjour', nl: 'hallo', emoji: '🌞' },
      { fr: 'au revoir', nl: 'dag dag', emoji: '👋', accept: ['revoir', 'orevoir'] },
      { fr: 'merci', nl: 'dank je wel', emoji: '🎁', accept: ['mercy'] },
      { fr: 'bonne nuit', nl: 'welterusten', emoji: '🌙', accept: ['bonne nuit', 'bon nuit'] },
    ],
  },
  {
    id: 'dieren', title: 'Dieren', emoji: '🐱', color: '#fb8500',
    words: [
      { fr: 'le chat', nl: 'de kat', emoji: '🐱', accept: ['chat', 'sha', 'shah'] },
      { fr: 'le chien', nl: 'de hond', emoji: '🐶', accept: ['chien'] },
      { fr: 'la vache', nl: 'de koe', emoji: '🐮', accept: ['vache'] },
      { fr: 'le poisson', nl: 'de vis', emoji: '🐟', accept: ['poisson', 'poison'] },
    ],
  },
  {
    id: 'boerderij', title: 'Boerderij', emoji: '🐷', color: '#8ecae6',
    words: [
      { fr: 'le cheval', nl: 'het paard', emoji: '🐴', accept: ['cheval'] },
      { fr: "l'oiseau", nl: 'de vogel', emoji: '🐦', accept: ['oiseau', 'les oiseaux', 'loiseau'] },
      { fr: 'le lapin', nl: 'het konijn', emoji: '🐰', accept: ['lapin'] },
      { fr: 'le cochon', nl: 'het varken', emoji: '🐷', accept: ['cochon'] },
    ],
  },
  {
    id: 'kleuren', title: 'Kleuren', emoji: '🎨', color: '#e63946',
    words: [
      { fr: 'rouge', nl: 'rood', emoji: '🔴' },
      { fr: 'bleu', nl: 'blauw', emoji: '🔵', accept: ['bleue', 'bleus'] },
      { fr: 'vert', nl: 'groen', emoji: '🟢', accept: ['verre', 'vers', 'ver', 'verte'] },
      { fr: 'jaune', nl: 'geel', emoji: '🟡', accept: ['jaunes'] },
    ],
  },
  {
    id: 'tellen', title: 'Tellen', emoji: '⭐', color: '#2a9d8f',
    words: [
      { fr: 'un', nl: 'één', emoji: '⭐', accept: ['1', 'hein', 'un', 'une'] },
      { fr: 'deux', nl: 'twee', emoji: '⭐⭐', accept: ['2', 'de', 'deu'] },
      { fr: 'trois', nl: 'drie', emoji: '⭐⭐⭐', accept: ['3', 'troi'] },
      { fr: 'quatre', nl: 'vier', emoji: '⭐⭐⭐⭐', accept: ['4', 'catre', 'katre'] },
    ],
  },
  {
    id: 'eten', title: 'Eten', emoji: '🍎', color: '#90be6d',
    words: [
      { fr: 'la pomme', nl: 'de appel', emoji: '🍎', accept: ['pomme', 'paume'] },
      { fr: 'la banane', nl: 'de banaan', emoji: '🍌', accept: ['banane'] },
      { fr: 'le pain', nl: 'het brood', emoji: '🍞', accept: ['pain', 'pin', 'pins'] },
      { fr: 'le lait', nl: 'de melk', emoji: '🥛', accept: ['lait', 'laid', 'lay'] },
    ],
  },
  {
    id: 'familie', title: 'Familie', emoji: '👨‍👩‍👧', color: '#b5838d',
    words: [
      { fr: 'maman', nl: 'mama', emoji: '👩', accept: ['mamans'] },
      { fr: 'papa', nl: 'papa', emoji: '👨', accept: ['papas'] },
      { fr: 'le bébé', nl: 'de baby', emoji: '👶', accept: ['bébé', 'bebe'] },
      { fr: 'la fille', nl: 'het meisje', emoji: '👧', accept: ['fille', 'fi'] },
    ],
  },
];
