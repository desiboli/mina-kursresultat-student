# Dokumentationsunderlag: F3

Underlaget bygger på koden, testkörningarna och kontrollerna i appen 2026-12-13. Alla tider är svensk tid. Token och andra skyddsvärda uppgifter är maskerade i all utdata som återges här. Loggarna i `underlag/F3/` gick genom ett maskeringsfilter, men de innehöll inga token, lösenord eller e-postadresser redan före filtreringen. **[KOMPLETTERA]** markerar det jag själv behöver fylla i.

## 1. Problembeskrivning

**F3 (Hög):** API:t skriver hela `Authorization`-huvudet i loggen, alltså studentens åtkomsttoken. Den som kan läsa loggen kan använda token för att anropa API:t som studenten tills den går ut.

## 2. Reproduktionssteg

Starta appen med `docker-compose up --build -d --wait`. Alla konton har lösenordet `Kursdemo2026!`.

1. Logga in som `deltagare01@example.test` på <http://localhost:5173>.
2. Kör `docker-compose logs api`.
3. Kopiera token från en rad och anropa API:t med den: `curl -i -H "Authorization: Bearer <token>" http://localhost:5173/api/results/resultat-01`.

Det går också att reproducera utan inloggning: `curl -H "Authorization: Bearer F3-PROV-inte-en-token" http://localhost:5173/api/results/resultat-01` och sedan `docker-compose logs api`.

*Observerat av mig (avsnitt 1.3):* Raderna innehöll `"authorization":"Bearer eyJhbGciOiJS…"`. **[KOMPLETTERA: datum och kodläge för min observation, och om jag gjorde steg 3.]**

*Kontrollerat av AI 2026-12-13 på `8bc61c1`, i appen som då körde:*

- API-loggen hade 20 rader. 19 av dem innehöll en hel token (`Bearer eyJ…`). Statusarna var `200` 10 gånger, `404` 7 gånger och `401` 3 gånger.
- Ett anrop utan huvud gav en rad utan fältet `authorization`.
- Två rader med `401` innehöll en token som API:t hade avvisat, eftersom den saknade `federated_claims`. Den token innehöll namn och e-postadress.
- Innehållet i token gick att läsa: `name`, `sub` och `federated_claims.user_id`. Varje token gällde i 30 minuter.
- Kl. 18:35 gav anropet med `Bearer F3-PROV-…` svaret `401`, och loggen fick raden `{"method":"GET","path":"/api/results/resultat-01","status":401,"authorization":"Bearer F3-PROV-…"}`.
- Alla token i loggen hade gått ut, så steg 3 gjordes inte med en riktig token.
- Loggarna från nginx och Dex innehöll inga rader med `Bearer`.

## 3. Grundorsak

Radnumren gäller `api/src/app.ts` på `60a257f`. Filen är oförändrad sedan `8bc61c1`. På `13e5d53` låg samma kod i `api/src/server.ts:14–22`.

- **Loggningen skriver huvudet.** Mellanvaran i `createApp` skriver `authorization: c.req.header('Authorization')` till loggen (`api/src/app.ts:15`). Värdet varken maskeras eller filtreras.
- **Alla anrop loggas.** Mellanvaran (`app.ts:9–17`) registreras före `requireAccessToken` (rad 19) och skriver raden efter `await next()`. Därför loggas huvudet också när svaret är `401` eller `404`.
- **Inget test kunde upptäcka felet.** API-testet stängde av `console.info` med kommentaren "API:t loggar Authorization-huvudet" (`api/checks/support.js`, före ändringen).

## 4. Konsekvens och prioritering

| Fynd | Allvar | Konsekvens enligt avsnitt 1.3 |
|---|---|---|
| F3 | Hög | Alla studenter som har loggat in. Den som kan läsa loggen kan utge sig för att vara en student som nyligen har använt appen, upp till 30 minuter efter inloggningen. |

Två observationer hör till konsekvensen:
- **Efter F1-åtgärden räcker en token bara till den studentens egna resultat.** I loggen gav deltagare 01:s token `404` för `resultat-02` till `resultat-05`.
- **Även en token som har gått ut avslöjar namn och användar-id.**

**[KOMPLETTERA: min prioriteringsordning och motivering, avsnitt 2.1.]**

## 5. Vald lösning

- **Så fungerar den:** fältet `authorization` är borttaget ur loggraden. Loggningen finns kvar på samma plats och skriver `method`, `path` och `status` för alla anrop, också de som får `401`.
- **Inloggningskontrollen, routerna och frontenden ändrades inte.**
- **Alternativen som togs upp i lösningsförslaget men valdes bort:**
  - logga studentens id (`participantId`) i stället för huvudet
  - logga bara att ett huvud finns
  - flytta loggningen efter inloggningskontrollen. Det löser inte felet, eftersom token fortfarande loggas för `200` och `404`.
  - Honos inbyggda `logger()`
  - ett loggbibliotek med maskering, till exempel pino

**[KOMPLETTERA: varför jag valde den här lösningen.]**

## 6. Ändrade filer och funktioner

| Fil | Funktion | Ändring | Steg |
|---|---|---|---|
| `api/src/app.ts:15` | `createApp`, loggningsmellanvaran | Raden `authorization: c.req.header('Authorization'),` är borttagen | Åtgärd |
| `api/checks/support.js` | `startTestApi` | Loggen är fortfarande avstängd, men det som skrivs med `debug`, `info`, `log`, `warn` och `error` sparas. Nya funktioner: `rejectedTokenFor`, `authorizationFor` och `requestWithLog`. `stop` återställer alla loggfunktioner. Kommentaren om att API:t loggar huvudet är ändrad. `tokenFor` och `get` är oförändrade. | Test |
| `api/checks/logging.test.js` (ny) | – | Regressionstest med 9 anrop och 17 testfall | Test |

`results.test.js`, `auth.ts`, `results.ts`, frontenden, `compose.yaml`, Dockerfile och README ändrades inte.

`requestWithLog` byter ut token, payload-delen och signaturen mot markörer innan loggraderna lämnar `support.js`. Därför hamnar ingen token i testutdata, inte heller när ett test misslyckas.

## 7. Verifiering före ändring (RED)

- **Utgångsläge kl. 19:31 på `00a3245`:** frontendtestet gav 4 godkända och API-testet 73 godkända. Inga misslyckades, och inga hoppades över. Hela utdata finns i `baslinje-frontend-tester-2026-12-13.log` och `baslinje-api-tester-2026-12-13.log`.
- **Kommando:** `docker-compose run --rm --build api-checks`. Dessutom kördes bara den nya filen med `docker-compose run --rm --build api-checks sh -c 'npm run build && node --test checks/logging.test.js'`.
- **Miljö:** Node v24.24.0, hono 4.13.18, jose 6.2.17 och typescript 6.0.3.
- **Resultat kl. 20:08:**

  | Körning | Tester | Godkända | Misslyckade | Överhoppade | Slutkod |
  |---|---|---|---|---|---|
  | Hela API-sviten | 90 | 82 | 8 | 0 | 1 |
  | Bara `logging.test.js` | 17 | 9 | 8 | 0 | 1 |

  | Testfall | Utfall i de 9 fallen |
  |---|---|
  | Loggen innehåller inte token | ✖ i alla 8 fall med ett huvud. Raden var till exempel `{"method":"GET","path":"/api/results","status":200,"authorization":"Bearer [TOKEN]"}`. |
  | Loggen visar GET, sökvägen och status | ✔ i alla 9 fall |

  Alla 8 fel hade meddelandet "token eller delar av den ska inte finnas i loggen". Fallen med `200`, `404` och `401` läckte alla. Hela utdata finns i `red-api-tester-2026-12-13.log` och `red-api-tester-isolerad-2026-12-13.log`.

**Felet beror på fyndet och inte på testet:**
- `tsc` gav 0 fel, och alla 17 testfall kördes. Inget fel var ett `SyntaxError`, och inget testfall avbröts.
- Testet för loggraden gick igenom i alla 9 fall. Varje anrop gav alltså rätt status och exakt en loggrad.
- Markören `[TOKEN]` ersätter bara den exakta token som skickades i anropet.
- Fallet utan huvud gick igenom.
- Den isolerade körningen och hela sviten gav samma utfall per testfall i tre körningar.

## 8. Verifiering efter ändring (GREEN)

- **Resultat kl. 20:12 och 20:13 med samma kommandon och miljö:**

  | Körning | Tester | Godkända | Misslyckade | Överhoppade | Slutkod |
  |---|---|---|---|---|---|
  | Hela API-sviten | 90 | 90 | 0 | 0 | 0 |
  | Bara `logging.test.js` | 17 | 17 | 0 | 0 | 0 |

- **Jämförelse per testfall med RED:** namnen och ordningen är desamma. 8 testfall gick från ✖ till ✔, 82 gick igenom i båda körningarna, och inget gick från ✔ till ✖.
- **Testets förväntningar är oförändrade.**
  - `logging.test.js` hade kontrollsumman `54231149b1c41cc7` och `results.test.js` `255634ed5381c2cd`, både före och efter åtgärden.
  - RED-loggens radhänvisningar (`logging.test.js:83` och `:86`) pekar på samma assert.
  - Det finns ingen `skip`, `todo` eller `only`.
  - I `support.js` ändrades bara en kommentar efter RED-körningen. Filen var inte commitad, så det bygger på ändringshistoriken i sessionen.
- **Loggraden för samma anrop:**

  | | Före | Efter |
  |---|---|---|
  | Giltig token | `{"method":"GET","path":"/api/results","status":200,"authorization":"Bearer [TOKEN]"}` | `{"method":"GET","path":"/api/results","status":200}` |
  | Utgången token | `{…,"status":401,"authorization":"Bearer [TOKEN]"}` | `{"method":"GET","path":"/api/results","status":401}` |

Hela utdata från körningarna kl. 20:13 finns i `green-api-tester-2026-12-13.log` och `green-api-tester-isolerad-2026-12-13.log`.

## 9. Regressionstestning

- **Slutkörning kl. 20:26:**

  | Kontroll | Före (19:31) | Efter (20:26) |
  |---|---|---|
  | Frontendtestet | 4 godkända | 4 godkända, 0 misslyckade, 0 överhoppade |
  | API-testet | 73 godkända | 90 godkända, 0 misslyckade, 0 överhoppade |

  De 73 befintliga API-testfallen och de 4 frontendtestfallen hade samma utfall som före ändringen. De 17 nya testfallen gick igenom. Hela utdata finns i `slutkorning-frontend-tester-2026-12-13.log` och `slutkorning-api-tester-2026-12-13.log`.
- **Mutationskontroll:** fel lades in i en kopia av koden i en tillfällig container. Alla mutanter byggdes utan fel från `tsc`. Inga testfall utanför F3 misslyckades.

  | Mutation | Misslyckade testfall |
  |---|---|
  | M1: raden `authorization` tillbaka, alltså RED-körningen | 8. Token fanns i loggen. |
  | M2: loggningen borttagen | 9. Ingen loggrad. |
  | M3: raden `authorization` tillbaka och loggningen flyttad efter inloggningskontrollen | 9: 4 med token i loggen (`200` och `404`), 5 utan loggrad (`401`) |
  | M3b: den åtgärdade koden med loggningen flyttad efter inloggningskontrollen | 5. Ingen loggrad för `401`. |

  Varje loggfil visar mutationen som en diff före testutdata: `mutation-M2-2026-12-13.log`, `mutation-M3-2026-12-13.log` och `mutation-M3b-2026-12-13.log`. M1 är RED-körningen.

- **Ombyggnad kl. 20:21** med `docker-compose up --build -d --wait`:
  - API-containern skapades om, och den gamla containern togs bort tillsammans med sin logg. Loggen hade 58 rader, varav 56 med en riktig token.
  - Den nya containerns `dist/app.js` innehöll inte `authorization`.
  - Kl. 20:22 gav tre anrop med `Bearer F3-PROV-…` och ett anrop utan huvud svaret `401`. Loggen fick fyra rader utan token.

## 10. Manuell verifiering

**Min egen kontroll:** **[KOMPLETTERA: datum, webbläsare och version, vad jag gjorde i varje steg, vad jag såg, skärmbildernas filnamn och eventuella avvikelser.]**

API- och Dex-loggarna visar följande för tiden 20:24–20:31:
- `/api/results` gav `200` och `resultat-01` `200`.
- `resultat-02` och `resultat-99` gav `404`.
- Kl. 20:31:28 loggade deltagare 01 in på nytt via Dex.
- Ingen rad innehöll någon token.

Min skärmbild av loggen i Docker Desktop visar raderna `{"method":"GET","path":"/api/results","status":200}` och `{"method":"GET","path":"/api/results/resultat-01","status":200}`.

**Kompletterande kontroll gjord av AI kl. 20:36–20:37,** med Chrome 158 i en isolerad webbläsarkontext:

- **Förutsättningar:** `HEAD` var `60a257f` med ändringen ocommitad. Alla tre tjänsterna var `healthy`, och `dist/app.js` i API-containern innehöll inte `authorization`.
- **Påhittat huvud:** `curl` med `Authorization: Bearer F3-PROV-manuell` gav `401`. Loggen fick raden `{"method":"GET","path":"/api/results","status":401}`, och `F3-PROV` förekom 0 gånger.
- **Utan token:** `curl -i http://localhost:5173/api/results` gav `401` med `www-authenticate: Bearer` och `cache-control: no-store`.
- **Deltagare 05:**
  - Översikten och detaljvyn visade båda Gräva guld med betyget IG. Betyget hade klassen `grade grade--ig` och samma färg i båda vyerna.
  - `GET /api/results` och `GET /api/results/resultat-05` gav `200`.
  - Utloggningen fungerade, och **Logga in** ledde till Dex inloggningsformulär.
- **Hela API-loggen:** `docker-compose logs api | grep -ciE 'Bearer|eyJ|authorization'` gav `0` för 21 anropsrader.
- **Det som inte visades direkt:** att webbläsaren skickar `Authorization` visas bara av `200`-svaren. Huvudena lästes inte, för att ingen token skulle hamna i utdata.
- **AI:s skärmbilder:** `ai-01-oversikt-deltagare05.png` och `ai-02-detalj-deltagare05.png`. De visar inga token.

## 11. AI:s bidrag

AI-assistenten var Claude Code.

- **Analys och plan:**
  - AI analyserade F3 i koden och i den körande appens loggar.
  - AI körde testerna för utgångsläget och skrev planen för regressionstestet.
- **Test och åtgärd:** varje steg gjordes efter mitt godkännande.
  - AI skrev regressionstestet och ändringarna i `support.js`.
  - AI körde RED-körningen och kontrollerade felorsaken.
  - AI skrev ett lösningsförslag med alternativ och genomförde den rekommenderade lösningen.
- **Verifiering:**
  - AI körde GREEN-körningen, slutkörningen och mutationskontrollen.
  - AI gjorde kodgranskningen och slutgranskningen.
  - AI byggde om appen och kontrollerade den med `curl`.
  - AI skrev instruktionen för manuell verifiering, gjorde de kompletterande stegen i avsnitt 10 och skrev det här underlaget.
- **Fel som AI gjorde och rättade:**
  - I analysen skrev AI att loggarna från nginx och Dex inte innehöll några token. AI hade bara sökt efter `Bearer`. När jag skickade min skärmbild visade det sig att nginx loggar inloggningens `code` och `state`, och att Dex loggar e-postadress och användarnamn. Se avsnitt 12.
  - Det första provet efter ombyggnaden gjorde inga anrop. Skriptet använde variabeln `path`, som i zsh ersätter sökvägen till programmen. Provet gjordes om innan resultatet redovisades.
  - Lösningsförslaget beskrev mutationen M3 på två olika sätt. Därför kördes båda varianterna, M3 och M3b.
- **[KOMPLETTERA: hur jag granskade AI:s förslag och ändringar, och vilka beslut som var mina.]**

## 12. Kvarvarande risker

1. **Inget är commitat.** När underlaget skrevs var ändringen i `app.ts` och `support.js` inte commitad, och `api/checks/logging.test.js` och `underlag/F3/` var inte spårade i Git. Kontrollera med `git status` innan zip-filen skapas.
2. **Dokumentationen är inte uppdaterad.**
   - "Åtgärdat?" för F3 i 1.2 saknar fortfarande svar.
   - Avsnittet om F3 i 1.3 hänvisar till `server.ts:20` och till ett reproduktionssteg som bygger på F1.
   - `underlag/F1/dokumentationsunderlag-F1-F8.md` säger "F3: token loggas fortfarande".
3. **Begränsningar i testerna.**
   - Testet hittar hela token, hela payload-delen och hela signaturen, men inte en delvis loggad token.
   - Svaren `503` och `500` och andra metoder än `GET` är inte testade.
   - Testet använder egna token och inga riktiga token från Dex.
   - Testet förutsätter en loggrad i JSON-format per anrop.
   - Alla loggfunktioner är avstängda i API-testerna, så ett stackspår vid `500` syns inte.
4. **Andra uppgifter finns i loggarna.**
   - Nginx loggar inloggningens återanropsadress med `code` och `state`. Loggen hade 9 sådana rader när AI räknade dem efter min kontroll. PKCE är påslaget i `dex/config.yaml`.
   - Dex loggar `user_id`, användarnamn och e-postadress vid varje inloggning. Loggen hade 46 sådana rader vid samma tillfälle.
   - Ingen av dem är en åtkomsttoken, och ingen av dem ändrades.
5. **Närliggande fynd finns kvar.**
   - **F4:** rutinen i `ARBETSSATT.md` är en annan väg ut för token.
   - **F12:** en token gäller i upp till 30 minuter efter utloggningen.
   - **F14:** varje klick ger två anrop och därför två loggrader.
6. **Loggen visar inte vem som gjorde anropet.** Fältet togs bort utan ersättning.
