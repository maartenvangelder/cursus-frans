# Lichtstoet

Een eigen puzzelspel waarin je een stoet papieren lampionnetjes veilig door een Hollandse nacht naar huis loodst.
Zeven levels, zeven taken, geen installatie en geen externe pakketten.

**Spelen:** open `index.html` in een browser.

**Testen:** `node --test tests/` speelt elk level automatisch uit en controleert zo dat het haalbaar is.

| Bestand | Inhoud |
| --- | --- |
| `src/levels.js` | Levels: vormen, voorraad, uitleg en een testoplossing |
| `src/sim.js` | Spelregels, zonder beeld en volledig voorspelbaar (daardoor kan terugspoelen) |
| `src/terrain.js` | Landschap tekenen, graven en planken |
| `src/render.js` | Achtergrond, figuren, licht en deeltjes |
| `src/audio.js` | Muziek en geluid, live opgewekt |
| `src/main.js` | Bediening, schermen en spellus |
