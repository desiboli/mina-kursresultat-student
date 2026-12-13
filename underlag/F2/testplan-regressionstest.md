# Testplan: regressionstest för F2

**Fynd:** F2, detaljvyn visar betyget G när studenten har fått IG
**Datum:** 2026-12-13
**Utgångsläge:** commit `8bc61c1`, utan kodändringar
**Status:** Plan, version 1. Båda stegen är genomförda 2026-12-13: regressionstestet (steg 1) och åtgärden (steg 2). Regressionstestet går igenom efter åtgärden, se avsnittet GREEN-resultat efter åtgärden. Mutationskontrollen och den manuella kontrollen i appen är också gjorda.

Radhänvisningarna gäller commit `8bc61c1`. Frontenden är oförändrad sedan commit `13e5d53`.

## Utgångsläge före ändringar

Det här är **verifierat** 2026-12-13 kl. 17:50, på commit `8bc61c1`. Den enda ändring som inte var commitad var `REDOVISNING.md`.

| Del | Kommando | Tester | Godkända | Misslyckade | Överhoppade | Slutkod |
|---|---|---|---|---|---|---|
| Frontend | `docker-compose run --rm --build frontend-checks` | 1 | 1 | 0 | 0 | 0 |
| API | `docker-compose run --rm --build api-checks` | 73 | 73 | 0 | 0 | 0 |

Frontendtestet går igenom, fast F2 finns i just den vy som testet provar. Det visar detaljvyn med `grade: 'IG'` (`frontend/checks/detail.test.jsx:10`) men kontrollerar bara kursnamn och återkoppling (rad 17–18).

## Testtyp

Jag rekommenderar ett **komponenttest av `Detail`**. Testet renderar komponenten till HTML med `renderToStaticMarkup`, på samma sätt som det befintliga frontendtestet.

Det finns tre skäl:

- **Felet sitter i komponenten.** API:t skickar `"grade": "IG"`, och betyget byts ut först i `Detail` (`frontend/src/results.tsx:45`). Ett test av komponenten går direkt mot felet.
- **API-delen är redan täckt.** `api/checks/results.test.js:42–49` kontrollerar att deltagare 05 får `grade: 'IG'` från API:t, och testet går igenom. Med ett komponenttest i frontenden är hela kedjan från data till skärm täckt.
- **Testet körs med kommandot som AGENTS.md pekar ut.** Det kräver varken Dex, en webbläsare eller att appen körs.

Jag valde bort två andra testtyper:

- **Ett E2E-test i webbläsaren** skulle också hitta felet. Men projektet saknar infrastruktur för det, testet kräver inloggning via Dex, och det blir långsammare.
- **Ett test av `Grade` för sig** skulle missa felet. `Grade` fungerar rätt. Det är `Detail` som skickar fel värde till den.

## Arbetet i två separata steg

Ingen omstrukturering behövs. `Detail` är redan exporterad (`frontend/src/results.tsx:38`), och testinfrastrukturen finns. Varje steg är en egen ändring, helst en egen commit, och verifieras innan nästa steg börjar.

### Steg 1: regressionstestet, som ska misslyckas

- **Testfil:** `frontend/checks/detail.test.jsx`. Testet måste ligga i den här filen, eftersom testskriptet bara bygger och kör just den (`frontend/package.json:9`). En ny testfil skulle inte köras utan att skriptet ändras.
- **Det befintliga testet** får stå kvar oförändrat. De nya testfallen läggs till efter det.
- **Gruppering:** De nya testfallen ligger i en `describe`-grupp för F2, som testerna för F1 och F8. Då syns det i testutdata vilket fynd en misslyckad kontroll hör till.
- **Verifiering:** Testet körs mot dagens kod. Det ska misslyckas på de kontroller som avsnittet Förväntade testresultat anger, och bara på dem. Loggen sparas som `red-frontend-tester-2026-12-13.log`.

### Steg 2: åtgärden

- **Ändring:** `Detail` ska skicka `result.grade` oförändrat till `Grade`, som översikten redan gör (`frontend/src/results.tsx:30`). `Grade`, `Summary` och testfilen ändras inte.
- **Genomförd 2026-12-13:** en ändrad rad i en fil, se avsnittet GREEN-resultat efter åtgärden. Testfilen ändrades inte.
- **Verifiering:**
  - Regressionstestet går igenom. Loggen sparas som `green-frontend-tester-2026-12-13.log`.
  - API-testerna går fortfarande igenom.
  - Kontrollerna i avsnittet Befintliga funktioner att kontrollera är gjorda.

## Testdata och förutsättningar

- **Ett resultat med betyget IG**, med samma värden som `resultat-05` i `api/src/results.ts:46–53`: kursnamnet Gräva guld, betyget IG, datumet `2026-11-14` och lärarens återkoppling. Testet återger då det verkliga fyndet.
- **Samma resultat med betygen G och VG.** De är regressionsskydd, så att en åtgärd inte ändrar de godkända betygen av misstag.
- **Ett giltigt datum i alla fall.** Med ett ogiltigt datum kraschar vyn på grund av F5 (`frontend/src/results.tsx:8`). Då skulle testet misslyckas av fel anledning.
- **Förutsättningar:** Docker. Appen, Dex och API:t behöver inte köras.
- **Inga tokens.** Testet använder varken inloggning eller API-anrop. Loggarna söks ändå igenom efter `eyJ`, `Bearer` och testlösenordet innan de sparas, som för F1.

## Vad testet ska verifiera

Kravet är att detaljvyn visar samma betyg som API:t skickar och märker ut IG som IG. Det räcker inte att sidan visas eller att texten "IG" finns någonstans på sidan.

Varje betyg får ett eget testfall: IG, G och VG. Varje testfall kontrollerar två saker:

1. **Texten i fältet Betyg är exakt betyget.** Testet läser ut innehållet i `<dt>Betyg</dt><dd>…</dd>` och jämför det med likhet. Om fältet inte hittas misslyckas testet med ett tydligt meddelande, inte med ett undantag.
2. **Betyget har rätt utmärkning.** Klassen `grade--ig` ska finnas för IG och saknas för G och VG. Kontrollen är något mer knuten till implementationen, men utan den ser ett IG ut som ett godkänt betyg (`frontend/src/style.css:148–149`), vilket är en del av felet.

Jämförelsen med översikten behöver inget eget test. Översikten visar API-datat oförändrat (`frontend/src/results.tsx:30`), så "samma som API:t" betyder också "samma som översikten". `Summary` är dessutom inte exporterad och kräver en router för att renderas.

## Förväntade testresultat

Siffrorna är **förväntade** och skrevs innan testet fanns.

| Testfall | Före åtgärd | Efter åtgärd |
|---|---|---|
| Befintligt: kursnamn och återkoppling | Godkänt | Godkänt |
| F2: betyget IG | **Misslyckat**, `'G' !== 'IG'` | Godkänt |
| F2: betyget G | Godkänt | Godkänt |
| F2: betyget VG | Godkänt | Godkänt |
| **Summa** | **4 tester, 3 godkända, 1 misslyckat** | **4 tester, 4 godkända** |

Före åtgärden ska slutkoden bli 1, och efter åtgärden 0. IG-testet ska misslyckas på jämförelsen av texten, inte med en krasch eller ett `RangeError`.

## Varför testet förväntas misslyckas före åtgärden

**Verifierat** 2026-12-13:

- **API:t skickar IG.** Inloggad som deltagare 05, med en riktig Dex-token och curl, svarade både `GET /api/results` och `GET /api/results/resultat-05` med status 200 och `"grade": "IG"`.
- **Detaljvyn visar G.** `Detail` renderades i en tillfällig container från `frontend-checks`, utan att koden ändrades. Med betyget IG blev betyget `<span class="grade ">G</span>`. Med G och VG visades betyget oförändrat.

**Orsaken i koden:**

- `frontend/src/results.tsx:45` skickar `result.grade === 'IG' ? 'G' : result.grade` till `Grade`.
- `Grade` (`frontend/src/results.tsx:11–13`) får därför `'G'`. Den visar G och sätter inte klassen `grade--ig`.
- Typkontrollen märker inget, eftersom `'G'` är ett giltigt värde i typen `'IG' | 'G' | 'VG'` (`frontend/src/api.ts:4`).

Testfallet för IG ska därför misslyckas både på texten och på utmärkningen. Testfallen för G och VG går igenom före och efter åtgärden.

## Befintliga funktioner att kontrollera

| Funktion | Varför och hur |
|---|---|
| `Detail` (`frontend/src/results.tsx:38–55`) | Kursnamn, datum och återkoppling ska visas som förut. Det befintliga frontendtestet kontrollerar kursnamn och återkoppling. |
| `Grade` (`frontend/src/results.tsx:11–13`) | Den används av både översikten och detaljvyn. Den ska inte ändras. |
| `Summary` (`frontend/src/results.tsx:30`) | Översikten visar redan rätt betyg. Kontrolleras manuellt som deltagare 05: översikten och detaljvyn ska båda visa IG, med samma utseende. |
| `getResult` i API:t (`api/src/results.ts:63–69`) | API:t ska fortsätta skicka IG. `docker-compose run --rm --build api-checks` ska ge 73 godkända. |
| Typkontrollen | Steget `checks` kör inte `tsc` (`frontend/Dockerfile:8–10`). Bygget gör det via `npm run build` (`frontend/package.json:8`). Kontrolleras med `docker-compose up --build -d --wait`. |
| Övriga konton | Detaljvyn för deltagare 01, 02 och 04 kontrolleras manuellt. Deltagare 03 kraschar fortfarande på grund av F5. Det är känt och ingen regression. |

## RED-resultat före åtgärden

Det här är **verifierat** 2026-12-13 kl. 18:05. Regressionstestet kördes mot den befintliga produktionskoden, utan någon åtgärd av F2.

**Kommando:**

```sh
docker-compose run --rm --build frontend-checks
```

**Miljö:**

- Node v24.24.0, react 19.3.1, react-dom 19.3.1 och vite 8.3.8.
- Koden var commit `8bc61c1` plus det nya testet, som ännu inte är commitat.
- **Produktionskoden är orörd.** Kontrollsumman för `frontend/src`, `api/src`, `frontend/package.json`, `frontend/Dockerfile` och `compose.yaml` var `c50d9ff8eaf1547b` både före och efter arbetet. `git diff` mot `8bc61c1` är tom för de filerna.
- Kontrollsumman för `frontend/checks/detail.test.jsx` vid körningen var `335315b549f75f91`. Båda summorna är de första 16 tecknen av SHA-256.

**Logg:** Hela utdata finns i [`red-frontend-tester-2026-12-13.log`](red-frontend-tester-2026-12-13.log), som den skrevs i terminalen. Den gick igenom samma maskeringsfilter som för F1, men filtret behövde inte ersätta något. Loggen innehåller inga tokens, lokala sökvägar eller personnamn.

**Sammanfattning från terminalen:**

```
ℹ tests 4
ℹ suites 1
ℹ pass 3
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 82.333667
```

Slutkoden blev 1.

### Resultat per testfall

| Testfall | Förväntat före åtgärd | Utfall |
|---|---|---|
| Befintligt: kursnamn och återkoppling | Godkänt | ✔ |
| F2: `betyget IG visas som IG` | Misslyckat, `'G' !== 'IG'` | ✖ `'G' !== 'IG'` |
| F2: `betyget G visas som G` | Godkänt | ✔ |
| F2: `betyget VG visas som VG` | Godkänt | ✔ |

Utfallet stämmer med avsnittet Förväntade testresultat. Testet misslyckades på jämförelsen av texten, inte med en krasch, ett `RangeError` eller meddelandet att fältet Betyg saknas.

### Kontrollen av utmärkningen

IG-testet stannar vid den första kontrollen, texten (`frontend/checks/detail.test.jsx:44`). Kontrollen av `grade--ig` (rad 45–49) prövades därför för sig, i en kopia av testet i en tillfällig container där textkontrollen var borttagen. Projektets filer ändrades inte.

- IG-testet misslyckades med `IG ska vara utmärkt med grade--ig`.
- G- och VG-testen gick igenom.

Båda kontrollerna fångar alltså felet var för sig.

## GREEN-resultat efter åtgärden

Det här är **verifierat** 2026-12-13 kl. 18:40. Samma regressionstest kördes med samma testdata och förutsättningar som RED-körningen, efter åtgärden i steg 2.

**Åtgärden:**

```diff
 // frontend/src/results.tsx, Detail
-          <div><dt>Betyg</dt><dd><Grade grade={result.grade === 'IG' ? 'G' : result.grade} /></dd></div>
+          <div><dt>Betyg</dt><dd><Grade grade={result.grade} /></dd></div>
```

`Detail` skickar nu betyget oförändrat till `Grade`, som översikten redan gjorde. När IG inte längre byts ut sätter `Grade` klassen `grade--ig` igen.

**Kommando:**

```sh
docker-compose run --rm --build frontend-checks
```

**Miljö:**

- Node v24.24.0, react 19.3.1, react-dom 19.3.1 och vite 8.3.8, samma som vid RED-körningen. `frontend/package-lock.json` är oförändrad.
- Koden var commit `b8743a8` plus det nya testet och åtgärden, som ännu inte var commitade. Commit `b8743a8` innehåller bara dokumentation för F1 och F8, så koden som testas är densamma som vid RED-körningen, utom rad 45.

**Logg:** Hela utdata finns i [`green-frontend-tester-2026-12-13.log`](green-frontend-tester-2026-12-13.log), som den skrevs i terminalen. Loggen söktes igenom efter tokens (`eyJ`), `Bearer`, testlösenordet, lokala sökvägar och personnamn. Sökningen gav 0 träffar, så loggen kopierades oförändrad.

**Sammanfattning från terminalen:**

```
ℹ tests 4
ℹ suites 1
ℹ pass 4
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 86.056459
```

Slutkoden blev 0. En första körning direkt efter ändringen, kl. 18:38, gav samma sammanfattning.

### Jämförelse med RED-körningen

Ett skript jämförde varje testfall i loggarna. RED-körningarna kl. 18:05 och 18:34 och GREEN-körningen kl. 18:40 har samma testnamn i samma ordning.

| Testfall | Före åtgärd (RED) | Efter åtgärd (GREEN) |
|---|---|---|
| Befintligt: kursnamn och återkoppling | ✔ | ✔ |
| `betyget IG visas som IG` | ✖ `'G' !== 'IG'` | ✔ |
| `betyget G visas som G` | ✔ | ✔ |
| `betyget VG visas som VG` | ✔ | ✔ |
| **Summa** | **3 godkända, 1 misslyckat** | **4 godkända** |

Det enda testfall som bytte utfall är det som misslyckades på grund av F2. De tre som gick igenom före åtgärden går fortfarande igenom.

### Testets förväntningar är oförändrade

- **Kontrollsumma:** `frontend/checks/detail.test.jsx` hade kontrollsumman `335315b549f75f91` vid båda RED-körningarna och vid GREEN-körningen. Summan är de första 16 tecknen av SHA-256.
- **Kontrollerna finns kvar:** kontrollen av texten (rad 44) och av utmärkningen (rad 45–49), båda med `node:assert/strict`.
- **Inga testfall hoppas över:** testfilen innehåller ingen `skip`, `todo` eller `only`.
- **Förutsättningarna är oförändrade:** det enda som skiljer sig från `b8743a8` i produktionskod och konfiguration är rad 45 i `frontend/src/results.tsx`. Testskriptet, `vite.config.ts`, `tsconfig.json`, Dockerfile och `compose.yaml` är oförändrade.
- **Begränsning:** testet och åtgärden är inte commitade. Därför finns ingen Git-historik som visar testet vid RED-körningen. Det är kontrollsumman som visar att testfilen inte har ändrats.

### Övriga automatiska kontroller

| Kontroll | Kommando | Resultat |
|---|---|---|
| Typkontrollen | `docker-compose run --rm frontend-checks npx tsc --noEmit` | Inga fel, slutkod 0 |
| API-testerna | `docker-compose run --rm --build api-checks` | 73 godkända, 0 misslyckade |

### Manuell kontroll i appen

Appen byggdes om med `docker-compose up --build -d --wait` kl. 18:44. Det byggda JavaScript-paketet innehöll inte längre villkoret som gör om IG till G. AI-assistenten (Claude Code) gjorde kontrollen i Chrome med Playwright. Den läste text, klass och beräknade färger med skript.

**Deltagare 05:**

| | Översikten | Detaljvyn |
|---|---|---|
| Betyg | IG | IG |
| Klass | `grade grade--ig` | `grade grade--ig` |
| Bakgrund och textfärg | `rgb(245, 233, 223)` och `rgb(119, 62, 39)` | Samma |
| Publicerat | 14 november 2026 | 14 november 2026 |

`GET /api/results/resultat-05` gav `200` med `"grade": "IG"`. Före åtgärden visade detaljvyn G med samma utseende som ett godkänt betyg.

**Övriga konton:**

| Konto | Översikten | Detaljvyn |
|---|---|---|
| Deltagare 01 | VG | VG, samma stil |
| Deltagare 02 | G | G, samma stil |
| Deltagare 03 | G | Tom sida och `Invalid time value`. Det är F5, känt sedan tidigare, och ingen regression. |
| Deltagare 04 | VG | VG, samma stil |

G och VG har samma klass och färger som före åtgärden. Utloggningen fungerade för alla fem konton, och nästa inloggning gick via Dex inloggningsformulär.

## Mutationskontroll efter åtgärden

Det här är **verifierat** 2026-12-13. Kontrollen visar om regressionstestet märker när koden går sönder.

**Metod:**

- Avbilden `frontend-checks` byggdes från koden med åtgärden. Varje mutation gjordes i en kopia av `src/results.tsx` i en tillfällig container, och sedan kördes `npm test` i kopian.
- Ett skript ändrade en bestämd rad. Det avbröt om raden inte såg ut som väntat och skrev ut den muterade raden. Så syns det att mutationen verkligen kom in i koden.
- Projektets filer ändrades inte. Kontrollsumman för `frontend/src/results.tsx` och testfilen var `9a57ee68c3de3745` både före och efter körningen.

| Mutation | Ändring i kopian | Förväntat | Godkända | Misslyckade | Fångas? |
|---|---|---|---|---|---|
| Ingen | – | 4 godkända | 4 | 0 | – |
| M1 | IG görs om till G i `Detail` igen (rad 45) | IG-testet misslyckas, samma utfall som RED-körningen | 3 | 1 | Ja |
| M2 | `Grade` sätter aldrig `grade--ig` (rad 12) | IG-testet misslyckas på utmärkningen | 3 | 1 | Ja |
| M3 | `Detail` visar alltid `G` (rad 45) | Testerna för IG och VG misslyckas | 2 | 2 | Ja |

**Felmeddelandena:**

- **M1:** `betyget IG visas som IG` misslyckades med `'G' !== 'IG'`.
- **M2:** `betyget IG visas som IG` misslyckades med `IG ska vara utmärkt med grade--ig` (`false !== true`). Kontrollen av utmärkningen fungerar alltså för sig, även när texten är rätt.
- **M3:** `betyget IG visas som IG` misslyckades med `'G' !== 'IG'`, och `betyget VG visas som VG` med `'G' !== 'VG'`. G-testet gick igenom, som väntat.

Det befintliga testet gick igenom vid alla mutationer, eftersom det inte kontrollerar betyget.

**Kvarstående lucka:** Testet renderar bara `Detail`. Ett fel som bara gäller översikten, till exempel att IG görs om till G på rad 30, skulle inte fångas. M2 fångas, men bara för att `Grade` används av båda vyerna. En mutation i `Summary` prövades inte.
