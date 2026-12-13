# Dokumentationsunderlag: F2

Underlaget bygger på koden, testplanen och loggarna i `underlag/F2/` och på kontroller som gjordes 2026-12-13. **[KOMPLETTERA]** markerar det jag själv behöver fylla i.

## 1. Problembeskrivning

**F2 (Hög):** Detaljvyn visar betyget G när studenten har fått IG. API:t och översikten visar IG. I detaljvyn får IG också samma utseende som ett godkänt betyg.

## 2. Reproduktionssteg

Starta appen med `docker-compose up --build -d --wait` och öppna <http://localhost:5173>. Alla konton har lösenordet `Kursdemo2026!`.

1. Logga in som `deltagare05@example.test`.
2. Läs betyget på kortet **Gräva guld** i översikten.
3. Klicka på kortet och läs betyget i detaljvyn.
4. Läs `grade` i svaret på `GET /api/results/resultat-05` i nätverksvyn.

*Observerat av mig (avsnitt 1.3):* Översikten visade IG, och detaljvyn visade G. API:t svarade `"grade": "IG"`. **[KOMPLETTERA: datum och kodläge för min observation.]**

*Kontrollerat av AI 2026-12-13, med frontenden oförändrad sedan `13e5d53`:*

- Med en riktig Dex-token för deltagare 05 gav både `GET /api/results` och `GET /api/results/resultat-05` `200` med `"grade": "IG"`.
- `Detail` renderad med betyget IG gav `<span class="grade ">G</span>`. Med G och VG visades betyget oförändrat.

## 3. Grundorsak

Radnumren gäller commit `8bc61c1`. Frontenden är oförändrad sedan `13e5d53`.

- **Detaljvyn gör om IG till G.** `Detail` skickar `result.grade === 'IG' ? 'G' : result.grade` till `Grade` (`frontend/src/results.tsx:45`). Översikten skickar `result.grade` direkt (rad 30).
- **Utmärkningen försvinner.** `Grade` får `'G'` och sätter därför inte klassen `grade--ig` (`frontend/src/results.tsx:11–13`, `frontend/src/style.css:148–149`).
- **Typkontrollen märker inget.** `'G'` är ett giltigt värde i typen `'IG' | 'G' | 'VG'` (`frontend/src/api.ts:4`).
- **Testet märkte inget.** Det befintliga testet visar detaljvyn med `grade: 'IG'` (`frontend/checks/detail.test.jsx:10`) men kontrollerar bara kursnamn och återkoppling (rad 17–18).
- **Ingen förklaring finns.** Det finns ingen kommentar om varför IG byts ut. Raden kommer från den första commiten.

## 4. Konsekvens och prioritering

| Fynd | Allvar | Konsekvens enligt avsnitt 1.3 |
|---|---|---|
| F2 | Hög | Alla studenter med IG drabbas, varje gång. I testdatat är det deltagare 05. Studenten får två olika besked och kan tro att kursen är godkänd. |

**[KOMPLETTERA: min prioriteringsordning och motivering, avsnitt 2.1.]**

## 5. Vald lösning

- **Så fungerar den:** `Detail` skickar `result.grade` oförändrat till `Grade`, som översikten redan gör. Då sätter `Grade` klassen `grade--ig` igen.
- **API:t och översikten ändrades inte.** De visade redan rätt betyg.
- **Alternativen som togs upp i lösningsförslaget men valdes bort:**
  - en gemensam komponent för betyg och datum i översikten och detaljvyn
  - en ändring i API:t eller i datat
  - ett förtydligat betyg, till exempel "IG (icke godkänt)"

**[KOMPLETTERA: varför jag valde den här lösningen.]**

## 6. Ändrade filer och funktioner

| Fil | Funktion | Ändring | Steg |
|---|---|---|---|
| `frontend/src/results.tsx:45` | `Detail` | `<Grade grade={result.grade} />` i stället för villkoret som gjorde om IG till G | Åtgärd |
| `frontend/checks/detail.test.jsx` | `gradeField`, gruppen F2 | Importerar `describe` och lägger till testdata, en hjälpfunktion som läser fältet Betyg och tre testfall för IG, G och VG. Det befintliga testet är oförändrat. | Test |

Testskriptet, Dockerfile, `compose.yaml`, `Grade`, `Summary` och API:t ändrades inte.

## 7. Verifiering före ändring (RED)

- **Utgångsläge 2026-12-13 kl. 17:50 på `8bc61c1`:** Det befintliga frontendtestet gav 1 godkänt och 0 misslyckade. API-testet gav 73 godkända och 0 misslyckade.
- **Kommando:** `docker-compose run --rm --build frontend-checks`
- **Miljö:** Node v24.24.0, react 19.3.1, react-dom 19.3.1 och vite 8.3.8.
- **Resultat kl. 18:05 och 18:34:** 4 testfall, 3 godkända, 1 misslyckat, 0 överhoppade, slutkod 1. Hela utdata finns i `red-frontend-tester-2026-12-13.log`.

| Testfall | Utfall |
|---|---|
| Befintligt: kursnamn och återkoppling | ✔ |
| `betyget IG visas som IG` | ✖ `'G' !== 'IG'` |
| `betyget G visas som G` | ✔ |
| `betyget VG visas som VG` | ✔ |

**Felet beror på fyndet och inte på testet:**

- Bygget lyckades, och alla fyra testfall kördes.
- Felet kom från kontrollen av texten, inte från kontrollen att fältet Betyg finns, och det var inget `RangeError`.
- Samma testdata gick igenom med G och VG.
- Kontrollen av utmärkningen prövades också för sig, i en kopia av testet utan textkontrollen. Den misslyckades med `IG ska vara utmärkt med grade--ig`.

## 8. Verifiering efter ändring (GREEN)

- **Resultat kl. 18:40 med samma kommando och miljö:** 4 testfall, 4 godkända, 0 misslyckade, 0 överhoppade, slutkod 0. Hela utdata finns i `green-frontend-tester-2026-12-13.log`.
- **Jämförelse per testfall:** namnen och ordningen är desamma som i RED-körningen. Bara `betyget IG visas som IG` bytte utfall, från ✖ till ✔.
- **Testets förväntningar är oförändrade.**
  - `detail.test.jsx` hade kontrollsumman `335315b549f75f91` vid RED och GREEN.
  - Det finns ingen `skip`, `todo` eller `only`.
  - Det enda som skiljer sig från `b8743a8` i produktionskod och konfiguration är rad 45 i `results.tsx`.

## 9. Regressionstestning

- **Slutkörning kl. 18:50:**

  | Kontroll | Före (17:50) | Efter (18:50) |
  |---|---|---|
  | Frontendtestet | 1 godkänt | 4 godkända, 0 misslyckade, 0 överhoppade |
  | API-testet | 73 godkända | 73 godkända, 0 misslyckade, 0 överhoppade |
  | `tsc --noEmit` | – | Inga fel |

  Inget befintligt testfall bytte utfall.
- **Mutationskontroll:** fel lades in i en kopia av koden i en tillfällig container.

  | Mutation | Misslyckade testfall |
  |---|---|
  | M1: IG görs om till G i `Detail` igen | 1 (IG) |
  | M2: `Grade` sätter aldrig `grade--ig` | 1 (IG, på utmärkningen) |
  | M3: `Detail` visar alltid G | 2 (IG och VG) |

  En mutation i översikten (`Summary`) prövades inte. Testet renderar bara `Detail`.
- **Webbläsarkontroll gjord av AI med Playwright kl. 18:45, efter ombyggnad:**
  - Deltagare 05 såg IG i både översikten och detaljvyn, med klassen `grade grade--ig` och samma färger. `GET /api/results/resultat-05` gav `200` med `"grade": "IG"`.
  - Deltagare 01, 02 och 04 såg VG, G respektive VG i båda vyerna, med samma klass och färger som före ändringen.
  - Deltagare 03 fick en tom detaljvy och `Invalid time value`. Det är F5, som fanns före ändringen.
  - Utloggningen fungerade för alla fem konton.
  - AI tog skärmbilder, men de ingår inte i underlaget.

## 10. Manuell verifiering

**[KOMPLETTERA: min egen kontroll. Den är inte dokumenterad i underlaget än.]** Fyll i:

- Datum, webbläsare och kodläge.
- Deltagare 05: betyget och färgen i översikten och i detaljvyn, `grade` i svaret på `GET /api/results/resultat-05` och att detaljvyn visar IG efter omladdning.
- Det befintliga flödet: deltagare 02 och 01 i översikten och detaljvyn, och utloggningen.
- Skärmdumparna `01` till `04` och eventuella avvikelser.

## 11. AI:s bidrag

AI-assistenten var Claude Code.

- **Analys och plan:**
  - AI analyserade F2 och lade till två detaljer under orsaken i avsnitt 1.3: färgen och typkontrollen.
  - AI körde testerna för utgångsläget och skrev testplanen.
- **Test och åtgärd:** Varje steg gjordes efter mitt godkännande.
  - AI skrev regressionstestet, körde RED-körningen och kontrollerade felorsaken.
  - AI skrev ett lösningsförslag med alternativ.
  - AI genomförde alternativ A.
- **Verifiering och dokumentation:**
  - AI körde GREEN-körningen och slutkörningen.
  - AI gjorde kodgranskningen och slutgranskningen.
  - AI byggde om appen och kontrollerade den i webbläsaren.
  - AI gjorde mutationskontrollen.
  - AI uppdaterade testplanen och REDOVISNING.md, skrev instruktionen för manuell verifiering och skrev det här underlaget.
- **Fel som AI gjorde och rättade:**
  - Den första inloggningen med curl gav `401`, eftersom AI använde fel scope. Den gjordes om med appens scope `federated:id`.
  - Slutkoderna fångades först inte, och en slutkod på 1 som såg ut att komma från `tsc` kom från `grep`. Båda kördes om innan resultatet redovisades.
  - I en chattrapport skrev AI först "74 av 74" för API-testet. Det rättades till 73 av 73 i samma meddelande.
- **[KOMPLETTERA: hur jag granskade AI:s förslag och ändringar, och vilka beslut som var mina.]**

## 12. Kvarvarande risker

1. **Inget är commitat.** När underlaget skrevs var `frontend/src/results.tsx`, `frontend/checks/detail.test.jsx` och `REDOVISNING.md` ändrade men inte commitade, och `underlag/F2/` var inte spårad i Git. Kontrollera med `git status` innan zip-filen skapas.
2. **Min egen kontroll saknas i redovisningen.** Avsnitten 3.2 och 3.3 och bilaga B har TODO för den. Avsnitt 1.2 säger redan "Åtgärdat: Ja".
3. **Begränsningar i testerna.**
   - Testet renderar bara detaljvyn. Ett fel som bara gäller översikten märks inte.
   - Färgerna kontrolleras bara genom klassnamnet.
   - Det finns inget test i webbläsaren.
   - Hjälpfunktionen läser fältet Betyg med ett reguljärt uttryck. En ändrad markering ger ett fel, även om betyget är rätt.
4. **Närliggande fynd finns kvar.**
   - **F5:** detaljvyn blir tom när datumet är ogiltigt.
   - **F14:** varje klick ger två anrop.
   - **F3:** token loggas fortfarande.
5. **Varför IG gjordes om till G är okänt.** Varken koden eller historiken förklarar det.
