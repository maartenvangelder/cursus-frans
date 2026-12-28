# Frans met Coco 🐸

Een app voor Nederlandstalige kinderen van ongeveer 6 tot 10 jaar die Frans leren: horen, herkennen, zeggen en gebruiken.
Bijna alles werkt met plaatjes en gesproken uitleg; alleen bij woorden die een kind al goed kent, komt er lezen bij.

## Hoe het werkt

- **Lessen** van 4 tot 6 woorden, in werelden. Elke les loopt van ontdekken naar herkennen, zeggen, een zinnetje en een mix met oude woorden.
- **Herhalen met Coco**: korte spelletjes met woorden die terugkomen na 0, 1, 3, 7 en 14 dagen. Lastige woorden komen vaker
  terug en leveren een sticker op.
- **Spelers**: elk kind een eigen naam, dier en voortgang, alleen op het apparaat zelf (localStorage).
- **Microfoon**: een uitspraak die er een beetje op lijkt, telt al. Een kind loopt nooit vast.

De uitleg en de regels voor nieuwe lessen staan in [docs/didactiek.md](docs/didactiek.md).

## Starten

Het zijn gewone bestanden, er is geen build nodig. De microfoon werkt alleen via `https://` of `localhost`:

```sh
python3 -m http.server 8000
# open daarna http://localhost:8000 in Chrome
```

## Testen

```sh
node tests/run.js
```

Dit draait vier tests tegelijk (een los: `node tests/run.js flow`):

- `logica`: herhalen, sterren, spelers, het overnemen van oude voortgang, en wat telt als goed uitgesproken.
- `layout`: elk scherm op acht schermmaten: past alles, zijn knoppen minstens 44 px, en klopt de inhoud van `lessons.js`.
- `speech`: alles wat er met de microfoon mis kan gaan, en de keuze van de stem.
- `flow`: speelt elke les, een herhaalronde en elk verhaal van begin tot eind.

Draai de tests na elke wijziging. Staat Chrome op een andere plek, geef die dan mee met `CHROME=/pad/naar/chrome`.
Verander je een bestand, verhoog dan `?v=` in `index.html` en `sw.js`, zodat browsers niet oud en nieuw mengen.

## Lichtstoet

In [lichtstoet/](lichtstoet/) staat een los puzzelspel dat met deze repo meelift naar GitHub Pages:
<https://maartenvangelder.github.io/cursus-frans/lichtstoet/>. Het deelt geen code of voortgang met de Franse app.
De tests draai je met `node --test lichtstoet/tests/sim.test.js`.

## Twee Oevers

In [twee-oevers/](twee-oevers/) staat een stedenbouwspel voor twee spelers op twee apparaten, met een eigen
[README](twee-oevers/README.md). Het deelt geen code of voortgang met de Franse app.
De tests draai je met `node --test twee-oevers/tests/sim.test.js`.

## Techniek

- `lessons.js`: de inhoud: woorden, zinnetjes, werelden en verhalen.
- `matching.js`: beoordeelt of de uitspraak goed genoeg klinkt.
- `progress.js`: niveaus, planning, sterren en spelers, zonder scherm of geluid.
- `app.js`: de schermen, spraak (Web Speech API) en de soepele controle van de uitspraak.
- Spraak gaat via de stemmen van de browser zelf. De spraakherkenning van Chrome stuurt het geluid naar Google.
