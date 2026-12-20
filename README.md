# Elektroschema

Een webapp om schema's van een Belgische huishoudelijke elektrische installatie te maken, met de symbolen uit AREI Boek 1 (tabel 2.23).

Open `index.html` in Chrome of Edge. Er is geen installatie, account of server nodig.

## De drie schema's

- **Eendraadschema**: voeg kringen en differentieels toe en klik of sleep symbolen op een kring. Letters en nummers komen er vanzelf bij. De stijl volgt de gangbare Belgische schema's: teksten langs de leiding, de voeding onderaan en vaste toestellen recht boven hun kring. Een kring kan meerdere kabelstukken hebben. Een omvormer toont elke string met zijn panelen. Een hoofdschakelaar komt tussen een differentieel en alles wat erachter zit.
- **Situatieschema**: teken muren of laad een grondplan (JPG of PNG) en plaats de symbolen. Contactdozen, deuren en ramen klikken vast aan getekende muren. Een nieuw symbool op het plan komt ook in het eendraadschema.
- **Kastschema**: de differentieels, hoofdschakelaars en automaten uit het eendraadschema staan op rails. Versleep ze naar hun plaats. De kleur toont de soort kring, bijvoorbeeld verlichting of contactdozen.

## Bewaren en afdrukken

- Het project wordt automatisch bewaard in deze browser. Gebruik **Opslaan** voor een eigen bestand (`.json`) en **Openen** om het terug te laden.
- **Afdrukken / PDF** maakt alle bladen met legende en titelblok. Kies A4 of A3 bij **Gegevens en aansluiting**. Een groot eendraadschema wordt tussen twee kringen gesplitst over meerdere bladen, met verwijzingen naar het vorige en volgende blad. Je kunt het aantal bladen ook zelf kiezen.

## Toetsen

| Toets | Actie |
| --- | --- |
| Ctrl+Z / Ctrl+Y | Ongedaan maken / opnieuw |
| Ctrl+S | Opslaan als bestand |
| R | Symbool op het plan draaien |
| Delete | Verwijderen |
| Alt tijdens plaatsen | Niet vastklikken |
| Shift tijdens muur tekenen | Vrije hoek |

## Controle

De app controleert een aantal regels uit AREI Boek 1 (uitgave 2025), zoals kabeldoorsnede en automaat, het aantal contactdozen per kring en de differentieels. Niet alle regels worden gecontroleerd. Het erkend organisme beslist bij de keuring.

## Beperkingen

- Een verdeelbord per project, geen onderborden.
- Een grondplan in PDF moet je eerst omzetten naar JPG of PNG.

## Bestanden

| Bestand | Inhoud |
| --- | --- |
| `js/symbols.js` | De symbolen |
| `js/model.js` | Gegevens, nummering en controles |
| `js/draw.js` | Het tekenen van de schema's en de afdruk |
| `js/app.js` | De bediening |
