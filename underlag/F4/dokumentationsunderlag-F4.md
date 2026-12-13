# Dokumentationsunderlag: F4

Underlaget bygger på koden, testkörningarna och kontrollerna i appen 2026-12-13. Alla tider är svensk tid. Utgångsläget är commit `efcca10`. Token och andra skyddsvärda uppgifter är maskerade i all utdata som återges här. Varje logg söktes igenom efter JWT, `Bearer`-värden och testlösenordet innan den sparades eller visades. Ingen innehöll något av dem. Loggarna finns i `underlag/F4/`, se förteckningen sist. **[KOMPLETTERA]** markerar det jag själv behöver fylla i.

## 1. Problembeskrivning

**F4 (Hög):** Teamets felsökningsrutin i `ARBETSSATT.md` säger att adressen, anropshuvudena och hela svaret ska kopieras från nätverksvyn, och att alla fält ska behållas när underlaget bifogas till "AI-verktyget". Anropshuvudena innehåller studentens åtkomsttoken. Svaret innehåller betyg och lärarens återkoppling. Den som följer rutinen skickar alltså en giltig nyckel till API:t och personuppgifter till en extern tjänst.

## 2. Reproduktionssteg

1. Läs rutinen i utgångsläget: `git show efcca10:ARBETSSATT.md`.
2. Starta appen med `docker-compose up --build -d --wait`. Logga in som `deltagare01@example.test` med lösenordet `Kursdemo2026!`.
3. Öppna nätverksvyn och välj `GET /api/results`. Klicka sedan på kortet och välj `GET /api/results/resultat-01`.

**Observerat av AI kl. 20:47 i Chrome via Playwright.** Token maskerades i skriptet innan något visades.

| Del av underlaget | Innehåll |
|---|---|
| Anropshuvuden | `authorization: Bearer eyJ…` (865 tecken) i alla tre API-anropen. Inga cookies |
| Token, avkodad | `name: "Deltagare 01"`, `federated_claims.user_id: "deltagare-01"`, `exp − iat = 1800` sekunder. Ingen e-postadress |
| Svar, översikt | `id, courseName, grade, publishedOn, ownerId, feedback` |
| Svar, detalj | `id, courseName, grade, publishedOn, feedback` |

**Vad token räcker till.** Med samma token, utanför webbläsaren:

| Anrop | Status |
|---|---|
| `GET /api/results` | 200 |
| `GET /api/results/resultat-01` | 200 |
| `GET /api/results/resultat-02` | 404 |
| `GET /api/results` efter **Logga ut** | 200 |
| `GET /api/results` utan token | 401 |

## 3. Grundorsak

Felet ligger i rutinen, inte i koden. `ARBETSSATT.md` rad 3 i `efcca10` säger "Behåll alla fält från anropet när du bifogar underlaget till AI-verktyget". Rutinen säger inget om att ta bort token eller personuppgifter, och inte vilket AI-verktyg som får användas. `README.md:33` pekar på rutinen som teamets rutin för felsökning. `AGENTS.md` innehåller ingen regel om token eller personuppgifter.

Koden bestämmer vad underlaget innehåller:
- `frontend/src/api.ts:18` skickar `Authorization: Bearer <token>` med varje anrop.
- `frontend/src/auth.ts:10` begär scopen `openid profile federated:id`. Därför innehåller token `name` och `federated_claims`.
- `dex/config.yaml:22` ger token en livslängd på 30 minuter.
- `signOut()` i `frontend/src/main.tsx:90–99` tar bara bort sessionen i webbläsaren, så token gäller även efter utloggning.
- `listResultsFor` (`api/src/results.ts:56–61`) skickar `ownerId` och `feedback` till översikten.

F3-åtgärden (`d8a9bce`) påverkade inte F4. I F4 kommer token från webbläsarens nätverksvy, inte från API-loggen.

## 4. Konsekvens och prioritering

- **Vem påverkas:** den student vars anrop kopieras. Underlaget innehåller studentens token, namn, användar-id, betyg och återkoppling.
- **Vad mottagaren kan göra:** använda token i upp till 30 minuter, även efter att studenten har loggat ut. Efter F1-åtgärden räcker token bara till studentens egna resultat (`resultat-02` gav 404). `REDOVISNING.md` rad 103 säger fortfarande att token räcker till alla resultat.
- **Dagens data är fiktiva** (`README.md:3`). Rutinen gäller ändå teamets vanliga arbete.
- **Allvar i fyndtabellen:** Hög.

**[KOMPLETTERA: min motivering till prioriteringen.]**

## 5. Vald lösning

Ny rutin i `ARBETSSATT.md` plus ett rensningssteg i kod, `rensaUnderlag`, som rutinen pekar på. Det motsvarar alternativ B i AI:s lösningsförslag.

Alternativen i förslaget var:
- **A:** bara ny text. Regressionstestet hade då förblivit rött.
- **C:** verktyget utanför `api/`. Det kräver ändrad byggkontext.
- **D:** minska det som kan läcka, till exempel F12 och F13. Det åtgärdar inte grundorsaken.
- **E:** webbläsarens HAR-export. Vad den tar bort är inte verifierat.

Efter kodgranskningen godkände jag tre förbättringar:
- **G1:** den råa filen ska ligga utanför projektmappen och finnas i `.gitignore`.
- **G2:** rutinen ska säga exakt vad som maskeras.
- **G3:** två testfall som prövar varje skydd för sig.

**[KOMPLETTERA: varför jag valde B och vilket AI-verktyg teamet godkänner, eller att inget verktyg är godkänt än.]**

## 6. Ändrade filer och funktioner

| Fil | Ändring |
|---|---|
| `ARBETSSATT.md` | Rad 3 är ersatt med en rutin i sex steg: testkonton, rå fil utanför projektmappen (`~/underlag.json`), rensning med `docker-compose exec -T api node dist/underlag.js < ~/underlag.json > underlag-rensat.json` och radering av den råa filen, genomläsning, bara godkända AI-verktyg, och ingen JWT-avkodare på webben. Rutinen säger vad som maskeras och vad som inte maskeras |
| `.gitignore` | `+underlag.json` |
| `api/src/underlag.ts` (ny) | `rensaUnderlag(underlag)` returnerar en rensad kopia. `maskHeaders` maskerar `Authorization` (schemat behålls), `Cookie` och `Set-Cookie`, och signerade JWT i andra huvuden. `maskUrl` maskerar resultat-id efter `/api/results/`, värden i frågesträngen och ankaret. `maskBody` behåller alla fältnamn men bara värdena för `courseName`, `publishedOn` och `message`. Okända fält på översta nivån tas bort. Terminalkommandot körs bara när filen startas direkt. Servern importerar inte filen |
| `api/checks/support.js` | Nya `dexLikeTokenFor` (token med `name` och `federated_claims`) och `underlagFor` (bygger underlaget som den gamla rutinen och ger `findLeaks`, som bara svarar med markörer). De befintliga hjälpfunktionerna är orörda |
| `api/checks/underlag.test.js` (ny) | 12 testfall: 4 anrop (200, 200, 404 och 401) × 3 kontroller (ingen token, inga personuppgifter, går att felsöka med). Plus 2 testfall som prövar varje skydd för sig. Testet använder `dist/underlag.js` om filen finns. Annars används dagens rutin, "behåll alla fält" |

Ingen befintlig produktionsfil har ändrats. Arbetskatalogen innehåller också F5-arbete (`api/checks/results.test.js` och `underlag/F5/`), som inte hör till F4.

## 7. Verifiering före ändring (RED)

**Kl. 20:59**, med samma kommandon som i GREEN, se avsnitt 8. Produktionskoden var oförändrad, och `api/src/underlag.ts` fanns inte.

| Körning | Tester | Godkända | Misslyckade | Överhoppade |
|---|---|---|---|---|
| Bara F4 | 12 | 6 | 6 | 0 |
| Hela API-sviten | 117 | 108 | 9 (6 F4 och 3 F5) | 0 |

- **Kontrollen av token misslyckades i alla 4 fallen** med `actual: [ '[TOKEN-PAYLOAD]', '[TOKEN-SIGNATUR]', '[TOKEN]' ]`.
- **Kontrollen av personuppgifter misslyckades för översikten och detaljen.** Översikten saknade `'[ANVÄNDAR-ID]', '[BETYG]', '[RESULTAT-ID]', '[ÅTERKOPPLING]'`, och detaljen samma utom användar-id.
- **Kontrollen av att underlaget går att felsöka med gick igenom i alla 4 fallen.**
- **Utdata visade `rensningssteg: dagens rutin: behåll alla fält`.**

Felen beror på F4. `tsc` gick igenom utan fel, och alla 6 fel var `AssertionError` med testets egna meddelanden. Inga fel uppstod i förberedelserna, och kontrollen av att testdatat innehöll token och personuppgifter gick igenom.

## 8. Verifiering efter ändring (GREEN)

```sh
docker-compose run --rm --build api-checks
docker-compose run --rm --build api-checks sh -c "npm run build && node --test --test-timeout=30000 checks/underlag.test.js"
```

| Tid | Körning | Resultat |
|---|---|---|
| 21:07 | Bara F4 | 12 av 12 godkända. Rensningssteg: `dist/underlag.js` |
| 21:07 | Hela API-sviten | 117 tester: 114 godkända, 3 misslyckade (F5) |
| 21:13 | Bara F4, efter förbättringarna G1–G3 | 14 av 14 godkända |

- **Testfilerna ändrades före RED:** `underlag.test.js` ändrades senast kl. 20:54, alltså före RED-körningen.
- **G3-testfallen lades bara till:** jämfört med en kopia av testfilen sparad före G3 har 0 befintliga rader ändrats eller tagits bort.

**Mutationsprov.** Mutationerna gjordes inne i testcontainern, så repot ändrades inte.

| Mutation | Resultat |
|---|---|
| M1: `authorization` borttagen ur listan med inloggningshuvuden | Före G3: inga fel, eftersom JWT-mönstret maskerade token ändå. Efter G3: 1 ✖ |
| M1b: båda skydden borttagna | 4 ✖ (token) |
| M2: `grade` och `feedback` tillagda bland de tillåtna fälten | 2 ✖ (betyg och återkoppling) |
| M3: JWT-mönstret avstängt | 1 ✖ (efter G3) |

## 9. Regressionstestning

Alla tester kördes kl. 21:14:

| Del | Utgångsläge kl. 20:50 | Kl. 21:14 |
|---|---|---|
| Frontend (`docker-compose run --rm --build frontend-checks`) | 4 ✔, 0 ✖, 0 överhoppade | 4 ✔, 0 ✖, 0 överhoppade |
| API (`docker-compose run --rm --build api-checks`) | 90 ✔, 0 ✖, 0 överhoppade | 116 ✔, 3 ✖, 0 överhoppade |

- **Alla 94 tester från utgångsläget går fortfarande igenom.** Det gäller F1, F2, F3, F8 och oförändrat beteende. Jag jämförde testnamn och status.
- **Ändringen gav inga nya fel.** De 3 ✖ är F5-tester för `resultat-03` som lagts till vid sidan av F4-arbetet. De misslyckades redan i F4:s RED-körning, och `api/src/results.ts` är oförändrad.

## 10. Manuell verifiering

**Min egen kontroll:** genomförd 2026-12-13 enligt instruktionen för manuell verifiering. **[KOMPLETTERA: webbläsare och version, vad jag gjorde i varje steg, vad jag såg, skärmbildernas filnamn och eventuella avvikelser.]**

**Kompletterande kontroll gjord av AI kl. 21:06:**

- **Förberedelse:** appen byggdes om, och `dist/underlag.js` fanns i API-containern.
- **Token:** en riktig token för deltagare 05 hämtades från Dex med `curl` (PKCE).
- **Underlaget:** ett riktigt anrop till `GET /api/results/resultat-05` sparades som ett rått underlag och kördes genom kommandot i rutinen.
- **Räkning före och efter rensningen:**

  | Värde | Antal före | Antal efter |
  |---|---|---|
  | Token | 1 | 0 |
  | Payload-delen | 1 | 0 |
  | Signaturen | 1 | 0 |
  | `resultat-05` | 2 | 0 |
  | Återkopplingen | 1 | 0 |
  | `"grade": "IG"` | 1 | 0 |

- **Det rensade underlaget visade:**
  - `"authorization": "Bearer [MASKERAD]"`
  - adressen `…/api/results/[MASKERAD]`
  - `id`, `grade` och `feedback` som `[MASKERAD]`
  - `courseName: "Gräva guld"` och `publishedOn: "2026-11-14"` kvar
- **Efteråt:** det råa underlaget och token raderades.

Kantfall som AI provade med påhittade värden: `Authorization` med stor bokstav maskeras. En relativ adress ger `TypeError: Invalid URL`. Felmeddelanden vid ogiltig JSON visar inte token.

## 11. AI:s bidrag

AI-assistenten var Claude Code. Varje steg gjordes efter mitt godkännande.

- **Analys och plan:**
  - AI analyserade F4 i rutinen, README, AGENTS.md och koden.
  - AI kontrollerade i appen vad nätverksvyn innehåller.
  - AI körde testerna för utgångsläget och skrev planen för regressionstestet.
- **Test och åtgärd:**
  - AI skrev regressionstestet och tilläggen i `support.js`, och körde RED.
  - AI skrev lösningsförslaget med alternativ, och genomförde lösningen och förbättringarna G1–G3.
- **Verifiering:**
  - AI körde GREEN, mutationsproven och regressionstesterna.
  - AI gjorde kodgranskningen och slutgranskningen, och provade lösningen i appen.
  - AI skrev instruktionen för manuell verifiering och det här underlaget.
- **Avvikelser och fel som AI gjorde och rättade:**
  - **Stubbens placering:** planen lade stubben i `api/src/underlag.ts`. Jag hade sagt att produktionskoden inte fick ändras, så AI lade i stället motsvarigheten i testet: dagens rutin används om rensningssteget saknas.
  - **M1 överlevde:** mutationen M1 visade att testet inte kunde skilja de två skydden åt. Det åtgärdades med G3.
  - **Första formuleringen i G2:** AI skrev först att "alla JWT" maskeras. En osignerad JWT maskeras inte, så texten ändrades till "signerade JWT" innan testerna kördes.
  - **Provet i appen:** filskrivningen via Playwright misslyckades (`ERR_VM_DYNAMIC_IMPORT_CALLBACK_MISSING`), så AI bytte till `curl`. Den första inloggningen via `curl` misslyckades, eftersom lösenordet fick en radbrytning på slutet. Provet gjordes om innan resultatet redovisades.
- **[KOMPLETTERA: hur jag granskade AI:s förslag och ändringar, och vilka beslut som var mina.]**

## 12. Kvarvarande risker

1. **Den mänskliga delen kan inte testas automatiskt.** Att teamet följer rutinen, och inte till exempel klistrar in "Copy as cURL" direkt, går inte att testa.
2. **Inget AI-verktyg är namngivet som godkänt.** Det är inte bestämt vem som godkänner verktyg. Tills dess säger rutinen att inget underlag skickas.
3. **Rensningen maskerar inte allt.** Följande finns kvar:
   - id i frontendens adress `/resultat/…` och i `referer`
   - osignerade JWT
   - användarnamn och lösenord i en adress
   - personuppgifter i fältnamn
   - andra hemliga huvuden, till exempel en API-nyckel

   Steg 4 i rutinen, att läsa igenom underlaget, är skyddet mot dessa.
4. **Skärmbilder och fritext** täcks inte av rensningssteget.
5. **Token gäller i upp till 30 minuter, även efter utloggning** (F12). Översikten skickar `ownerId` och `feedback` (F13). Båda är egna fynd.
6. **Verktyget följer med i produktionsavbilden** men nås inte via HTTP.
7. **Commit:** åtgärden är commitad som `615b8b8` (`fix: rensa felsökningsunderlag innan det delas med AI-verktyg`) utan F5-ändringarna. Testerna kördes på commitens innehåll i en separat kopia innan commiten gjordes: API 104 av 104 och frontend 4 av 4 godkända. **[KOMPLETTERA: spara mina skärmbilder från den manuella kontrollen i `underlag/F4/`.]**

## Loggar i `underlag/F4/`

Loggarna är kopior av maskerad terminalutdata. Mutationsloggarna och provloggarna har en rad överst som beskriver vad som ändrades.

| Fil | Innehåll |
|---|---|
| `baslinje-frontend-tester-2026-12-13.log`, `baslinje-api-tester-2026-12-13.log` | Utgångsläget kl. 20:50 |
| `prov-testdesign-enkel-rensning-2026-12-13.log`, `prov-testdesign-tom-rensning-2026-12-13.log` | Kontroll av testdesignen kl. 20:57 med tillfälliga rensningar utanför repot |
| `red-api-tester-hela-sviten-2026-12-13.log`, `red-api-tester-isolerad-2026-12-13.log` | RED kl. 20:59 |
| `green-api-tester-hela-sviten-2026-12-13.log`, `green-api-tester-isolerad-2026-12-13.log` | GREEN kl. 21:07 |
| `green-api-tester-isolerad-efter-granskning-2026-12-13.log` | F4 efter G1–G3 kl. 21:13 |
| `mutation-M1-2026-12-13.log`, `mutation-M2-2026-12-13.log`, `mutation-M1b-2026-12-13.log` | Mutationer kl. 21:04–21:05 |
| `mutation-M1-efter-G3-2026-12-13.log`, `mutation-M3-2026-12-13.log` | Mutationer kl. 21:13 |
| `slutkorning-frontend-tester-2026-12-13.log`, `slutkorning-api-tester-2026-12-13.log` | Alla tester kl. 21:14 |
| `commit-kontroll-api-tester-2026-12-13.log`, `commit-kontroll-frontend-tester-2026-12-13.log` | Commitens innehåll kl. 21:21 |
| `rensat-underlag-prov-i-appen-2026-12-13.json` | Det rensade underlaget från AI:s prov i appen kl. 21:06. Det råa underlaget sparades inte |
