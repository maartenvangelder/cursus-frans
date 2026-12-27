# Lichtstoet

Een eigen puzzelspel waarin je een stoet papieren lampionnetjes veilig door een Hollandse nacht naar huis loodst.
57 levels in zes hoofdstukken, zeven taken, geen installatie en geen externe pakketten.

**Spelen:** open `index.html` in een browser.

**Testen:** `node --test tests/` speelt elk level automatisch uit en controleert zo dat het haalbaar is.

| Bestand | Inhoud |
| --- | --- |
| `src/levels.js` | De eerste zeven levels, met de hand getekend, met voorraad, uitleg en een testoplossing |
| `src/levels-more.js` | Nog vijftig levels, elk beschreven als een route van hindernissen |
| `src/compose.js` | Maakt van zo'n route een landschap, een voorraad en een testoplossing |
| `src/sim.js` | Spelregels, zonder beeld en volledig voorspelbaar (daardoor kan terugspoelen) |
| `src/terrain.js` | Landschap tekenen, graven en planken |
| `src/render.js` | Achtergrond, figuren, licht en deeltjes |
| `src/audio.js` | Muziek en geluid, live opgewekt |
| `src/main.js` | Bediening, schermen en spellus |

Zet nieuwe levels altijd achteraan, want de voortgang wordt per levelnummer bewaard. Verander je een bestand, verhoog dan `?v=` in `index.html`.
