# Didactiek van Frans met Coco

Hoe de app kinderen van ongeveer 6 tot 10 jaar Frans leert, en waarom. Leg een nieuwe les of schermwijziging hiernaast.

## Uitgangspunten

- **Eerst horen, dan herkennen, dan zeggen, dan gebruiken.** Een kind hoeft een woord nooit meteen zelf te zeggen.
- **Kleine stapjes.** Een les heeft 4 tot 6 nieuwe woorden en duurt 5 tot 10 minuten.
- **Ophalen werkt beter dan opnieuw zien**, en gespreid herhalen werkt beter dan alles in een keer.
- **Mixen.** Oude woorden komen terug tussen de nieuwe, ook uit andere lessen.
- **Woorden in een zinnetje:** *un chat*, *c'est un chat*, *le chat est noir*.
- **Lidwoorden vanaf het begin.** Mannelijk (*le, un*) is paars met een driehoekje, vrouwelijk (*la, une*) is groen met een rondje.
  Er is dus altijd ook een vorm, voor wie kleuren slecht ziet.
- **Nooit straffen.** Fout betekent: het goede antwoord nog eens horen, en het woord komt vaker terug. Sterren gaan er nooit af.

## Een les

| Stap | Wat het kind doet |
| --- | --- |
| 1. Ontdekken | Plaatje, Nederlands, Frans en de uitspraakhulp, een woord tegelijk |
| 2. Herkennen | "Waar is…?" met eerst 2, dan 3, dan 4 plaatjes |
| 3. Zeggen | Nazeggen in de microfoon, of hardop en dan ✅ |
| 4. Gebruiken | Een zinnetje, vaak als antwoord op een vraag van Coco |
| 5. Afsluiten | Een mix van 3 nieuwe woorden en hooguit 3 oude |

## Herhalen

Elk woord heeft per kind een niveau van 0 (nieuw) tot 5.

| Niveau | 1 | 2 | 3 | 4 | 5 |
| --- | --- | --- | --- | --- | --- |
| Komt terug na | 0 dagen | 1 dag | 3 dagen | 7 dagen | 14 dagen |

- **Goed** is een niveau omhoog, maar alleen als het woord aan de beurt was. Tien keer achter elkaar oefenen is geen onthouden.
- **Fout** is terug naar niveau 1. Het woord komt 2 tot 3 vragen later terug, tot het twee keer achter elkaar goed gaat, met een
  maximum van 5 keer per ronde. Morgen is er weer een dag.
- **Moeilijkheid**: elk woord heeft per kind een score van 2,5 (makkelijk) tot 1,3 (lastig), zoals bij SM-2. Fout is 0,3 eraf, goed is
  0,1 erbij. Een lastig woord komt eerder terug: op niveau 5 na 7 of 8 dagen in plaats van 14.
- Alleen het eerste antwoord op een woord kan in een ronde een niveau verhogen; latere antwoorden tellen voor de reeks.
- **De microfoon telt nooit als fout.** Spraakherkenning verstaat kinderstemmen en korte woorden slecht. Alleen fouten bij herkennen
  en kiezen verlagen een niveau. Na hooguit twee pogingen volgt "Goed geprobeerd!", klinkt het woord nog een keer en gaat de les door.
  De app laat zien wat ze hoorde, zodat een ouder merkt of het aan de microfoon ligt.
- **Soepel beoordelen** is de standaard: de app vergelijkt klanken in plaats van letters (`matching.js`) en één passend alternatief is
  genoeg. Alleen een ander woord uit dezelfde les telt niet. Ouders kunnen het strenger zetten, of uit.
- **Herhalen met Coco** geeft 8 tot 12 beurten: eerst wat aan de beurt is met het lastigste voorop, aangevuld met de zwakste woorden.
  Niveau 1 is luisteren, vanaf niveau 2 komt zelf zeggen erbij en vanaf niveau 3 lezen.

## Spelletjes

| Spel | Wat het kind doet | Telt mee |
| --- | --- | --- |
| Ballonnen | De ballon prikken met het woord dat klinkt; vanaf niveau 3 staat het Franse woord erin | Ja |
| Coco voeren | Het juiste ding naar Coco slepen, of erop tikken | Ja |
| Snel-snel | Ja of nee: klopt dit plaatje? | Alleen een fout, want goed gokken is de helft van de keren raak |
| Memory | Frans woord bij plaatje | Nee, een misser gaat over plaatsen onthouden, niet over Frans |

Geen enkel spel heeft een klok. Een lastig woord is een **schatje**: drie keer achter elkaar goed en het wordt een sticker in het stickerboek.
Een sticker raakt een kind nooit kwijt. Ouders zien onder ⚙️ per kind de lastigste woorden.

## Sterren en volgorde

- 1 ster: les gedaan. 2 sterren: alle woorden minstens niveau 2. 3 sterren: alle woorden minstens niveau 3.
- Drie sterren kan dus niet op een dag. Dat is de bedoeling.
- Alle lessen en verhalen zijn open. De volgorde is een advies: de eerstvolgende les heeft het label "Volgende".
  Ouders kunnen bij ⚙️ kiezen voor lessen op volgorde vrijspelen; dan gaat een les open als de vorige gedaan is.
- De app telt oefendagen, maar geen reeks die kan breken.

## Werelden

De lessen staan in werelden, zie `WORLDS` in `lessons.js`. Een wereld kan eindigen met een Coco-verhaal: vijf zinnen met woorden uit
die wereld en eerdere werelden, en daarna drie vragen. De vraag is Nederlands, het antwoord een plaatje, en daarna klinkt de Franse zin nog eens.

## Profielen en privacy

Elk kind heeft een naam en een dier. Alles staat alleen op het apparaat (localStorage), zonder account of server.
De oude voortgang (`cursus-frans-v1`) blijft staan en is bij elk nieuw profiel over te nemen, want vroeger deelden kinderen een set sterren.

## Bewuste keuzes

- **Geen dagen van de week.** Daar bestaat geen plaatje van dat een kind herkent.
- **Een gepubliceerde les krijgt geen extra woorden**, anders zeggen de sterren iets over woorden die het kind nooit zag. Maak een nieuwe les.
- **De Franse tekst is de sleutel van de voortgang.** Een woord anders schrijven wist dus wat een kind ervan wist.
