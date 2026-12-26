// Lesson content. Each word: fr (spoken/recognised), sound (how a Dutch child would read it aloud), nl (Dutch meaning, spoken in intro),
// emoji (the picture), accept (extra transcripts the recogniser may return), strict (one of these words must be heard, for look-alikes),
// gender (only for l' words, where the article does not show it). A word's fr is also its key in saved progress: never change it.
// Do not add words to a published lesson, make a new lesson: its stars say that a child knows exactly those words.
// prompt: how to ask for the picture, when "Waar is" sounds odd.
// give: true when Coco can be given these things in the feeding game.
// phrases: short sentences to say after the words; ask is what Coco says first. order and worlds: see WORLDS at the bottom.
// Sound spelling: Dutch letter values. sj = ch, zj = j/ge, oe = ou, uu = u, uh = the e in 'le', è as in 'hè'.
// French nasal vowels are written with a plain n (bon, pen); check new words against fr.wiktionary.org.
const LESSONS = [
  {
    id: 'hallo', title: 'Hallo!', emoji: '👋', color: '#ffb703', prompt: 'Welk plaatje is',
    words: [
      { fr: 'bonjour', sound: 'bon-zjoer', nl: 'hallo', emoji: '🌞' },
      { fr: 'au revoir', sound: 'oo ruh-vwaar', nl: 'dag dag', emoji: '👋', accept: ['revoir', 'orevoir'] },
      { fr: 'merci', sound: 'mer-sie', nl: 'dank je wel', emoji: '🎁', accept: ['mercy'] },
      { fr: 'bonne nuit', sound: 'bon nwie', nl: 'welterusten', emoji: '🌙', accept: ['bonne nuit', 'bon nuit'] },
    ],
    phrases: [
      { fr: 'Bonjour, Coco !', sound: 'bon-zjoer ko-ko', nl: 'Hallo, Coco!', emoji: '🌞🐸', ask: { fr: 'Bonjour !', nl: 'Hallo!' } },
    ],
  },
  {
    id: 'wie', title: 'Wie ben jij?', emoji: '🙋', color: '#f4a261', prompt: 'Welk plaatje is',
    words: [
      { fr: 'oui', sound: 'wie', nl: 'ja', emoji: '👍', accept: ['ouais', 'we'] },
      { fr: 'non', sound: 'non', nl: 'nee', emoji: '👎', accept: ['nom', 'nan'] },
      { fr: 'ça va', sound: 'sa va', nl: 'het gaat goed', emoji: '🙂', accept: ['sava', 'ca va'] },
      { fr: "je m'appelle", sound: 'zjuh ma-pel', nl: 'ik heet', emoji: '🏷️', accept: ['je mappelle', 'appelle'] },
      { fr: "s'il te plaît", sound: 'siel tuh plè', nl: 'alsjeblieft', emoji: '🙏', accept: ["s'il vous plaît", 'il te plaît'] },
    ],
    phrases: [
      { fr: 'Oui, ça va !', sound: 'wie sa va', nl: 'Ja, het gaat goed!', emoji: '🙂', ask: { fr: 'Ça va ?', nl: 'Gaat het goed?' } },
      { fr: "Je m'appelle…", sound: 'zjuh ma-pel', nl: 'Ik heet… (zeg je eigen naam)', emoji: '🏷️', ask: { fr: "Comment tu t'appelles ?", nl: 'Hoe heet jij?' } },
    ],
  },
  {
    id: 'tellen', title: 'Tellen', emoji: '⭐', color: '#2a9d8f', prompt: 'Welk plaatje is',
    words: [
      { fr: 'un', sound: 'un', nl: 'één', emoji: '⭐', accept: ['1', 'hein', 'un', 'une'] },
      { fr: 'deux', sound: 'deu', nl: 'twee', emoji: '⭐⭐', accept: ['2', 'de', 'deu'] },
      { fr: 'trois', sound: 'trwa', nl: 'drie', emoji: '⭐⭐⭐', accept: ['3', 'troi'] },
      { fr: 'quatre', sound: 'kat-ruh', nl: 'vier', emoji: '⭐⭐⭐⭐', accept: ['4', 'catre', 'katre'] },
    ],
    phrases: [
      { fr: 'Un, deux, trois !', sound: 'un deu trwa', nl: 'Eén, twee, drie!', emoji: '⭐⭐⭐' },
    ],
  },
  {
    id: 'kleuren', title: 'Kleuren', emoji: '🎨', color: '#e63946', prompt: 'Welk plaatje is',
    words: [
      { fr: 'rouge', sound: 'roezj', nl: 'rood', emoji: '🔴' },
      { fr: 'bleu', sound: 'bleu', nl: 'blauw', emoji: '🔵', accept: ['bleue', 'bleus'] },
      { fr: 'vert', sound: 'ver', nl: 'groen', emoji: '🟢', accept: ['verre', 'vers', 'ver', 'verte'] },
      { fr: 'jaune', sound: 'zjoon', nl: 'geel', emoji: '🟡', accept: ['jaunes'] },
    ],
    phrases: [
      { fr: 'Le ballon est rouge', sound: 'luh ba-lon è roezj', nl: 'De ballon is rood', emoji: '🎈' },
    ],
  },
  {
    id: 'tellen2', title: 'Tellen tot 10', emoji: '🔟', color: '#21867a', prompt: 'Welk plaatje is',
    words: [
      { fr: 'cinq', sound: 'senk', nl: 'vijf', emoji: '⭐⭐⭐⭐⭐', strict: ['cinq', '5'] },
      { fr: 'six', sound: 'sies', nl: 'zes', emoji: '⭐⭐⭐⭐⭐⭐', strict: ['six', '6', 'sis'] },
      { fr: 'sept', sound: 'set', nl: 'zeven', emoji: '⭐⭐⭐⭐⭐⭐⭐', accept: ['cet', 'cette', 'set'], strict: ['sept', '7', 'cet', 'cette', 'set'] },
      { fr: 'huit', sound: 'wiet', nl: 'acht', emoji: '⭐⭐⭐⭐⭐⭐⭐⭐', strict: ['huit', '8', 'huite'] },
      { fr: 'neuf', sound: 'neuf', nl: 'negen', emoji: '⭐⭐⭐⭐⭐⭐⭐⭐⭐', strict: ['neuf', '9', 'neuve'] },
      { fr: 'dix', sound: 'dies', nl: 'tien', emoji: '⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐', accept: ['dis'], strict: ['dix', '10', 'dis', 'disent'] },
    ],
    phrases: [
      { fr: 'Cinq, six, sept !', sound: 'senk sies set', nl: 'Vijf, zes, zeven!', emoji: '⭐⭐⭐⭐⭐⭐⭐' },
    ],
  },
  {
    id: 'kleuren2', title: 'Meer kleuren', emoji: '🖍️', color: '#7b2cbf', prompt: 'Welk plaatje is',
    words: [
      { fr: 'noir', sound: 'nwaar', nl: 'zwart', emoji: '⚫', accept: ['noire', 'noirs'] },
      { fr: 'blanc', sound: 'blan', nl: 'wit', emoji: '⚪', accept: ['blancs', 'blanche'] },
      { fr: 'orange', sound: 'o-ranzj', nl: 'oranje', emoji: '🟠', accept: ['oranges'] },
      { fr: 'violet', sound: 'vie-o-lè', nl: 'paars', emoji: '🟣', accept: ['violette', 'violets'] },
      { fr: 'marron', sound: 'ma-ron', nl: 'bruin', emoji: '🟤', accept: ['marrons'] },
    ],
    phrases: [
      { fr: "Non, c'est blanc !", sound: 'non sè blan', nl: 'Nee, het is wit!', emoji: '⚪', ask: { fr: "C'est noir ?", nl: 'Is het zwart?' } },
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
    phrases: [
      { fr: "C'est ma maman", sound: 'sè ma ma-man', nl: 'Dit is mijn mama', emoji: '👩', ask: { fr: "C'est qui ?", nl: 'Wie is dat?' } },
    ],
  },
  {
    id: 'familie2', title: 'Meer familie', emoji: '👵', color: '#9d6b77',
    words: [
      { fr: 'le frère', sound: 'luh frèr', nl: 'de broer', emoji: '👦', accept: ['frère', 'frères'] },
      { fr: 'la sœur', sound: 'la seur', nl: 'de zus', emoji: '👧', accept: ['sœur', 'soeur', 'sœurs'] },
      { fr: 'mamie', sound: 'ma-mie', nl: 'oma', emoji: '👵', accept: ['mamies', 'mami'] },
      { fr: 'papi', sound: 'pa-pie', nl: 'opa', emoji: '👴', accept: ['papy', 'papis'] },
      { fr: 'la famille', sound: 'la fa-miej', nl: 'de familie', emoji: '👨‍👩‍👧', accept: ['famille', 'familles'] },
    ],
    phrases: [
      { fr: "Non, c'est mamie !", sound: 'non sè ma-mie', nl: 'Nee, dat is oma!', emoji: '👵', ask: { fr: "C'est papi ?", nl: 'Is dat opa?' } },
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
    phrases: [
      { fr: "Non, c'est un chat !", sound: 'non sè-tun sja', nl: 'Nee, het is een kat!', emoji: '🐱', ask: { fr: "C'est un chien ?", nl: 'Is het een hond?' } },
      { fr: 'Le chat est noir', sound: 'luh sja è nwaar', nl: 'De kat is zwart', emoji: '🐱⚫' },
    ],
  },
  {
    id: 'boerderij', title: 'Boerderij', emoji: '🐷', color: '#8ecae6',
    words: [
      { fr: 'le cheval', sound: 'luh sjuh-val', nl: 'het paard', emoji: '🐴', accept: ['cheval'] },
      { fr: "l'oiseau", sound: 'lwa-zoo', nl: 'de vogel', gender: 'm', emoji: '🐦', accept: ['oiseau', 'les oiseaux', 'loiseau'] },
      { fr: 'le lapin', sound: 'luh la-pen', nl: 'het konijn', emoji: '🐰', accept: ['lapin'] },
      { fr: 'le cochon', sound: 'luh ko-sjon', nl: 'het varken', emoji: '🐷', accept: ['cochon'] },
    ],
    phrases: [
      { fr: 'Le lapin est blanc', sound: 'luh la-pen è blan', nl: 'Het konijn is wit', emoji: '🐰⚪' },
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
    phrases: [
      { fr: "J'ai deux mains", sound: 'zjee deu men', nl: 'Ik heb twee handen', emoji: '👐' },
    ],
  },
  {
    id: 'kleren', title: 'Kleren', emoji: '👗', color: '#b5179e', give: true,
    words: [
      { fr: 'le pantalon', sound: 'luh pan-ta-lon', nl: 'de broek', emoji: '👖', accept: ['pantalon', 'pantalons'] },
      { fr: 'la robe', sound: 'la rob', nl: 'de jurk', emoji: '👗', accept: ['robe', 'robes'] },
      { fr: 'le chapeau', sound: 'luh sja-poo', nl: 'de hoed', emoji: '🎩', accept: ['chapeau', 'chapeaux'] },
      { fr: 'la chaussure', sound: 'la sjoo-suur', nl: 'de schoen', emoji: '👟', accept: ['chaussure', 'chaussures'] },
    ],
    phrases: [
      { fr: 'Le chapeau est noir', sound: 'luh sja-poo è nwaar', nl: 'De hoed is zwart', emoji: '🎩' },
    ],
  },
  {
    id: 'eten', title: 'Eten', emoji: '🍎', color: '#90be6d', give: true,
    words: [
      { fr: 'la pomme', sound: 'la pom', nl: 'de appel', emoji: '🍎', accept: ['pomme', 'paume'] },
      { fr: 'la banane', sound: 'la ba-nan', nl: 'de banaan', emoji: '🍌', accept: ['banane'] },
      { fr: 'le pain', sound: 'luh pen', nl: 'het brood', emoji: '🍞', accept: ['pain', 'pin', 'pins'] },
      { fr: 'le lait', sound: 'luh lè', nl: 'de melk', emoji: '🥛', accept: ['lait', 'laid', 'lay'] },
    ],
    phrases: [
      { fr: "Oui, j'aime le lait !", sound: 'wie zjèm luh lè', nl: 'Ja, ik hou van melk!', emoji: '🥛👍', ask: { fr: 'Tu aimes le lait ?', nl: 'Hou je van melk?' } },
      { fr: "Non, je n'aime pas le pain", sound: 'non zjuh nèm pa luh pen', nl: 'Nee, ik hou niet van brood', emoji: '🍞👎', ask: { fr: 'Tu aimes le pain ?', nl: 'Hou je van brood?' } },
    ],
  },
  {
    id: 'lekker', title: 'Lekker!', emoji: '🍫', color: '#8d5524', give: true,
    words: [
      { fr: "l'eau", sound: 'loo', nl: 'het water', emoji: '💧', accept: ['eau', 'lo', 'au', 'oh'], gender: 'f' },
      { fr: 'le fromage', sound: 'luh fro-maazj', nl: 'de kaas', emoji: '🧀', accept: ['fromage', 'fromages'] },
      { fr: 'le chocolat', sound: 'luh sjo-ko-la', nl: 'de chocola', emoji: '🍫', accept: ['chocolat', 'chocolats'] },
      { fr: 'la glace', sound: 'la glas', nl: 'het ijsje', emoji: '🍦', accept: ['glace', 'glaces'] },
      { fr: 'le gâteau', sound: 'luh ga-too', nl: 'de taart', emoji: '🎂', accept: ['gâteau', 'gâteaux'] },
    ],
    phrases: [
      { fr: "Oui, j'aime le chocolat !", sound: 'wie zjèm luh sjo-ko-la', nl: 'Ja, ik hou van chocola!', emoji: '🍫👍', ask: { fr: 'Tu aimes le chocolat ?', nl: 'Hou je van chocola?' } },
      { fr: "Je n'aime pas le fromage", sound: 'zjuh nèm pa luh fro-maazj', nl: 'Ik hou niet van kaas', emoji: '🧀👎' },
    ],
  },
  {
    id: 'huis', title: 'Mijn huis', emoji: '🏠', color: '#bc6c25',
    words: [
      { fr: 'la maison', sound: 'la mè-zon', nl: 'het huis', emoji: '🏠', accept: ['maison', 'maisons'] },
      { fr: 'la porte', sound: 'la port', nl: 'de deur', emoji: '🚪', accept: ['porte', 'portes'] },
      { fr: 'le lit', sound: 'luh lie', nl: 'het bed', emoji: '🛏️', accept: ['lit', 'lits', 'lis'] },
      { fr: 'la chaise', sound: 'la sjèz', nl: 'de stoel', emoji: '🪑', accept: ['chaise', 'chaises'] },
      { fr: 'la clé', sound: 'la klee', nl: 'de sleutel', emoji: '🔑', accept: ['clé', 'clés', 'clef'] },
    ],
    phrases: [
      { fr: 'Le chat est sur le lit', sound: 'luh sja è suur luh lie', nl: 'De kat ligt op het bed', emoji: '🐱🛏️' },
    ],
  },
  {
    id: 'school', title: 'Op school', emoji: '🎒', color: '#3a86ff', give: true,
    words: [
      { fr: "l'école", sound: 'lee-kol', nl: 'de school', emoji: '🏫', accept: ['école', 'écoles'], gender: 'f' },
      { fr: 'le livre', sound: 'luh lie-vruh', nl: 'het boek', emoji: '📖', accept: ['livre', 'livres'] },
      { fr: 'le crayon', sound: 'luh krè-jon', nl: 'het potlood', emoji: '✏️', accept: ['crayon', 'crayons'] },
      { fr: 'le sac', sound: 'luh sak', nl: 'de tas', emoji: '🎒', accept: ['sac', 'sacs'] },
      { fr: 'les ciseaux', sound: 'lee sie-zoo', nl: 'de schaar', emoji: '✂️', accept: ['ciseaux', 'ciseau'] },
    ],
    phrases: [
      { fr: "Non, c'est un crayon !", sound: 'non sè-tun krè-jon', nl: 'Nee, het is een potlood!', emoji: '✏️', ask: { fr: "C'est un livre ?", nl: 'Is het een boek?' } },
    ],
  },
  {
    id: 'weer', title: 'Het weer', emoji: '🌈', color: '#0077b6',
    words: [
      { fr: 'le soleil', sound: 'luh so-lej', nl: 'de zon', emoji: '☀️', accept: ['soleil', 'soleils'] },
      { fr: 'la pluie', sound: 'la plwie', nl: 'de regen', emoji: '🌧️', accept: ['pluie', 'pluies'] },
      { fr: 'la neige', sound: 'la nèzj', nl: 'de sneeuw', emoji: '❄️', accept: ['neige', 'neiges'] },
      { fr: "l'arc-en-ciel", sound: 'lar-kan-sie-el', nl: 'de regenboog', gender: 'm', emoji: '🌈', accept: ['arc en ciel', 'arcs en ciel'] },
    ],
    phrases: [
      { fr: 'Il y a du soleil', sound: 'ie-lie-ja duu so-lej', nl: 'De zon schijnt', emoji: '☀️', ask: { fr: 'Quel temps fait-il ?', nl: 'Wat voor weer is het?' } },
    ],
  },
  {
    id: 'onderweg', title: 'Onderweg', emoji: '🚗', color: '#2d6a4f',
    words: [
      { fr: 'la voiture', sound: 'la vwa-tuur', nl: 'de auto', emoji: '🚗', accept: ['voiture', 'voitures'] },
      { fr: 'le vélo', sound: 'luh vee-loo', nl: 'de fiets', emoji: '🚲', accept: ['vélo', 'vélos'] },
      { fr: 'le train', sound: 'luh tren', nl: 'de trein', emoji: '🚂', accept: ['train', 'trains'] },
      { fr: "l'avion", sound: 'la-vjon', nl: 'het vliegtuig', gender: 'm', emoji: '✈️', accept: ['avion', 'avions'] },
    ],
    phrases: [
      { fr: "J'ai un vélo", sound: 'zjee un vee-loo', nl: 'Ik heb een fiets', emoji: '🚲' },
    ],
  },
  {
    id: 'doen', title: 'Wat doe ik?', emoji: '🏃', color: '#d62828', prompt: 'Welk plaatje is',
    words: [
      { fr: 'je mange', sound: 'zjuh manzj', nl: 'ik eet', emoji: '🍽️', strict: ['mange', 'manges', 'mangent'] },
      { fr: 'je joue', sound: 'zjuh zjoe', nl: 'ik speel', emoji: '⚽', strict: ['joue', 'joues', 'jouent'] },
      { fr: 'je cours', sound: 'zjuh koer', nl: 'ik ren', emoji: '🏃', accept: ['je cour'], strict: ['cours', 'court', 'cour'] },
      { fr: 'je dors', sound: 'zjuh dor', nl: 'ik slaap', emoji: '😴', strict: ['dors', 'dort', 'dore'] },
      { fr: 'je lis', sound: 'zjuh lie', nl: 'ik lees', emoji: '📖', strict: ['lis', 'lit', 'li'] },
      { fr: 'je chante', sound: 'zjuh sjant', nl: 'ik zing', emoji: '🎤', strict: ['chante', 'chantes', 'chantent'] },
    ],
    phrases: [
      { fr: 'Je mange une pomme', sound: 'zjuh manzj uun pom', nl: 'Ik eet een appel', emoji: '😋🍎' },
      { fr: 'Le chat dort', sound: 'luh sja dor', nl: 'De kat slaapt', emoji: '🐱💤' },
    ],
  },
  {
    id: 'ilya', title: 'Er is…', emoji: '👀', color: '#006d77', prompt: 'Welk plaatje is',
    words: [
      { fr: 'il y a un chat', sound: 'ie-lie-ja un sja', nl: 'er is een kat', emoji: '🐱', accept: ['il y a 1 chat'], strict: ['chat', 'chats', 'sha'] },
      { fr: 'il y a deux chiens', sound: 'ie-lie-ja deu sjie-en', nl: 'er zijn twee honden', emoji: '🐶🐶', accept: ['il y a 2 chiens'], strict: ['chien', 'chiens'] },
      { fr: 'il y a trois poissons', sound: 'ie-lie-ja trwa pwa-son', nl: 'er zijn drie vissen', emoji: '🐟🐟🐟', accept: ['il y a 3 poissons'], strict: ['poisson', 'poissons'] },
      { fr: 'il y a quatre lapins', sound: 'ie-lie-ja kat-ruh la-pen', nl: 'er zijn vier konijnen', emoji: '🐰🐰🐰🐰', accept: ['il y a 4 lapins'], strict: ['lapin', 'lapins'] },
    ],
    phrases: [
      { fr: 'Il y a une vache et un cheval', sound: 'ie-lie-ja uun vasj ee un sjuh-val', nl: 'Er is een koe en een paard', emoji: '🐮🐴' },
    ],
  },
];

// Worlds group the lessons, in the same order as LESSONS. A story opens when every lesson of its world is done.
const WORLDS = [
  {
    id: 'ikenjij', title: 'Ik en jij', emoji: '🙋', lessons: ['hallo', 'wie', 'tellen', 'kleuren', 'tellen2', 'kleuren2'],
    story: {
      title: 'Coco zegt hallo',
      lines: [
        { fr: "Bonjour ! Je m'appelle Coco.", sound: 'bon-zjoer zjuh ma-pel ko-ko', nl: 'Hallo! Ik heet Coco.', emoji: '🌞🐸' },
        { fr: 'Ça va ? Oui, ça va !', sound: 'sa va wie sa va', nl: 'Gaat het goed? Ja, het gaat goed!', emoji: '🙂' },
        { fr: 'Un, deux, trois ballons !', sound: 'un deu trwa ba-lon', nl: 'Eén, twee, drie ballonnen!', emoji: '🎈🎈🎈' },
        { fr: 'Un ballon est rouge.', sound: 'un ba-lon è roezj', nl: 'Eén ballon is rood.', emoji: '🎈' },
        { fr: 'Au revoir ! Bonne nuit !', sound: 'oo ruh-vwaar bon nwie', nl: 'Dag dag! Welterusten!', emoji: '👋🌙' },
      ],
      questions: [
        { nl: 'Hoeveel ballonnen ziet Coco?', fr: 'Un, deux, trois ballons !', sound: 'un deu trwa ba-lon', answer: '🎈🎈🎈', others: ['🎈', '🎈🎈'] },
        { nl: 'Welke kleur heeft die ene ballon?', fr: 'Un ballon est rouge.', sound: 'un ba-lon è roezj', answer: '🔴', others: ['🔵', '🟢'] },
        { nl: 'Is het aan het eind dag of nacht?', fr: 'Bonne nuit !', sound: 'bon nwie', answer: '🌙', others: ['☀️'] },
      ],
    },
  },
  {
    id: 'ommeheen', title: 'Om me heen', emoji: '🏡', lessons: ['familie', 'familie2', 'dieren', 'boerderij', 'lijf', 'kleren'],
    story: {
      title: 'De kat met de hoed',
      lines: [
        { fr: "C'est une famille.", sound: 'sè-tuun fa-miej', nl: 'Dit is een familie.', emoji: '👨‍👩‍👧' },
        { fr: 'Papa a un chien.', sound: 'pa-pa a un sjie-en', nl: 'Papa heeft een hond.', emoji: '👨🐶' },
        { fr: 'Maman a un chat.', sound: 'ma-man a un sja', nl: 'Mama heeft een kat.', emoji: '👩🐱' },
        { fr: 'Le chat est noir.', sound: 'luh sja è nwaar', nl: 'De kat is zwart.', emoji: '🐱⚫' },
        { fr: 'Le chat a un chapeau !', sound: 'luh sja a un sja-poo', nl: 'De kat heeft een hoed!', emoji: '🐱🎩' },
      ],
      questions: [
        { nl: 'Wie heeft de hond?', fr: 'Papa a un chien.', sound: 'pa-pa a un sjie-en', answer: '👨', others: ['👩', '👶'] },
        { nl: 'Welke kleur heeft de kat?', fr: 'Le chat est noir.', sound: 'luh sja è nwaar', answer: '⚫', others: ['⚪', '🟠'] },
        { nl: 'Wat heeft de kat?', fr: 'Le chat a un chapeau !', sound: 'luh sja a un sja-poo', answer: '🎩', others: ['👟', '👗'] },
      ],
    },
  },
  {
    id: 'mijndag', title: 'Mijn dag', emoji: '🌞', lessons: ['eten', 'lekker', 'huis', 'school', 'weer'],
    story: {
      title: 'Coco heeft honger',
      lines: [
        { fr: 'Il y a du soleil.', sound: 'ie-lie-ja duu so-lej', nl: 'De zon schijnt.', emoji: '☀️' },
        { fr: 'Coco est à la maison.', sound: 'ko-ko è a la mè-zon', nl: 'Coco is thuis.', emoji: '🐸🏠' },
        { fr: 'Il mange du pain.', sound: 'iel manzj duu pen', nl: 'Hij eet brood.', emoji: '🐸🍞' },
        { fr: "Il n'aime pas le lait.", sound: 'iel nèm pa luh lè', nl: 'Hij houdt niet van melk.', emoji: '🥛👎' },
        { fr: 'Il aime le chocolat !', sound: 'ie-lèm luh sjo-ko-la', nl: 'Hij houdt van chocola!', emoji: '🍫👍' },
      ],
      questions: [
        { nl: 'Waar is Coco?', fr: 'Coco est à la maison.', sound: 'ko-ko è a la mè-zon', answer: '🏠', others: ['🏫', '🚗'] },
        { nl: 'Wat vindt Coco niet lekker?', fr: "Il n'aime pas le lait.", sound: 'iel nèm pa luh lè', answer: '🥛', others: ['🍫', '🍞'] },
        { nl: 'Waar houdt Coco van?', fr: 'Il aime le chocolat !', sound: 'ie-lèm luh sjo-ko-la', answer: '🍫', others: ['🥛', '🧀'] },
      ],
    },
  },
  {
    id: 'doen', title: 'Doen', emoji: '🏃', lessons: ['onderweg', 'doen', 'ilya'],
    story: {
      title: 'Een drukke dag',
      lines: [
        { fr: "Je m'appelle Coco. Je joue avec le chien.", sound: 'zjuh ma-pel ko-ko zjuh zjoe a-vek luh sjie-en', nl: 'Ik heet Coco. Ik speel met de hond.', emoji: '⚽🐶' },
        { fr: 'Je cours dans la neige.', sound: 'zjuh koer dan la nèzj', nl: 'Ik ren in de sneeuw.', emoji: '🏃❄️' },
        { fr: 'Il y a deux chats dans la voiture !', sound: 'ie-lie-ja deu sja dan la vwa-tuur', nl: 'Er zijn twee katten in de auto!', emoji: '🐱🐱🚗' },
        { fr: 'Je lis un livre.', sound: 'zjuh lie un lie-vruh', nl: 'Ik lees een boek.', emoji: '📖' },
        { fr: 'Je dors. Bonne nuit !', sound: 'zjuh dor bon nwie', nl: 'Ik slaap. Welterusten!', emoji: '😴🌙' },
      ],
      questions: [
        { nl: 'Met wie speelt Coco?', fr: 'Je joue avec le chien.', sound: 'zjuh zjoe a-vek luh sjie-en', answer: '🐶', others: ['🐱', '🐰'] },
        { nl: 'Hoeveel katten zijn er in de auto?', fr: 'Il y a deux chats dans la voiture !', sound: 'ie-lie-ja deu sja dan la vwa-tuur', answer: '🐱🐱', others: ['🐱', '🐱🐱🐱'] },
        { nl: 'Wat doet Coco aan het eind?', fr: 'Je dors. Bonne nuit !', sound: 'zjuh dor bon nwie', answer: '😴', others: ['🏃', '📖'] },
      ],
    },
  },
];
