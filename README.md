# Frans met Coco 🐸

Een app voor Nederlandstalige kinderen vanaf ongeveer 4 jaar die Frans leren door te luisteren en na te zeggen.
Je hoeft er niet voor te kunnen lezen: alles werkt met plaatjes en gesproken uitleg.

## Lessen

Elke les heeft 4 woorden en duurt ongeveer 3 minuten:

1. **Kennismaken**: je ziet een plaatje, hoort het Nederlandse woord en daarna het Franse.
   Onder het Franse woord staat de uitspraak in Nederlandse klanken (*bonjour*: bon-zjoer).
2. **Zeg het na**: het kind zegt het woord in de microfoon. Bij een uitspraak die er een beetje op lijkt, telt het al als goed.
   Na 3 pogingen gaat de les toch verder, zodat een kind nooit vastloopt.
3. **Luister en kies**: het kind hoort het Franse woord en tikt op het juiste plaatje.

Aan het eind krijgt het kind 1 tot 3 sterren. De sterren worden op het apparaat zelf bewaard (localStorage).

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

Dit opent de echte app in Chrome zonder venster en controleert op elke schermmaat of alle plaatjes (1 tot en met 10 sterren
en elk woord uit `lessons.js`) binnen hun kaart passen. Daarna speelt de test na wat er met de microfoon mis kan gaan (geen antwoord,
geweigerd, stilte, geen internet) en controleert dat een kind altijd verder kan. Draai de test na elke wijziging.
Staat Chrome op een andere plek, geef die dan mee met `CHROME=/pad/naar/chrome`.

## Techniek

- `lessons.js`: de inhoud van de lessen (woorden, plaatjes en toegestane varianten bij herkenning).
- `app.js`: de schermen, spraak (Web Speech API) en de soepele controle van de uitspraak.
- Spraak gaat via de stemmen van de browser zelf. De spraakherkenning van Chrome stuurt het geluid naar Google.
