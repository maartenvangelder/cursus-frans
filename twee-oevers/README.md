# Twee Oevers

Een stedenbouwspel voor twee spelers op twee apparaten. Ieder bouwt aan een eigen oever van een Nederlandse rivier.
Het noorden heeft vruchtbare grond, het zuiden veel wind, en de grote bouwwerken betaal je samen.

Geen build nodig: `python3 -m http.server 8000` in de hoofdmap en open `http://localhost:8000/twee-oevers/`.
Testen: `node --test twee-oevers/tests/sim.test.js`. Vijf kaarten worden daarin automatisch uitgespeeld.

## Bestanden

- `src/world.js`: het landschap. Een nieuw land begint hier.
- `src/sim.js`: alle regels, zonder scherm of netwerk. Elke opdracht wordt hier gecontroleerd.
- `src/net.js`: de verbinding tussen de apparaten.
- `src/models.js` en `src/scene.js`: de 3D-gebouwen en de weergave.
- `src/main.js`: schermen, bediening en opslaan.
- `vendor/`: Three.js 0.185.0 (MIT), ongewijzigd uit het npm-pakket `three`.

## Samen spelen

Er is geen spelserver. Wie het spel start, rekent alles uit en stuurt elke seconde de stand naar de ander (WebRTC).
De ander stuurt alleen opdrachten; bij welke oever die horen, bepaalt de verbinding en niet het bericht.
De spelers wisselen zelf een uitnodiging en een antwoord uit. Een STUN-server van Cloudflare helpt de apparaten elkaar te vinden
en ziet daarbij hun IP-adres. Er is geen doorgeefserver (TURN), dus op sommige mobiele of bedrijfsnetwerken lukt verbinden niet.
Het spel wordt bewaard op het apparaat van wie het startte.

Verander je iets aan de regels of de opgeslagen stand, verhoog dan `VERSION` in `src/sim.js`. Verhoog `?v=` in `index.html` na elke wijziging.
