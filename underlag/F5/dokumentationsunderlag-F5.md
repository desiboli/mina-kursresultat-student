# Dokumentationsunderlag: F5

Underlaget bygger på koden, testkörningarna och kontrollerna i appen 2026-12-13. Alla tider är svensk tid. Alla loggar i `underlag/F5/` är genomsökta efter token (`eyJ…`), `Bearer` och testlösenordet. Det blev 0 träffar, så inget behövde maskeras. **[KOMPLETTERA]** markerar det jag själv behöver fylla i.

## 1. Problembeskrivning

**F5 (Hög):** Deltagare 03 kan inte öppna sitt kursresultat. Översikten visar Gräva guld, betyget G och publiceringsdatumet 12 november 2026. När studenten klickar på kortet blir hela sidan tom. Det gäller också sidhuvudet med **Logga ut**. Konsolen visar `RangeError: Invalid time value`.

## 2. Reproduktionssteg

Starta appen med `docker-compose up --build -d --wait`. Alla konton har lösenordet som står i `README.md`.

1. Logga in som `deltagare03@example.test` på <http://localhost:5173>.
2. Klicka på kortet **Gräva guld**. Adressen blir `/resultat/resultat-03`.
3. Öppna utvecklarverktygen. Titta i konsolen och på anropet `GET /api/results/resultat-03` i nätverksvyn.

*Observerat av mig (`REDOVISNING.md`, avsnitt 1.3):* Sidan blev tom, och konsolen visade `RangeError: Invalid time value`. Detaljanropet gav 200 med `"publishedOn": "okänt"`, medan översikten gav `"2026-11-12"`. **[KOMPLETTERA: datum och kodläge för min observation.]**

*Kontrollerat av AI:* AI reproducerade inte felet i webbläsaren före ändringen. AI visade felet på två andra sätt:
- Datumformateringen från `frontend/src/results.tsx:5–8` kördes i Node. `"okänt"`, `""` och `undefined` gav `RangeError: Invalid time value`. `"2026-11-12"` gav "12 november 2026".
- Regressionstestet misslyckades på `resultat-03`, se avsnitt 7.

## 3. Grundorsak

Radnumren gäller `api/src/results.ts` på `0866f82`. Koden var oförändrad sedan `13e5d53`.

- **Två fält för samma datum.** Resultatet för deltagare 03 hade både `publishedOn: '2026-11-12'` och `detailPublishedOn: 'okänt'` (rad 34–35).
- **Detaljanropet valde det ogiltiga fältet.** `getResult` returnerade `publishedOn: detailPublishedOn ?? publishedOn` (rad 68). Översikten (`listResultsFor`, rad 59–60) använde bara `publishedOn`. Därför fick samma resultat olika datum i översikten och detaljvyn.
- **Frontenden klarar inte ett ogiltigt datum.** `dateFormat.format(new Date(date))` (`frontend/src/results.tsx:8`) kastar `RangeError`. Appen saknar en felgräns (error boundary), så felet stänger hela appen. Det här gör felet värre men orsakar det inte, och det är inte ändrat. Se avsnitt 12.
- **Inget test fångade felet.** Frontendtestet använder bara giltiga datum (`frontend/checks/detail.test.jsx:21–22`). API-testerna kontrollerade inte datumet.

## 4. Konsekvens och prioritering

- **Vem påverkas:** Bland testkontona bara deltagare 03, eftersom det är det enda resultatet med `detailPublishedOn`. Felet uppstår varje gång. Studenten kan inte läsa betyget eller återkopplingen och kan inte logga ut via knappen.
- **Allvar enligt `REDOVISNING.md`:** Hög. I avsnittet om F2 bedömer jag F2 som allvarligare än F5, eftersom en tom sida syns medan ett felaktigt betyg inte gör det.
- **[KOMPLETTERA: min motivering till varför F5 åtgärdades i den här ordningen.]**

## 5. Vald lösning

Lösningen är att ta bort `detailPublishedOn` helt, ur typen, datan och `getResult`, så att båda anropen använder `publishedOn`. AI föreslog den som alternativ B, och jag godkände den.

Alternativ som AI beskrev:

| | Lösning | Varför AI inte rekommenderade den |
|---|---|---|
| A | Ta bara bort värdet på rad 35 | Fältet och `??` blir kvar, så felet kan komma tillbaka utan att `tsc` märker det |
| C | Låt `PublishedDate` visa till exempel "Datum saknas" vid ogiltigt datum | Döljer grundorsaken. Studenten ser fortfarande fel datum. Kräver ett beslut om vilken text som ska visas |
| D | Felgräns i `main.tsx` | Löser inte F5, eftersom resultatet fortfarande inte visas |
| E | Kontrollera datumet i `getResult` och använd `publishedOn` om `detailPublishedOn` är ogiltigt | Mer kod, och två källor för samma uppgift |

AI angav en risk: inget i koden eller dokumentationen förklarar varför `detailPublishedOn` finns. Lösningen bygger på antagandet att fältet är ett fel.

**[KOMPLETTERA: varför jag valde lösning B.]**

## 6. Ändrade filer och funktioner

| Fil | Ändring |
|---|---|
| `api/src/results.ts`, typen `CourseResult` | Fältet `detailPublishedOn?: string` är borttaget |
| `api/src/results.ts`, datan för `resultat-03` | `detailPublishedOn: 'okänt'` är borttaget |
| `api/src/results.ts`, `getResult` | `detailPublishedOn ?? publishedOn` är ersatt med `publishedOn`. Kontrollen av ägaren är oförändrad |
| `api/checks/results.test.js`, tabellen `results` | Förväntade datum (`publishedOn`) är tillagda för de fem resultaten |
| `api/checks/results.test.js`, `isCalendarDate` (rad 90) | Ny hjälpfunktion: kontrollerar formen `ÅÅÅÅ-MM-DD` och att datumet är ett verkligt kalenderdatum |
| `api/checks/results.test.js`, gruppen F5 (rad 96) | 15 nya testfall, 3 per resultat: rätt datum, giltigt datum, och samma datum som i översikten. Översikten ska dessutom svara 200 |
| `REDOVISNING.md`, rad 117 | Orsaken är beskriven i dåtid med en hänvisning till `0866f82` |

Produktionskoden har 2 rader borttagna och 2 ändrade. Frontenden är inte ändrad. Diffen innehåller inga orelaterade ändringar.

## 7. Verifiering före ändring (RED)

**Baslinje på `efcca10`, kl. 20:53, innan testet lades till:**

| Kommando | Tester | Godkända | Misslyckade |
|---|---|---|---|
| `docker-compose run --rm --build api-checks` | 90 | 90 | 0 |
| `docker-compose run --rm --build frontend-checks` | 4 | 4 | 0 |

**RED med det nya testet och oförändrad produktionskod:**

| Tid | Kommando | Tester | Godkända | Misslyckade |
|---|---|---|---|---|
| 20:53 | `docker-compose run --rm --build api-checks` | 105 | 102 | 3 |
| 20:59, två gånger | `docker-compose run --rm --build api-checks sh -c 'npm run build && node --test checks/results.test.js'` | 88 | 85 | 3 |

Alla 3 misslyckade testfall gällde `resultat-03`:

```
✖ deltagare-03 och resultat-03: publiceringsdatumet är 2026-11-12
  + 'okänt'
  - '2026-11-12'
✖ deltagare-03 och resultat-03: publiceringsdatumet är ett giltigt datum
  publiceringsdatumet ska vara ett datum på formen ÅÅÅÅ-MM-DD, inte "okänt"
✖ deltagare-03 och resultat-03: samma publiceringsdatum som i översikten
  + 'okänt'
  - '2026-11-12'
```

**Kontroll av att testet misslyckas av rätt skäl:**
- `tsc` gav inga fel, och inget testfall avbröts eller hoppades över.
- De 12 testfallen för de andra fyra resultaten gick igenom.
- I en kopia av `api/` där bara rad 35 var borttagen gick alla 88 testfall igenom (`kontroll-utan-okant-2026-12-13.log`).

**En logg som behöver förklaras.** `red-api-tester-hela-sviten-2026-12-13.log`, från kl. 21:00, visar 117 tester med 9 misslyckade. 6 av dem hör till F4, som var under arbete och ännu inte commitat. De 3 andra är samma testfall för F5 som ovan. Jag valde att behålla loggen i underlaget.

## 8. Verifiering efter ändring (GREEN)

F4 commitades kl. 21:22 och 21:26 (`615b8b8`, `0866f82`), och åtgärden gjordes ovanpå `0866f82`.

| Tid | Kommando | Tester | Godkända | Misslyckade |
|---|---|---|---|---|
| 21:40 | Bara testfilen, kommando som i avsnitt 7 | 88 | 88 | 0 |
| 21:40 | `docker-compose run --rm --build api-checks` | 119 | 119 | 0 |
| 21:40 | `docker-compose run --rm --build frontend-checks` | 4 | 4 | 0 |

Efter kodgranskningen lades `assert.equal(overview.status, 200)` till i testfall 3 (rad 117). Förväntningarna på datumet ändrades inte. Körningen kl. 21:51 gav samma siffror som ovan. Samma testfil mot `results.ts` från `0866f82` gav 85 godkända och samma 3 misslyckade (`kontroll-red-efter-granskning-2026-12-13.log`).

## 9. Regressionstestning

Utgångsläget är `0866f82` utan ändringen, exporterat med `git archive` och kört med samma testmål i Docker. Slutkörningen gjordes kl. 21:53.

| Del | Utgångsläge `0866f82` | Efter ändringen |
|---|---|---|
| API | 104 godkända, 0 misslyckade, 0 överhoppade | 119 godkända, 0 misslyckade, 0 överhoppade |
| Frontend | 4 godkända, 0 misslyckade, 0 överhoppade | 4 godkända, 0 misslyckade, 0 överhoppade |

- Alla 104 testfall från utgångsläget finns kvar och går igenom. Det gäller F1, F3, F4, F8 och "Oförändrat beteende".
- Det enda nya är de 15 testfallen för F5.
- Ändringen har inte infört några nya fel.

## 10. Manuell verifiering

**Min egen kontroll:** Min skärmbild från kl. 21:57, `02-04-detalj-och-svar-deltagare03.png`, visar följande:
- Adressen `/resultat/resultat-03`.
- Detaljvyn med Gräva guld, betyget G, publicerat 12 november 2026 och återkopplingen.
- "Deltagare 03" och **Logga ut** i sidhuvudet.
- Fliken Response för `resultat-03` med `"publishedOn": "2026-11-12"`.

**[KOMPLETTERA: webbläsare och version, kontrollen av konsolen, översikten, `resultat-02` med 404, deltagare 05, skärmbildernas filnamn och eventuella avvikelser.]**

**Kompletterande kontroll gjord av AI kl. 21:42** med Chromium via Playwright:
- **Förutsättningar:**
  - `HEAD` var `0866f82`, och ändringen var inte commitad.
  - Appen var ombyggd med `docker-compose up --build -d --wait`, och alla tre tjänsterna var `healthy`.
  - `dist/results.js` i API-containern innehöll inte `detailPublishedOn`.
- **Deltagare 03:**
  - Översikten och detaljvyn visade Gräva guld, G och 12 november 2026. Detaljvyn visade också återkopplingen.
  - `<time dateTime="2026-11-12">`.
  - **Logga ut** fanns kvar.
- **Nätverk och konsol:**
  - `GET /api/results` och `GET /api/results/resultat-03` gav 200.
  - Konsolen visade 0 fel och 0 varningar.
- **Omladdning:** Detaljvyn visades igen när sidan laddades om på `/resultat/resultat-03`.
- **Utloggning:** Inloggningssidan visades, och ingen användare fanns kvar i `sessionStorage`.
- **AI:s skärmbilder:** `ai-01-oversikt-deltagare03.png` och `ai-02-detalj-deltagare03.png`.

Deltagare 01, 02, 04 och 05 kontrollerades inte i webbläsaren efter ändringen.

## 11. AI:s bidrag

AI-assistenten var Claude Code. Jag gav varje steg för sig och godkände det innan nästa steg började.

- **Analys och plan:** AI gjorde följande:
  - Analyserade F5 i koden.
  - Prövade datumformateringen i Node.
  - Skrev testplanen.
- **Test och åtgärd:** AI gjorde följande:
  - Skrev regressionstestet.
  - Körde baslinjen och RED-körningen och kontrollerade felorsaken.
  - Föreslog lösningen och alternativen.
  - Genomförde lösning B.
- **Granskning och verifiering:** AI gjorde följande:
  - Körde GREEN-körningen, utgångsläget och slutkörningen.
  - Gjorde kodgranskningen och slutgranskningen.
  - Gjorde kontrollen i webbläsaren i avsnitt 10.
  - Skrev instruktionen för manuell verifiering och det här underlaget.
  - Kopierade min skärmbild till `underlag/F5/`.
- **Mina beslut som AI frågade efter:**
  - Efter kodgranskningen valde jag förbättring 1 (`REDOVISNING.md:117`) och förbättring 2 (statusen i testfall 3).
  - Jag valde bort förbättring 3, en tålig frontend.
- **Fel som AI gjorde:**
  - AI tog bort mappen `.playwright-mcp/` efter kontrollen i webbläsaren utan att först se efter vad den innehöll. Mappen innehöll också filer från tidigare kontroller samma dag. Git följde inte filerna, och de gick inte att återställa. Filerna innehöll 0 token.
  - Körningen av hela sviten kl. 21:00 innehöll tester för F4 som var under arbete. AI upptäckte det och bedömde F5 med körningen av bara testfilen, men loggen ligger kvar, se avsnitt 7.
- **[KOMPLETTERA: hur jag granskade AI:s förslag och ändringar, och vilka andra beslut som var mina.]**

## 12. Kvarvarande risker

1. **Frontenden kraschar fortfarande vid ett ogiltigt datum** och saknar en felgräns (`frontend/src/results.tsx:8`, `frontend/src/main.tsx`). Ett ogiltigt `publishedOn` skulle nu stänga också översikten. Inget test täcker det.
2. **Datumet visas en dag för tidigt väster om UTC.** Med `TZ=America/New_York` blir `2026-11-12` "11 november 2026". Problemet fanns före ändringen.
3. **Testets täckning är begränsad.** Testet prövar API:t, inte att vyn visar datumet. Det täcker bara de fem resultaten i testets tabell.
4. **Dokumentationen är inte färdig:**
   - "Åtgärdat?" för F5 i `REDOVISNING.md` saknar fortfarande svar.
   - Åtgärden saknas i avsnitt 2.3.
   - Rad 116 säger "två delar", men punkten har tre.
   - Kommentaren i `frontend/checks/detail.test.jsx:21–22` nämner F5 som orsak till att testet använder ett giltigt datum.
5. **Inget är commitat.** `api/src/results.ts`, `api/checks/results.test.js` och `REDOVISNING.md` är ändrade men inte commitade, och Git följer inte `underlag/F5/`. Kontrollera med `git status` innan zip-filen skapas.
