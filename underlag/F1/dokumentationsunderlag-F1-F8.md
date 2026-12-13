# Dokumentationsunderlag: F1 och F8

Underlaget bygger på koden, testplanen och loggarna i `underlag/F1/` och på kontroller som gjordes 2026-12-12 och 2026-12-13. **[KOMPLETTERA]** markerar det jag själv behöver fylla i.

## 1. Problembeskrivning

- **F1 (Kritisk):** En inloggad student kan läsa andra studenters kursresultat, betyg och återkoppling genom att ändra id:t i adressen.
- **F8 (Medel):** Ett resultat som inte finns ger en tom sida, och API:t svarar `200` i stället för `404`.

F1 och F8 är två fynd. Båda sitter i routen `GET /api/results/:id` och åtgärdades med samma ändring.

## 2. Reproduktionssteg

Starta appen med `docker-compose up --build -d --wait` och öppna <http://localhost:5173>. Alla konton har lösenordet `Kursdemo2026!`.

**F1:**

1. Logga in som `deltagare01@example.test`.
2. Klicka på **Gräva guld**. Adressen blir `/resultat/resultat-01`.
3. Ändra adressen till `/resultat/resultat-02`.

*Observerat 2026-12-12 på commit `13e5d53`:* Sidan visade deltagare 02:s resultat, med betyget G och "Du fick bort grus och ljus sand …". Sidhuvudet visade fortfarande Deltagare 01. `GET /api/results/resultat-02` gav `200`. Det syns i bild `03-deltagare01-ser-resultat-02.png`.

**F8:**

1. Logga in och gå till `/resultat/resultat-99`.

*Observerat:* Sidan blev tom, och sidhuvudet försvann. Konsolen visade `RangeError: Invalid time value`, och API:t svarade `200` med `{"message":"Resultatet finns inte."}`.

## 3. Grundorsak

Radnumren gäller commit `13e5d53`.

- **F1:** Routen anropar `getResult(c.req.param('id'))` utan den inloggade studentens id (`api/src/server.ts:27`). `getResult` söker bara på id (`api/src/results.ts:63–64`). Översikten har kontrollen: `listResultsFor` filtrerar på `ownerId` (`api/src/results.ts:58`).
- **F8:** Routen svarar `c.json({ message })` utan statuskod, och då blir statusen `200` (`api/src/server.ts:28`).
  - Frontenden kastar bara ett fel när svaret inte är ok (`frontend/src/api.ts:21`). Därför visas meddelandet som om det vore ett resultat.
  - Datumformateringen kraschar sedan, eftersom svaret saknar datum (`frontend/src/results.tsx:8`).

## 4. Konsekvens och prioritering

| Fynd | Allvar | Konsekvens enligt avsnitt 1.3 och bilaga A |
|---|---|---|
| F1 | Kritisk | Alla inloggade studenter kan läsa varandras betyg och återkoppling, som är personuppgifter. Det bryter mot grundkravet att varje student bara ser sina egna uppgifter. |
| F8 | Medel | Studenten får en tom sida utan väg tillbaka. Inga uppgifter läcker. |

**Samband:** någon annans resultat måste ge samma svar som ett resultat som inte finns. Annars går det att ta reda på vilka id:n som finns. F1 går alltså inte att åtgärda helt utan att också åtgärda F8.

**[KOMPLETTERA: min prioriteringsordning och motivering, avsnitt 2.1.]**

## 5. Vald lösning

- **Så fungerar den:**
  - `getResult` söker på både id och ägare.
  - Routen skickar med den inloggade studentens id och svarar `404` när inget resultat hittas.
  - Ett resultat som tillhör någon annan och ett som inte finns går genom samma gren och får samma status och svar.
- **Frontenden ändrades inte.** Den visade redan "Resultatet finns inte." vid `404` (`frontend/src/results.tsx:81–83, 108`).
- **Alternativen som togs upp i lösningsförslaget men valdes bort:**
  - ägarkontroll i routen
  - att återanvända `listResultsFor`
  - en ny funktion bredvid den gamla
  - `403` för någon annans resultat
  - slumpmässiga id:n
  - en kontroll i frontenden

**[KOMPLETTERA: varför jag valde den här lösningen.]**

## 6. Ändrade filer och funktioner

| Fil | Funktion | Ändring | Steg |
|---|---|---|---|
| `api/src/results.ts:63–64` | `getResult` | Ny parameter `participantId`. Sökningen jämför `id` och `ownerId`. | Åtgärd |
| `api/src/app.ts:22–23` | Routen `GET /:id` | Skickar `c.get('participantId')` och svarar `404` när inget resultat hittas | Åtgärd |
| `api/src/app.ts` (ny), `api/src/server.ts` | `createApp` | Uppbyggnaden av appen flyttad oförändrad, så att den går att testa | Omstrukturering |
| `api/checks/results.test.js` (ny) | – | Regressionstest med 73 testfall | Test |
| `api/checks/support.js` (ny) | `startTestApi`, `tokenFor` | Testuppsättning. `tokenFor` ändrades efter granskningen, se avsnitt 9. | Test |
| `api/package.json`, `api/Dockerfile`, `compose.yaml`, `README.md` | – | `test`-skript, `checks`-steg, tjänsten `api-checks` och kommandot i README | Test |

Den flyttade koden skiljer sig från `13e5d53` bara på de två ändrade raderna och i parameternamnen.

## 7. Verifiering före ändring (RED)

**Manuellt 2026-12-13, med riktiga Dex-tokens och curl:**

- Alla fem konton fick `200` för alla fem resultat, alltså 25 av 25.
- `resultat-99` gav `200`.
- Ett anrop utan token gav `401`.

**Regressionstestet:**

- **Kommando:** `docker-compose run --rm --build api-checks`
- **Miljö:** Node v24.24.0, hono 4.13.18, jose 6.2.17 och typescript 6.0.3.
- **Resultat:** 73 testfall, 12 godkända, 61 misslyckade, slutkod 1. Inget testfall misslyckades med `401`. Hela utdata finns i `red-api-tester-2026-12-13.log`.

| Misslyckade testfall | Antal | Felorsak |
|---|---|---|
| Någon annans resultat: svaret är 404 | 20 | `200 !== 404` |
| Någon annans resultat: inga resultatdata | 20 | Återkopplingen fanns i svaret |
| Någon annans resultat: samma svar som `resultat-99` | 20 | Hela resultatet mot ett meddelande |
| `resultat-99` ger 404 | 1 | `200 !== 404` |

## 8. Verifiering efter ändring (GREEN)

- **Resultat med samma kommando och miljö:** 73 testfall, 73 godkända, 0 misslyckade, slutkod 0. Hela utdata finns i `green-api-tester-2026-12-13.log`.
- **Jämförelse per testfall:** namnen och ordningen är desamma som i RED-körningen. De 61 som misslyckades går nu igenom, och de 12 som gick igenom gör det fortfarande.
- **Testets förväntningar är oförändrade.**
  - `results.test.js` har samma kontrollsumma som före åtgärden.
  - Testfilerna ändrades senast före RED-körningen.
  - Radhänvisningarna i RED-loggen stämmer med dagens fil.
  - Det finns ingen `skip`, `todo` eller `only`.
- **Slutkontroll med den ändrade `tokenFor`:** 73 av 73 godkända.

## 9. Regressionstestning

- **API-testet, oförändrat beteende:** utan token blir svaret `401`, översikten visar rätt resultat för alla fem konton och alla fem kan läsa sitt eget resultat. Alla 11 testfallen gick igenom både före och efter åtgärden.
- **Frontendtestet:** 1 godkänt och 0 misslyckade efter åtgärden och vid slutkontrollen.
- **Mutationskontroll:** fel lades in i en kopia av koden i en tillfällig container.

  | Mutation | Före ändringen av `tokenFor` | Efter ändringen |
  |---|---|---|
  | M1: ägarkontrollen borttagen | 60 misslyckade | 60 misslyckade |
  | M2: status `404` borttagen | 21 misslyckade | 21 misslyckade |
  | M3: ägaren tas från `sub` | **0 misslyckade** | 10 misslyckade |

  M3 fångades inte först, eftersom testets token hade samma värde i `sub` och `user_id`. Därför ändrades `tokenFor` så att värdena skiljer sig. Inga förväntningar i testet ändrades.
- **Prober av kantfall:**
  - Någon annans resultat och ett resultat som inte finns gav identisk status, identiska huvuden och identiskt svar, också med `HEAD`.
  - Procentkodade id:n, versaler och ett avslutande snedstreck läckte inget.
  - Ett konto utan resultat fick en tom översikt och `404`.
- **Webbläsarkontroll gjord av AI med Playwright, som deltagare 01:**
  - Översikten och det egna `resultat-01` gav `200`.
  - `resultat-02` och `resultat-99` gav `404` och visade "Resultatet finns inte.", med sidhuvudet och **Logga ut** kvar och utan `RangeError`.
  - Utloggningen fungerade.
  - Inga skärmdumpar sparades.

## 10. Manuell verifiering

**[KOMPLETTERA: min egen kontroll. Den är inte dokumenterad i underlaget än.]** Fyll i:

- Datum, webbläsare och kodläge.
- Del 1: `resultat-02` till `resultat-05` som deltagare 01. Ange status och vad sidan visade.
- Del 2: `resultat-99`.
- Del 3: det egna flödet för deltagare 01, deltagare 02:s eget `resultat-02` och `curl` utan token.
- Skärmdumparna `04` till `09` och eventuella avvikelser.

## 11. AI:s bidrag

AI-assistenten var Claude Code.

- **Under granskningen (avsnitt 4.1):** AI visade att API:t lämnade ut alla fem resultaten och tog upp `resultat-99` som ett närliggande fel.
- **Från lösningsförslaget och framåt:**
  - AI skrev ett lösningsförslag med alternativ, utan att implementera något.
  - AI implementerade lösningen och ändrade `tokenFor`. Båda ändringarna gjordes först efter mitt godkännande.
  - AI körde testerna och kontrollerade appen i webbläsaren.
  - AI jämförde RED och GREEN per testfall.
  - AI gjorde kodgranskningen med prober och mutationskontroll.
  - AI uppdaterade testplanen, skrev instruktionen för manuell verifiering och gjorde slutgranskningen.
- **Fel som AI gjorde och rättade:**
  - Den första jämförelsen av RED och GREEN räknade fel, eftersom macOS-verktygen hanterade tecknen fel. Den gjordes om med ett skript.
  - Två påståenden i utkastet till testplanen var inte uppmätta. Det ena gällde hur länge körningen tog, det andra att två körningar gav samma resultat per testfall. Båda rättades innan filen sparades.
- **[KOMPLETTERA: vem som gjorde steg 1–2, alltså omstruktureringen, testinfrastrukturen, regressionstestet och RED-körningen, och hur AI användes där.]**
- **[KOMPLETTERA: hur jag granskade AI:s förslag och ändringar, och vilka beslut som var mina.]**

## 12. Kvarvarande risker

1. **Alla filer måste följa med i inlämningen.** När underlaget skrevs (2026-12-13) var `api/src/app.ts`, som innehåller ändringen i routen, `api/checks/` och filerna i `underlag/F1/` inte spårade i Git. Utan `app.ts` går API:t inte att bygga. Kontrollera med `git status` att filerna är commitade innan zip-filen skapas.
2. **Min egen kontroll saknas i redovisningen.** Avsnitten 3.2 och 3.3 och bilaga B har TODO för min manuella kontroll efter ändringen och skärmbilderna.
3. **Närliggande fynd finns kvar.**
   - **F5:** deltagare 03 får en tom sida för sitt eget resultat. API-testet går ändå igenom, eftersom det inte kontrollerar datumet.
   - **F2:** deltagare 05 ser G i stället för IG.
   - **F9:** `503` visas som "finns inte".
   - **F3:** token loggas fortfarande.
4. **Begränsningar i testerna.**
   - API-testet använder inga riktiga tokens från Dex.
   - Att frontenden visar meddelandet vid `404` är inte automattestat.
   - Testet jämför inte huvuden.
   - Mutationskontrollen omfattade tre mutationer.
