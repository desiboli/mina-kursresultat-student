# Testplan: regressionstest för F1 och F8

**Fynd:** F1, studenter kan läsa varandras kursresultat, och F8, ett resultat som inte finns ger en tom sida
**Datum:** 2026-12-13
**Utgångsläge:** commit `13e5d53`, utan kodändringar
**Status:** Plan, version 2. Alla tre steg är genomförda 2026-12-13: omstruktureringen, testinfrastrukturen och regressionstestet (steg 1 och 2) och åtgärden (steg 3). Regressionstestet går igenom efter åtgärden, se avsnittet GREEN-resultat efter åtgärden.

Radhänvisningarna gäller commit `13e5d53`. Efter steg 1 ligger loggningen och routerna i `api/src/app.ts`: loggningen på rad 9–17 och `GET /:id` på rad 21–26.

## F1 och F8: två fynd, en gemensam åtgärd

F1 och F8 är två separata fynd och redovisas var för sig. De åtgärdas ändå med samma tekniska ändring, eftersom båda sitter i routen `GET /api/results/:id` (`api/src/server.ts:26–31`).

- **F1:** Routen kontrollerar inte vem resultatet tillhör (rad 27).
- **F8:** Routen svarar `200` när resultatet inte finns (rad 28).

Fynden har också ett säkerhetsmässigt samband. Någon annans resultat måste ge exakt samma svar som ett resultat som inte finns. Annars kan en student ta reda på vilka id:n som finns genom att jämföra svaren. Det kravet går bara att uppfylla när båda fynden är åtgärdade.

Testerna grupperas per fynd. Då syns det i testutdata vilket fynd en misslyckad kontroll hör till.

## Utgångsläge före ändringar

Det här är **verifierat** 2026-12-13.

| Del | Kommando | Godkända | Misslyckade | Överhoppade |
|---|---|---|---|---|
| Frontend | `docker-compose run --rm --build frontend-checks` | 1 | 0 | 0 |
| API | `npm test` | – | – | – |

API:t har varken testfiler eller ett `test`-skript. `npm test` avbryts med `Missing script: "test"`. Typkontrollen (`npm run check`) går igenom i båda delarna.

Det enda befintliga testet, `frontend/checks/detail.test.jsx`, kontrollerar bara hur detaljvyn visas. Inget test kontrollerar vem som får läsa ett resultat, eller vad API:t svarar för ett resultat som inte finns.

## Testtyp

Jag rekommenderar ett **integrationstest av API:t över HTTP**. Testet kör den riktiga Hono-appen i samma process med `app.request()`, som Hono har för tester. Inloggningskontrollen `requireAccessToken` körs på riktigt och kontrollerar tokens som testet signerar med en egen nyckel.

Det finns tre skäl:

- **Kravet hör hemma i API:t.** En kontroll i frontenden går att kringgå med curl.
- **Felet sitter i routen.** Det är routen som inte skickar vidare ägaren, så det räcker inte att testa `getResult` för sig. Testet måste gå genom routen och inloggningskontrollen.
- **Testet blir snabbt och förutsägbart.** Det behöver varken Dex, Docker-stacken eller en webbläsare.

Jag valde bort två andra testtyper:

- **Ett E2E-test i webbläsaren** testar vad sidan visar, inte vad API:t lämnar ut. Det kräver också inloggning via Dex och blir långsamt.
- **Ett test mot den körande stacken med riktiga Dex-tokens** är bräckligt. Det måste fylla i Dex inloggningsformulär, och riktiga tokens hamnar i utdata. Ett sådant skript passar bättre för manuell verifiering.

## Arbetet i tre separata steg

Den beteendebevarande omstruktureringen hålls helt skild från buggrättningen. Varje steg är en egen ändring, helst en egen commit, och verifieras innan nästa steg börjar.

### Steg 1: omstrukturering utan ändrat beteende

`api/src/server.ts` bygger appen och startar servern direkt när filen läses in. Den startar alltså på port 3000 och kastar ett fel om miljövariablerna saknas. Därför går appen inte att läsa in i ett test.

- **Ändring:** Uppbyggnaden av appen flyttas oförändrad till en exporterad funktion, till exempel `createApp(issuer, jwksUrl, clientId)` i den nya filen `api/src/app.ts`. `server.ts` läser bara miljövariablerna, anropar `createApp` och startar servern med `serve`.
- **Ingen ändring av logiken:** Routen, `getResult`, loggningen och inloggningskontrollen ändras inte.
- **Verifiering:**
  - Typkontrollen går igenom.
  - Frontendtestet går igenom enligt README.
  - Inloggning och utloggning fungerar enligt README.
  - Manuella API-anrop ger samma svar som före omstruktureringen. Någon annans resultat ska fortfarande ge `200`, vilket visar att steget inte rättade felet av misstag.

### Steg 2: regressionstestet, som ska misslyckas

- **Nytt test:** `api/checks/results.test.js`. Det följer frontendens mönster med mappen `checks/`, `node:test` och `node:assert/strict`.
- **Testuppsättning:** `api/checks/support.js` (finns redan). Funktionen `startTestApi()` startar nyckelservern, stänger av loggen och skapar appen. Den returnerar `get(path, userId)`, som bara lämnar ut status och svar, och `stop()`, som städar.
- **Körning:**
  - `api/package.json` får ett `test`-skript: bygg med `tsc` och kör sedan `node --test --test-timeout=30000`. Gränsen på 30 sekunder får ett enskilt test som hänger att misslyckas. Den fångar inte en server som aldrig stängs, se avsnittet Städning.
  - `api/Dockerfile` får ett `checks`-steg som i frontendens Dockerfile.
  - `compose.yaml` får tjänsten `api-checks` med `profiles: [checks]`.
  - README får kommandot `docker-compose run --rm --build api-checks`.
- **Verifiering:** Testet körs mot den omstrukturerade men oåtgärdade koden. Det ska misslyckas på de kontroller som avsnittet Förväntade testresultat anger, och bara på dem.

### Steg 3: gemensam åtgärd för F1 och F8

- **Ändring:** Routen `GET /:id` i `api/src/app.ts` och `getResult` i `api/src/results.ts`. Routen ska bara lämna ut resultat som tillhör den inloggade studenten och ska svara `404` både för någon annans resultat och för ett resultat som inte finns.
- **Genomförd 2026-12-13:** fyra ändrade rader i två filer, se avsnittet GREEN-resultat efter åtgärden. Testfilerna ändrades inte.
- **Verifiering:**
  - Regressionstestet går igenom.
  - Frontendtestet går igenom enligt README, som AGENTS.md kräver.
  - En manuell kontroll i appen visar att `/resultat/resultat-02` (som deltagare 01) och `/resultat/resultat-99` båda visar "Resultatet finns inte." och att sidhuvudet med **Logga ut** finns kvar.

## Testdata och förutsättningar

- **Kursresultaten:** Testet använder de befintliga resultaten i `api/src/results.ts`, `resultat-01` till `resultat-05` med ägarna `deltagare-01` till `deltagare-05`. Ägarna är samma id:n som `userID` i `dex/config.yaml:38–54`. `resultat-99` används som ett id som inte finns.
- **Nyckel:** Testet skapar ett RS256-nyckelpar med `jose`, som API:t redan använder. Den publika nyckeln levereras från en liten lokal `node:http`-server på `127.0.0.1`, med en port som operativsystemet väljer. Då fungerar `createRemoteJWKSet` i `api/src/auth.ts:7` utan ändringar.
- **Tokens:** En hjälpfunktion `tokenFor(userId)` skapar tokens som klarar alla regler i `requireAccessToken` (`api/src/auth.ts:21–38`):
  - Rätt `iss`, `aud: 'mina-kursresultat'`, RS256, `exp`, `iat` och `sub`.
  - `at_hash` finns, men inte `c_hash`.
  - `federated_claims: { connector_id: 'local', user_id }`.
  - `sub` är `user_id` kodat med base64url, alltså en annan sträng än `user_id`. I Dex är `sub` också en kodad sträng och inte kontots `userID`. Då misslyckas testet om ägaren skulle tas från `sub` i stället för från `federated_claims.user_id`. Ändrat efter granskningen av steg 3, se avsnittet Mutationskontroll.

## Städning och skydd mot tokens i utdata

**Städning:**

- **JWKS-servern** startas av `startTestApi()` i en `before`-krok. `stop()` anropas i en `after`-krok. Den stänger först alla öppna anslutningar med `closeAllConnections()` och väntar sedan på att `close()` blir klar.
- **Mocken av `console.info`** skapas i `startTestApi()` med `mock.method` och återställs i `stop()` med `mock.restore()` för just den mocken. `after` kontrollerar också att `console.info` är samma funktion som före testet.
- **Ingen `--test-force-exit`:** Testet använder inte den flaggan, eftersom den skulle dölja en server som inte har stängts.
- **Om servern inte stängs hänger körningen.** Det blir inget misslyckat test. Det provades 2026-12-13 med Node 24.24: en server som lämnades öppen fick körningen att hänga tills den avbröts utifrån efter 25 sekunder, trots `--test-timeout=3000`. En `after`-krok som aldrig blev klar stoppades inte heller, och körningen avslutades som godkänd. Städningen kontrolleras därför på två sätt: `after` kontrollerar att `console.info` är återställd, och körningen ska avslutas av sig själv inom några sekunder.

**Inga tokens i utdata:**

- **Loggningen stängs av.** Loggningen i `api/src/server.ts:14–22` skriver ut `Authorization`-huvudet (F3). Mocken av `console.info` stänger av den under hela testet.
- **Token lämnar aldrig testuppsättningen.** `get(path, userId)` skapar token internt och lämnar bara ut status och svar.
- **Testnamnen innehåller bara id:n** på studenter och resultat, aldrig en token.
- **Inga tokens i jämförelser.** Tokens skickas aldrig till `assert`. Om en kontroll misslyckas kan felmeddelandet därför bara visa status och svarets innehåll.
- **Utdata kontrolleras efter körningen.** Testutdata söks igenom efter `eyJ`, som varje JWT börjar med, och efter `Bearer`. Båda sökningarna ska ge noll träffar.

## Vad testet ska verifiera

Varje kontroll är ett eget testfall inom en `describe`-grupp per fynd. Ett testfall som misslyckas hindrar alltså inte de andra från att köras.

### F1: en student kan bara läsa sina egna resultat

Testet provar alla 25 kombinationer av student och kursresultat.

- **5 tillåtna kombinationer, där studenten äger resultatet:**
  - Ett testfall per kombination: svaret är `200` med rätt id, kursnamn, betyg och återkoppling.
  - De här testfallen visar också att testets tokens godkänns. Om de misslyckas med `401` är det testuppsättningen som är fel, inte F1.
- **20 otillåtna kombinationer, där resultatet tillhör någon annan.** Varje kombination får tre egna testfall:
  1. **Status:** svaret är `404`.
  2. **Inga resultatdata:** svaret innehåller inte `courseName`, `grade`, `publishedOn` eller `feedback`, och inte resultatets återkopplingstext.
  3. **Går inte att skilja från ett resultat som inte finns:** status och svar är identiska med svaret på `resultat-99` för samma student. Det här är sambandet med F8, och kontrollen går bara igenom när båda fynden är åtgärdade.

### F8: ett resultat som inte finns ger 404

- **Status:** `GET /api/results/resultat-99` ger `404`.
- **Inget som liknar ett resultat:** svaret innehåller inte `courseName`, `grade`, `publishedOn` eller `feedback`.

### Oförändrat beteende

- **Utan token:** svaret är `401`.
- **Översikten:** `GET /api/results` ger varje student exakt det egna resultatet. Det blir ett testfall per student.

## Förväntade testresultat

Siffrorna i tabellen är **förväntade** och skrevs innan testet fanns. De verifierade resultaten finns i avsnitten RED-resultat före åtgärden och GREEN-resultat efter åtgärden. "Före åtgärd" betyder efter steg 1 men före steg 3.

| Grupp | Testfall | Förväntat före åtgärd | Förväntat efter åtgärd |
|---|---|---|---|
| F1, tillåtna kombinationer | 5 | 5 godkända | 5 godkända |
| F1, otillåtna: status `404` | 20 | 20 misslyckade (`200`) | 20 godkända |
| F1, otillåtna: inga resultatdata | 20 | 20 misslyckade | 20 godkända |
| F1, otillåtna: samma svar som `resultat-99` | 20 | 20 misslyckade | 20 godkända |
| F8, status `404` | 1 | 1 misslyckad (`200`) | 1 godkänd |
| F8, inget som liknar ett resultat | 1 | 1 godkänd | 1 godkänd |
| Oförändrat, utan token | 1 | 1 godkänd | 1 godkänd |
| Oförändrat, översikten | 5 | 5 godkända | 5 godkända |
| **Summa** | **73** | **12 godkända, 61 misslyckade** | **73 godkända** |

## Varför testet förväntades misslyckas före åtgärden

**Verifierat manuellt i den körande appen** 2026-12-13, med riktiga Dex-tokens och curl:

- Deltagare 01 och deltagare 05 fick båda `200` med hela resultatet för `resultat-01` till `resultat-05`.
- `resultat-99` gav `200` med `{"message":"Resultatet finns inte."}`.
- Utan token blev svaret `401`.
- Samma dag provades alla fem konton som läsare, före och efter steg 1. Alla 25 kombinationer gav `200` med hela resultatet.

**Orsaken i koden:**

- `api/src/server.ts:27` anropar `getResult(c.req.param('id'))` utan `participantId`.
- `getResult` (`api/src/results.ts:63–68`) söker bara på id.
- `api/src/server.ts:28` svarar utan statuskod, alltså `200`, när resultatet saknas.

**Förväntat utfall, skrivet innan testet kördes och bekräftat av RED-körningen:** De 60 otillåtna F1-kontrollerna och F8:s statuskontroll misslyckas. Tillåtna kombinationer, F8:s kontroll av svarets innehåll och det oförändrade beteendet går igenom. Testet misslyckas alltså bara på själva kraven, inte på testuppsättningen.

## Befintliga funktioner att kontrollera

| Funktion | Varför |
|---|---|
| `requireAccessToken` (`api/src/auth.ts:6–51`) | Den bestämmer hur en test-token måste se ut. Den sätter `participantId` från `federated_claims.user_id` och inte från `sub`, som i Dex är en kodad sträng. Ägaren ska jämföras med `user_id`. |
| `GET /:id` (`api/src/server.ts:26–31`) | Här saknas kontrollen (F1, rad 27), och här blir svaret `200` för ett resultat som inte finns (F8, rad 28). |
| `getResult` (`api/src/results.ts:63–68`) | Den söker bara på id och tar bort `ownerId`. |
| `listResultsFor` (`api/src/results.ts:56–61`) | Det fungerande mönstret, som också skyddas av testet. |
| Loggningen (`api/src/server.ts:14–22`) | Den skriver ut token och måste stängas av i testet. |
| `Results` (`frontend/src/results.tsx:81–83`), `get` (`frontend/src/api.ts:21`) | Frontenden visar redan "Resultatet finns inte." när den får `404`. Det täcks inte av testet, så det kontrolleras manuellt i steg 3. |

## RED-resultat före åtgärden

Det här är **verifierat** 2026-12-13. Regressionstestet kördes mot den befintliga produktionskoden, med omstruktureringen från steg 1 men utan någon åtgärd av F1 eller F8.

**Kommando:**

```sh
docker-compose run --rm --build api-checks
```

Kommandot kör `npm run build && node --test --test-timeout=30000 'checks/*.test.js'` i containern.

**Miljö:**

- Node v24.24.0, hono 4.13.18, jose 6.2.17 och typescript 6.0.3.
- Koden var commit `cee50f8` plus de ändringar från steg 1 och 2 som ännu inte var commitade.
- Kontrollsumman för koden var `d310921b9bcf6cc3` både före och efter körningen, så körningen ändrade ingenting.

**Logg:** Hela utdata finns i [`red-api-tester-2026-12-13.log`](red-api-tester-2026-12-13.log), som den skrevs i terminalen. Den gick igenom ett maskeringsfilter för tokens, `Bearer`-huvuden och testlösenordet, men filtret behövde inte ersätta något, eftersom utdata inte innehöll några sådana uppgifter. Loggen innehåller inte heller några lokala sökvägar eller personnamn.

**Sammanfattning från terminalen:**

```
ℹ tests 73
ℹ suites 8
ℹ pass 12
ℹ fail 61
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 262.160375
```

Slutkoden blev 1.

### Resultat per testfall

**F1, alla 25 kombinationer** (65 testfall):

| Student \ resultat | 01 | 02 | 03 | 04 | 05 |
|---|---|---|---|---|---|
| deltagare-01 | ✔ | ✖ ✖ ✖ | ✖ ✖ ✖ | ✖ ✖ ✖ | ✖ ✖ ✖ |
| deltagare-02 | ✖ ✖ ✖ | ✔ | ✖ ✖ ✖ | ✖ ✖ ✖ | ✖ ✖ ✖ |
| deltagare-03 | ✖ ✖ ✖ | ✖ ✖ ✖ | ✔ | ✖ ✖ ✖ | ✖ ✖ ✖ |
| deltagare-04 | ✖ ✖ ✖ | ✖ ✖ ✖ | ✖ ✖ ✖ | ✔ | ✖ ✖ ✖ |
| deltagare-05 | ✖ ✖ ✖ | ✖ ✖ ✖ | ✖ ✖ ✖ | ✖ ✖ ✖ | ✔ |

- ✔ är testfallet "får läsa sitt eget resultat-NN", och alla 5 är godkända.
- ✖ ✖ ✖ är de tre kontrollerna i ordning: "svaret är 404", "inga resultatdata i svaret" och "samma svar som resultat-99". Alla 60 misslyckades.

**F8** (2 testfall):

- ✖ `resultat-99 ger 404`
- ✔ `resultat-99 ger inget som liknar ett resultat`

**Oförändrat beteende** (6 testfall), alla godkända:

- ✔ `ett anrop utan token ger 401`
- ✔ `översikten för deltagare-NN innehåller bara resultat-NN`, för alla fem konton

### Felorsakerna

Ett skript jämförde varje testfall i loggen med den här planen och läste felmeddelandet för vart och ett av de 61 misslyckade testfallen. Det gav 0 avvikelser.

| Misslyckade testfall | Antal | Faktisk felorsak | Fynd |
|---|---|---|---|
| `… svaret är 404` | 20 | `200 !== 404` | F1: `getResult(c.req.param('id'))` utan `participantId` (`api/src/app.ts:22`) |
| `… inga resultatdata i svaret` | 20 | `svaret ska inte innehålla återkopplingen` | F1, samma rad |
| `… samma svar som resultat-99` | 20 | `200` med hela resultatet mot `200` med "Resultatet finns inte." | F1 och F8 |
| `resultat-99 ger 404` | 1 | `200 !== 404` | F8: svaret saknar statuskod (`api/src/app.ts:23`) |

Inget testfall misslyckades med `401`. Testets tokens godkändes alltså, och felen beror inte på testuppsättningen.

Kontrollen "samma svar som resultat-99" misslyckas i dag på svarets innehåll, eftersom båda anropen ger status 200. Om bara F1 åtgärdades skulle den fortsätta misslyckas på statuskoden, eftersom `resultat-99` fortfarande skulle ge 200. Därför kräver den att båda fynden åtgärdas.

Ett exempel ur loggen, för `deltagare-01` och IG-resultatet `resultat-05`:

```
✖ deltagare-01 och resultat-05: svaret är 404
  200 !== 404
✖ deltagare-01 och resultat-05: inga resultatdata i svaret
  AssertionError [ERR_ASSERTION]: svaret ska inte innehålla återkopplingen
✖ deltagare-01 och resultat-05: samma svar som resultat-99
  actual:   { status: 200, body: { id: 'resultat-05', courseName: 'Gräva guld', grade: 'IG', … } }
  expected: { status: 200, body: { message: 'Resultatet finns inte.' } }
✖ resultat-99 ger 404
  200 !== 404
```

## GREEN-resultat efter åtgärden

Det här är **verifierat** 2026-12-13. Samma regressionstest kördes med samma testdata och förutsättningar som RED-körningen, efter åtgärden i steg 3.

**Åtgärden:**

```diff
 // api/src/results.ts, getResult
-export function getResult(id: string) {
-  const result = results.find((result) => result.id === id)
+export function getResult(id: string, participantId: string) {
+  const result = results.find((result) => result.id === id && result.ownerId === participantId)

 // api/src/app.ts, GET /:id
-    const result = getResult(c.req.param('id'))
-    if (!result) return c.json({ message: 'Resultatet finns inte.' })
+    const result = getResult(c.req.param('id'), c.get('participantId'))
+    if (!result) return c.json({ message: 'Resultatet finns inte.' }, 404)
```

- **F1:** `getResult` söker på både id och `ownerId`, som `listResultsFor` redan gör. Routen skickar med den inloggade studentens id.
- **F8:** Routen svarar `404` när inget resultat hittas.
- **Samma svar:** Någon annans resultat och ett resultat som inte finns går genom samma gren och får samma status och svar.

**Kommando:**

```sh
docker-compose run --rm --build api-checks
```

**Miljö:**

- Node v24.24.0, hono 4.13.18, jose 6.2.17 och typescript 6.0.3, samma som vid RED-körningen. `api/package-lock.json` är oförändrad.
- Koden var commit `cee50f8` plus de ändringar från steg 1–3 som ännu inte var commitade.

**Logg:** Hela utdata finns i [`green-api-tester-2026-12-13.log`](green-api-tester-2026-12-13.log), som den skrevs i terminalen. Loggen söktes igenom efter tokens (`eyJ`), `Bearer`, testlösenordet, lokala sökvägar och personnamn. Sökningen gav 0 träffar, så loggen kopierades oförändrad.

**Sammanfattning från terminalen:**

```
ℹ tests 73
ℹ suites 8
ℹ pass 73
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 199.182083
```

Slutkoden blev 0. Körningen avslutades av sig själv, och kontrollen i `after` gick igenom. En första körning direkt efter ändringen gav samma sammanfattning.

### Jämförelse med RED-körningen

Ett skript jämförde varje testfall i de två loggarna. Båda loggarna har samma 73 testnamn i samma ordning, utan dubbletter.

| Grupp | Testfall | Före åtgärd (RED) | Efter åtgärd (GREEN) |
|---|---|---|---|
| F1, tillåtna kombinationer | 5 | ✔ | ✔ |
| F1, otillåtna: status `404` | 20 | ✖ `200 !== 404` | ✔ |
| F1, otillåtna: inga resultatdata | 20 | ✖ återkopplingen i svaret | ✔ |
| F1, otillåtna: samma svar som `resultat-99` | 20 | ✖ annat svar | ✔ |
| F8, status `404` | 1 | ✖ `200 !== 404` | ✔ |
| F8, inget som liknar ett resultat | 1 | ✔ | ✔ |
| Oförändrat, utan token | 1 | ✔ | ✔ |
| Oförändrat, översikten | 5 | ✔ | ✔ |
| **Summa** | **73** | **12 godkända, 61 misslyckade** | **73 godkända** |

De 61 testfallen som bytte från misslyckat till godkänt är exakt de som misslyckades i RED-körningen. De 12 som gick igenom före åtgärden går fortfarande igenom.

### Testets förväntningar är oförändrade

- **Kontrollsummor:** SHA-256 för `api/checks/results.test.js` (`255634ed5381c2cd…`) och `api/checks/support.js` (`e199accca8258752…`) var desamma före åtgärden och vid GREEN-körningen. `support.js` ändrades efter GREEN-körningen, se avsnittet Mutationskontroll. `results.test.js` är fortfarande oförändrad.
- **Ändringstid:** testfilerna ändrades senast 11:46 och 11:38. RED-loggen skrevs 11:52.
- **Radhänvisningar:** alla åtta hänvisningar till `checks/results.test.js` i RED-loggen pekar på samma `test(...)` och `assert`-rader i dagens fil, till exempel rad 56 `assert.equal(status, 404)` och rad 68 `assert.deepEqual(forbidden, missing)`.
- **Inga testfall hoppas över:** testfilerna innehåller ingen `skip`, `todo` eller `only`. Kontrollerna använder `node:assert/strict`.
- **Testdata:** diffen mot commit i `api/src/results.ts` gäller bara `getResult`. De fem resultaten är oförändrade.
- **Begränsning:** `api/checks/` är inte commitat. Därför finns ingen Git-historik som visar testet vid RED-körningen. Kontrollsummorna togs före åtgärden, inte under RED-körningen.

### Manuell kontroll i appen

Appen byggdes om med `docker-compose up --build -d --wait`. Kontrollen gjordes i webbläsaren, inloggad som deltagare 01.

| Adress | API-svar | Sidan visar |
|---|---|---|
| `/` | `200` | Översikten med Gräva guld, betyg VG |
| `/resultat/resultat-01` | `200` | Det egna resultatet med betyg och återkoppling, som förut |
| `/resultat/resultat-02` | `404` | "Resultatet finns inte." Sidhuvudet med **Logga ut** och länken tillbaka finns kvar. |
| `/resultat/resultat-99` | `404` | Samma sida som för `resultat-02`, utan `RangeError` |
| `/api/results/resultat-99` utan token | `401` | Oförändrat |

Utloggningen fungerade och ledde tillbaka till inloggningssidan.

## Mutationskontroll

Det här är **verifierat** 2026-12-13, efter en kodgranskning av steg 3. Kontrollen visar om regressionstestet märker när de ändrade raderna går sönder.

**Metod:**

- Varje mutation gjordes i en kopia av koden i en tillfällig container från `api-checks`-avbilden. Sedan kördes `npm test` i kopian. Projektets filer ändrades inte.
- Att M3 verkligen kom in i koden kontrollerades i `src/auth.ts` och i den byggda `dist/auth.js`.

**Mutationerna:**

| Mutation | Ändring i kopian |
|---|---|
| M1 | Ägarkontrollen tas bort ur `getResult`: `&& result.ownerId === participantId` (`api/src/results.ts:64`) |
| M2 | Statuskoden tas bort ur routen: `, 404` (`api/src/app.ts:23`) |
| M3 | Ägaren tas från `sub` i stället för `user_id`: `c.set('participantId', String(payload.sub))` (`api/src/auth.ts:39`) |

### Före ändringen: testet märkte inte M3

| Mutation | Godkända | Misslyckade | Fångas? |
|---|---|---|---|
| Ingen mutation | 73 | 0 | – |
| M1 | 13 | 60 | Ja |
| M2 | 52 | 21 | Ja |
| M3 | 73 | 0 | **Nej** |

**Orsak:** `tokenFor` i `api/checks/support.js` satte `sub` till samma sträng som `user_id`. Testet kunde därför inte se vilket av fälten API:t använder. I Dex är `sub` en kodad sträng. Om ägaren hade tagits från `sub` hade alla studenter fått `404` på sitt eget resultat och en tom översikt, men testet hade ändå gått igenom.

**Ändring:** `tokenFor` sätter nu `sub` till `user_id` kodat med base64url. Det är en ändrad rad och en kommentar i `support.js`. Inga förväntningar i `results.test.js` ändrades.

### Efter ändringen: testet märker alla tre

| Mutation | Godkända | Misslyckade | Fångas? |
|---|---|---|---|
| Ingen mutation | 73 | 0 | – |
| M1 | 13 | 60 | Ja |
| M2 | 52 | 21 | Ja |
| M3 | 63 | 10 | **Ja** |

- **M1:** de 60 otillåtna F1-kontrollerna misslyckas.
- **M2:** de 20 statuskontrollerna för F1 och F8:s statuskontroll misslyckas. "Samma svar som `resultat-99`" går igenom, eftersom både främmande och saknade resultat då ger `200` med samma meddelande.
- **M3:** de 5 testfallen "får läsa sitt eget resultat" och de 5 testfallen för översikten misslyckas. Det är precis det som skulle gå sönder för riktiga studenter. De otillåtna kombinationerna går igenom, eftersom inget resultat har ägaren som `sub` ger.

**Regressionstestet efter ändringen av `tokenFor`:**

- `docker-compose run --rm --build api-checks` gav 73 testfall, 73 godkända, 0 misslyckade och 0 överhoppade, kod 0. Testnamnen och ordningen är desamma som i GREEN-körningen.
- `docker-compose run --rm --build frontend-checks` gav 1 godkänt och 0 misslyckade.
- Utdata hade 0 träffar på `eyJ` och `Bearer`.
- SHA-256 för `results.test.js` är fortfarande `255634ed5381c2cd…`. För `support.js` är den nu `38b2a7d14897a31a…`.

## Resultat: förväntat och verifierat

Kolumnen Verifierat fylls bara i när kontrollen faktiskt har körts. Den anger då datum och vad som kördes.

| Kontroll | Förväntat | Verifierat |
|---|---|---|
| Frontendtest före ändringar | 1 godkänt | 2026-12-13: 1 godkänt, 0 misslyckade, 0 överhoppade |
| API-test före ändringar | Finns inte | 2026-12-13: `Missing script: "test"` |
| Typkontroll före ändringar | Godkänd | 2026-12-13: godkänd i frontend och API |
| F1 i den körande appen | – | 2026-12-13: alla fem konton får `200` för alla fem resultat (25 av 25) |
| F8 i den körande appen | – | 2026-12-13: `resultat-99` ger `200` med meddelande |
| Steg 1: flyttad kod oförändrad | Identisk bortsett från indrag och parameternamn | 2026-12-13: identisk vid jämförelse med `diff` |
| Steg 1: typkontroll | Godkänd | 2026-12-13: godkänd i API och frontend |
| Steg 1: frontendtest | 1 godkänt | 2026-12-13: 1 godkänt, 0 misslyckade, 0 överhoppade |
| Steg 1: appen startar | Alla tjänster friska | 2026-12-13: `docker-compose up --build -d --wait` lyckades, `/health` svarar `OK` |
| Steg 1: samma API-svar som förut | Identiska svar | 2026-12-13: 38 av 38 anrop identiska i status, utvalda huvuden och svar, för alla fem konton, utan token och med ogiltig token |
| Steg 1: flödet i webbläsaren | Som i README | 2026-12-13: inloggning, översikt, detaljvy och utloggning fungerar för deltagare 01 |
| Steg 1: F1 och F8 finns kvar | Kan återskapas | 2026-12-13: deltagare 01 ser deltagare 02:s resultat. `/resultat/resultat-99` ger tom sida med `RangeError`. |
| Infrastruktur: `api-checks` utan testfiler | 0 tester, kod 0 | 2026-12-13: 0 tester, kod 0 |
| Infrastruktur: tillfälligt rökprov av `support.js` | Godkänt | 2026-12-13: 6 av 6 godkända på 3 sekunder. Rökprovet låg utanför repot och lades inte till. |
| Steg 2: nytt test mot oåtgärdad kod | 12 godkända, 61 misslyckade | 2026-12-13: 73 testfall, 12 godkända, 61 misslyckade, 0 överhoppade, kod 1. De misslyckade testfallen är de 60 otillåtna F1-kontrollerna och F8:s statuskontroll. Skälen är `200 !== 404`, återkopplingen i svaret och ett annat svar än för `resultat-99`. Inget testfall misslyckades med `401`. En andra körning samma dag gav samma resultat, och alla 73 utfall och 61 felorsaker stämde med planen. Se avsnittet RED-resultat och `red-api-tester-2026-12-13.log`. |
| Steg 2: frontendtest | 1 godkänt | 2026-12-13: 1 godkänt, 0 misslyckade, 0 överhoppade |
| Steg 2: produktionskoden orörd | Inga ändringar i `api/src` | 2026-12-13: bara `api/checks/results.test.js` tillkom. Den körande appen ger samma svar som efter steg 1. |
| Steg 3: nytt test efter åtgärd | 73 godkända | 2026-12-13: 73 testfall, 73 godkända, 0 misslyckade, 0 överhoppade, kod 0. Samma 73 testfall i samma ordning som i RED-körningen. De 61 som misslyckades före åtgärden går igenom, och de 12 som gick igenom gör det fortfarande. En första körning direkt efter ändringen gav samma sammanfattning. Se avsnittet GREEN-resultat och `green-api-tester-2026-12-13.log`. |
| Steg 3: typkontroll | Godkänd | 2026-12-13: `tsc` i `npm test` gick igenom för API:t. Frontenden ändrades inte. |
| Steg 3: frontendtest efter åtgärd | 1 godkänt | 2026-12-13: 1 godkänt, 0 misslyckade, 0 överhoppade |
| Steg 3: testets förväntningar oförändrade | Samma testfiler som i RED-körningen | 2026-12-13: samma kontrollsummor före och efter åtgärden, testfilerna ändrades senast före RED-loggen och alla radhänvisningar i RED-loggen stämmer. Ingen `skip`, `todo` eller `only`. |
| Steg 3: manuell kontroll i appen | "Resultatet finns inte." för `resultat-02` och `resultat-99` | 2026-12-13, inloggad som deltagare 01: `resultat-02` och `resultat-99` gav båda `404` och "Resultatet finns inte.", med sidhuvudet och **Logga ut** kvar och utan `RangeError`. Det egna `resultat-01` gav `200` och visades som förut. Utloggningen fungerade. |
| Mutationskontroll före ändringen av `tokenFor` | Varje mutation ger minst ett misslyckat testfall | 2026-12-13: M1 gav 60 och M2 21 misslyckade. M3 gav 0 misslyckade och fångades inte. |
| Ändrad `tokenFor`: regressionstestet | 73 godkända | 2026-12-13: 73 testfall, 73 godkända, 0 misslyckade, 0 överhoppade, kod 0. Samma testnamn i samma ordning som i GREEN-körningen. `results.test.js` är oförändrad. |
| Ändrad `tokenFor`: frontendtest | 1 godkänt | 2026-12-13: 1 godkänt, 0 misslyckade |
| Mutationskontroll efter ändringen av `tokenFor` | Varje mutation ger minst ett misslyckat testfall | 2026-12-13: M1 gav 60, M2 21 och M3 10 misslyckade. Alla tre fångas. |
| Tokens i testutdata | 0 träffar på `eyJ` och `Bearer` | 2026-12-13, rökprovet, regressionstestet före åtgärden, regressionstestet efter åtgärden och regressionstestet efter ändringen av `tokenFor`: 0 träffar |
| Städning efter testet | Körningen avslutas av sig själv, och `console.info` är återställd | 2026-12-13, regressionstestet: avslutades efter 3 sekunder, och kontrollen i `after` gick igenom. Efter åtgärden avslutades körningen också av sig själv, och kontrollen i `after` gick igenom. |

## Ändringar i version 2

Efter granskningen av version 1 gjordes sex ändringar. Resten av planen är oförändrad.

1. F1 och F8 är separata fynd med en gemensam teknisk åtgärd, och testerna grupperas per fynd.
2. Testet provar alla 25 kombinationer: 5 tillåtna och 20 otillåtna.
3. Varje kontroll är ett eget testfall, så att en misslyckad kontroll inte stoppar de andra.
4. Omstruktureringen och buggrättningen är separata steg, med verifiering efter varje steg.
5. Planen beskriver hur JWKS-servern och mocken städas bort, och hur testutdata kontrolleras så att inga tokens finns där.
6. Förväntade och verifierade resultat redovisas i separata kolumner.

## Rättelser efter steg 1

1. Version 2 påstod att `--test-timeout` får en server som aldrig stängs att ge ett misslyckat test. Det stämde inte när det provades. Avsnittet Städning beskriver nu vad som faktiskt händer och hur städningen kontrolleras i stället.
2. Uppbyggnaden av nyckelservern, tokens och mocken av loggen ligger i `api/checks/support.js` och inte direkt i testfilen. Mocken återställs med `mock.restore()` för just den mocken i stället för `mock.restoreAll()`.

## Ändringar efter steg 3

1. En kodgranskning av steg 3 visade att testet inte märkte om ägaren togs från `sub` i stället för `federated_claims.user_id`. `tokenFor` i `api/checks/support.js` sätter nu ett `sub` som skiljer sig från `user_id`. Inga förväntningar i `results.test.js` ändrades.
2. Planen har fått avsnittet Mutationskontroll, som visar vilka fel i de ändrade raderna testet fångar, före och efter ändringen av `tokenFor`.
