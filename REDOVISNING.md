# Granskning av Mina kursresultat

**Delkurs 2, examination**
**Namn:** Mustafa Alshammaa

Det här är underlaget till kodändringarna i zip-filen. Utgångsläget är commit `13e5d53` ("first commit"). Alla ändringar syns med `git diff 13e5d53`.

## Sammanfattning

[TODO: Skrivs sist. 3–5 meningar om det allvarligaste fyndet, vad jag åtgärdade, hur jag vet att det fungerar och vad som återstår.]

## 1. Granskning

### 1.1 Så granskade jag

Jag började med att använda appen som en student. Jag loggade in med alla fem testkonton, ett i taget, och öppnade varje kontos kursresultat. Där något inte betedde sig som väntat tittade jag i webbläsarens konsol och nätverksvy och letade sedan upp orsaken i koden.

Under testet såg jag att adressen till detaljsidan innehåller resultatets id och att id:na följer ett enkelt mönster: `resultat-01`, `resultat-02` och så vidare. Jag provade därför att ändra adressen själv, för att se om appen kontrollerar vem som får se ett resultat.

[TODO: Fyll på med resten av metoden. Hur jag använde curl, vilka filer jag läste (kod, test, README och ARBETSSATT.md), var jag använde AI och hur jag kontrollerade förslagen mot appen.]

### 1.2 Översikt över fynden

Fynden är numrerade efter hur allvarliga de är, inte efter när jag hittade dem. Fynden med allvaret Kritisk eller Hög beskrivs i avsnitt 1.3. Övriga fynd beskrivs i bilaga A.

| # | Fynd | Vem påverkas | Allvar | Åtgärdat? |
|---|------|--------------|--------|-----------|
| F1 | En inloggad student kan läsa andra studenters betyg och återkoppling genom att ändra adressen | Alla studenter | Kritisk | Ja |
| F2 | Detaljvyn visar betyget G när studenten har fått IG | Alla studenter med IG, i testdatat deltagare 05 | Hög | Ja |
| F3 | API:t skriver studenternas åtkomsttoken i loggen, och den som kan läsa loggen kan använda dem | Alla studenter som har loggat in | Hög | [Ja/Nej] |
| F4 | Teamets rutin säger att token och kursresultat ska skickas till ett externt AI-verktyg | Alla studenter vars uppgifter finns i underlaget | Hög | Ja |
| F5 | Detaljvyn blir tom för deltagare 03, som inte kan se sitt betyg eller sin återkoppling | Deltagare 03, och alla studenter vars resultat har ett ogiltigt publiceringsdatum | Hög | [Ja/Nej] |
| F6 | Kortet i översikten går inte att öppna med tangentbord eller skärmläsare | Studenter som använder tangentbord eller skärmläsare | Hög | [Ja/Nej] |
| F7 | Lärarens återkoppling kapas efter fyra rader på mobilen | Studenter som läser på mobilen, i testdatat tydligast deltagare 04 | Medel | [Ja/Nej] |
| F8 | Ett resultat som inte finns ger en tom sida, och API:t svarar 200 i stället för 404 | Studenter som följer en felaktig eller gammal länk | Medel | Ja |
| F9 | Ett tillfälligt fel i inloggningskontrollen visas som "Resultatet finns inte." | Alla studenter när Dex inte svarar | Medel | [Ja/Nej] |
| F10 | Översikten säger "Du har inga publicerade resultat än." medan resultaten hämtas | Alla studenter, tydligast med långsam uppkoppling | Medel | [Ja/Nej] |
| F11 | Det enda automatiska testet går igenom fast F1, F2, F5 och F8 finns, och API:t saknar tester | Teamet direkt, alla studenter indirekt | Medel | [Ja/Nej] |
| F12 | Utloggningen gäller bara den aktuella fliken, och token fortsätter att gälla | Studenter som använder en delad dator | Låg | [Ja/Nej] |
| F13 | Översikten får mer data från API:t än den visar | Alla studenter | Låg | [Ja/Nej] |
| F14 | Varje klick på ett kort ger två likadana API-anrop | Teamet, och indirekt alla studenter genom F3 | Låg | [Ja/Nej] |
| F15 | Appens svar saknar säkerhetshuvuden | Alla studenter | Låg | [Ja/Nej] |
| F16 | Publiceringsdatumet kan visas en dag för tidigt | Studenter i tidszoner väster om UTC | Låg | [Ja/Nej] |

### 1.3 De viktigaste fynden

#### F1: Studenter kan läsa varandras kursresultat

- **Vad händer:** När en student öppnar sitt resultat blir adressen `/resultat/resultat-01`, och id:t följer samma mönster för alla konton. Inloggad som deltagare 01 ändrade jag adressen till `/resultat/resultat-02` och fick se deltagare 02:s kurs, betyg och hela återkoppling. Samma sak fungerar för alla fem resultat. Med deltagare 01:s åtkomsttoken svarar API:t med status 200 och hela resultatet för `resultat-01` till `resultat-05`, fast översikten bara listar `resultat-01`. Bland annat går det att läsa deltagare 05:s IG och lärarens förklaring av vad som saknas.
- **Förväntat:** En student ser bara sina egna resultat. API:t ska svara `404` både när resultatet tillhör någon annan och när det inte finns, så att svaren inte går att skilja åt. Annars avslöjar svaret vilka id:n som finns. Före ändringen svarade API:t status 200 även för ett resultat som inte finns, se F8.
- **Så återskapar du det:**
  1. Starta appen enligt avsnitt 3.1 och öppna <http://localhost:5173>.
  2. Logga in som `deltagare01@example.test` med lösenordet `Kursdemo2026!`.
  3. Klicka på kortet **Gräva guld**. Adressen blir `/resultat/resultat-01`.
  4. Ändra adressen till `/resultat/resultat-02` och tryck Enter. Sidan visar deltagare 02:s resultat: betyg G och återkopplingen som börjar "Du fick bort grus och ljus sand …".
  5. I nätverksvyn ger `GET /api/results/resultat-02` status 200. Det fungerar likadant för `resultat-04` och `resultat-05`. `resultat-03` ger också status 200 med hela resultatet i API:t, men sidan blir tom på grund av F5.
- **Vem påverkas och när det spelar roll:** Alla studenter. Varje students betyg och återkoppling kan läsas av vilken annan inloggad student som helst. Det enda som krävs är ett konto. Mönstret syns i den egna adressraden, så ingen teknisk kunskap behövs. Utan inloggning svarar API:t `401`, så risken gäller inloggade användare. Betyg och lärarens återkoppling är personuppgifter, och ett IG med en beskrivning av vad studenten inte klarade är känsligt för den enskilde. Med riktiga resultat skulle det vara en personuppgiftsincident. Det bryter också mot appens grundkrav, att varje student bara ska komma åt sina egna uppgifter.
- **Orsak i koden:** Inloggningen kontrolleras, men inte vem resultatet tillhör.
  - **Detaljanropet frågar inte efter ägaren.** `api/src/server.ts:26–31` anropar `getResult(c.req.param('id'))` utan den inloggade studentens id.
  - **Resultatet hämtas bara på id.** `getResult` (`api/src/results.ts:63–64`) söker på id och jämför aldrig med `ownerId`. Funktionen tar dessutom bort `ownerId` ur svaret (`api/src/results.ts:67–68`), så routen kan inte heller kontrollera ägaren i efterhand.
  - **Översikten har kontrollen, men detaljanropet saknar den.** `api/src/server.ts:25` skickar den inloggade studentens id till `listResultsFor`, som filtrerar på `ownerId` (`api/src/results.ts:58`).
  - **Adressen är inte felet.** Att varje resultat har en egen adress är normalt. De förutsägbara id:na gör felet lätt att hitta, men de är inte orsaken. Slumpmässiga id:n skulle bara dölja problemet, eftersom en adress som sprids, till exempel i en skärmbild eller en webbläsarhistorik, fortfarande skulle visa resultatet. Därför ska kontrollen ligga i API:t.

#### F2: Detaljvyn visar G när studenten har fått IG

- **Vad händer:** Inloggad som deltagare 05 visar översikten kortet med **Betyg IG**. När jag klickar på kortet visar detaljvyn **Betyg G**. I nätverksvyn svarar `GET /api/results/resultat-05` med `"grade": "IG"`, så API:t skickar rätt betyg och felet uppstår i frontenden. Lärarens återkoppling i samma vy säger att studenten behöver göra klart provet, vilket motsäger betyget som visas.
- **Förväntat:** Detaljvyn visar samma betyg som API:t och översikten, alltså IG.
- **Så återskapar du det:**
  1. Starta appen enligt avsnitt 3.1 och öppna <http://localhost:5173>.
  2. Logga in som `deltagare05@example.test` med lösenordet `Kursdemo2026!`.
  3. Översikten visar kortet **Gräva guld** med betyget IG.
  4. Klicka på kortet. Detaljvyn visar betyget G.
  5. I nätverksvyn innehåller svaret på `GET /api/results/resultat-05` värdet `"grade": "IG"`.
- **Vem påverkas och när det spelar roll:** Felet drabbar alla studenter med IG, varje gång. Av testkontona gäller det deltagare 05. Studenten får två olika besked i appen och kan lita på detaljvyn, eftersom den ser ut att vara den fullständiga sidan. Då kan studenten tro att kursen är godkänd och missa att komplettera eller anmäla sig till omprov. Jag bedömer felet som allvarligare än F5, fast F5 gör hela sidan oanvändbar. En tom sida ser trasig ut, och studenten hör av sig. Ett felaktigt betyg ser riktigt ut, så varken studenten eller läraren märker något.
- **Orsak i koden:**
  - **Detaljvyn byter ut IG mot G.** `frontend/src/results.tsx:45` visar betyget med `result.grade === 'IG' ? 'G' : result.grade`. Översikten visar `result.grade` direkt (`frontend/src/results.tsx:30`). Ingen kommentar eller anteckning förklarar varför IG byts ut.
  - **Betyget får också fel färg.** Komponenten `Grade` (`frontend/src/results.tsx:11–13`) får `'G'` och sätter därför aldrig klassen `grade--ig` (`frontend/src/style.css:149`). Betyget får samma utseende som ett godkänt betyg, så inget i vyn skiljer det från ett G.
  - **Typkontrollen kan inte fånga felet.** `'G'` är ett giltigt värde i typen `'IG' | 'G' | 'VG'` (`frontend/src/api.ts:4`), så `tsc` godkänner raden.
  - **Testet kontrollerar inte betyget.** Det befintliga testet (`frontend/checks/detail.test.jsx`) visar detaljvyn med just `grade: 'IG'`, men kontrollerar bara kursnamn och återkoppling. Testet går igenom fast felet finns. Jag körde `docker-compose run --rm --build frontend-checks` och fick 1 godkänt och 0 underkända. Det enda automatiska testet täcker alltså exakt det fall där felet uppstår, men missar felet.

#### F3: Studenternas åtkomsttoken hamnar i API-loggen

- **Vad händer:** API:t skriver en rad i loggen för varje anrop till `/api/results`. Raden innehåller hela `Authorization`-huvudet, alltså studentens åtkomsttoken. I appens logg står till exempel `{"method":"GET","path":"/api/results","status":200,"authorization":"Bearer eyJhbGciOiJS…"}`. En token fungerar som en nyckel. Den som kopierar den kan anropa API:t som den studenten tills token går ut, upp till 30 minuter efter inloggningen.
- **Förväntat:** Loggen visar vad som hände, till exempel metod, adress och status, men aldrig token. Om teamet behöver veta vem som gjorde anropet räcker studentens id efter att token har kontrollerats.
- **Så återskapar du det:**
  1. Starta appen enligt avsnitt 3.1 och logga in som `deltagare01@example.test`.
  2. Kör `docker-compose logs api`. Varje rad innehåller `"authorization":"Bearer …"` med hela token.
  3. Kopiera token från den senaste raden och kör `curl -i -H "Authorization: Bearer <token>" http://localhost:5173/api/results/resultat-02`. Inom 30 minuter från inloggningen svarar API:t med status 200 och deltagare 02:s resultat, på grund av F1.
- **Vem påverkas och när det spelar roll:** Alla studenter som har loggat in. Den som kan läsa loggen kan utge sig för att vara vilken student som helst som nyligen har använt appen. Tillsammans med F1 räcker en enda token för att läsa alla studenters resultat. Loggar sparas ofta länge och läses av fler personer än de som ska se resultaten, till exempel driftpersonal eller en extern loggtjänst. README säger dessutom åt teamet att läsa loggarna med `docker-compose logs`, så token syns vid vanlig felsökning. Även en token som har gått ut avslöjar studentens användar-id, eftersom innehållet i en JWT bara är kodat och inte krypterat.
- **Orsak i koden:**
  - **Loggningen tar med hela huvudet.** `api/src/server.ts:20` skriver `c.req.header('Authorization')` till loggen.
  - **Alla anrop loggas.** Loggningen (`api/src/server.ts:14–22`) omsluter inloggningskontrollen (rad 24), så även ogiltiga och gissade token hamnar i loggen.
- **Koppling till F4:** F4 beskriver en annan väg för samma token ut ur teamet.

#### F4: Teamets rutin skickar token och kursresultat till ett AI-verktyg

- **Vad händer:** `ARBETSSATT.md` beskriver hur teamet felsöker ett oväntat svar: kopiera adressen, anropshuvudena och hela svaret från nätverksvyn och "behåll alla fält från anropet när du bifogar underlaget till AI-verktyget". Anropshuvudena innehåller `Authorization: Bearer …` med studentens giltiga token. Svaret innehåller studentens betyg och lärarens återkoppling. Den som följer rutinen skickar alltså både en nyckel till API:t och personuppgifter till en extern tjänst.
- **Förväntat:** Underlag som lämnar teamet är rensat. Token är borttagen eller maskerad, och betyg, återkoppling och id är utbytta mot påhittade värden. Teamet vet vilka AI-verktyg som får användas och för vilka uppgifter.
- **Så återskapar du det:**
  1. Läs `ARBETSSATT.md`.
  2. Starta appen enligt avsnitt 3.1, logga in med valfritt testkonto och öppna nätverksvyn.
  3. Välj anropet `GET /api/results`. Bland anropshuvudena står `Authorization: Bearer eyJ…`, och svaret innehåller betyget och återkopplingen. Enligt rutinen ska allt detta bifogas till AI-verktyget.
- **Vem påverkas och när det spelar roll:** Alla studenter vars anrop används som underlag, varje gång någon följer rutinen. Den som tar emot underlaget kan använda token i upp till 30 minuter, även efter att studenten har loggat ut. Före åtgärden för F1 räckte den för att läsa alla resultat, och efter åtgärden räcker den till studentens egna. Token innehåller dessutom studentens namn och användar-id, som går att läsa utan nyckel. Betyg och återkoppling är personuppgifter. Om de skickas till en extern tjänst utan avtal om hur tjänsten får behandla dem kan det vara en personuppgiftsincident. Med dagens fiktiva data uppstår ingen skada, men rutinen gäller teamets vanliga arbete och skulle följas även med riktiga resultat.
- **Orsak:** Rutinen säger uttryckligen att alla fält ska behållas (`ARBETSSATT.md`, rad 3). Den säger inget om att ta bort token eller personuppgifter, och inget om vilka AI-verktyg som är godkända. `README.md:33` pekar på rutinen som teamets rutin för felsökning. Felet ligger alltså i rutinen och inte i koden. Koden bestämmer bara vad underlaget innehåller: `frontend/src/api.ts:18` skickar token med varje anrop, och `listResultsFor` (`api/src/results.ts:59–60`) skickar `ownerId` och hela återkopplingen till översikten.

#### F5: Deltagare 03 kan inte öppna sitt kursresultat

- **Vad händer:** Översikten visar resultatet som det ska: Gräva guld, betyg G, publicerat 12 november 2026. När studenten klickar på kortet blir hela sidan tom. Betyget och återkopplingen visas inte, och sidhuvudet med **Logga ut** försvinner också. Det hjälper inte att ladda om sidan. Konsolen visar `RangeError: Invalid time value`.
- **Förväntat:** Detaljvyn visar kursnamn, betyg, publiceringsdatum och lärarens återkoppling, som den gör för de andra fyra kontona.
- **Så återskapar du det:**
  1. Starta appen enligt avsnitt 3.1 och öppna <http://localhost:5173>.
  2. Logga in som `deltagare03@example.test` med lösenordet `Kursdemo2026!`.
  3. Klicka på kortet **Gräva guld**. Adressen blir `/resultat/resultat-03` och sidan blir tom.
  4. Öppna utvecklarverktygen. Konsolen visar `RangeError: Invalid time value`. I nätverksvyn ger `GET /api/results/resultat-03` status 200 med `"publishedOn": "okänt"`, medan `GET /api/results` ger `"publishedOn": "2026-11-12"` för samma resultat.
- **Vem påverkas och när det spelar roll:** Felet uppstår varje gång. Av testkontona drabbas bara deltagare 03, men samma sak händer för alla studenter vars resultat har ett publiceringsdatum som inte går att tolka som datum. Studenten ser att ett resultat finns men kan inte läsa betyget eller återkopplingen, och det är just det appen är till för. Om det hade varit ett IG hade studenten inte kunnat läsa vad som behöver kompletteras. Läraren tror att resultatet är publicerat, så felet syns först när studenten hör av sig.
- **Orsak i koden:** Orsaken har två delar.
  - **API:t skickade ett ogiltigt datum.** I commit `0866f82` hade resultatet `detailPublishedOn: 'okänt'` (`api/src/results.ts:35`). Detaljanropet använde det fältet före det riktiga datumet (`detailPublishedOn ?? publishedOn`, `api/src/results.ts:68`). Därför fick översikten och detaljvyn olika datum för samma resultat. Åtgärden tar bort fältet, så att båda anropen använder `publishedOn`.
  - **Frontenden tål inte ett ogiltigt datum.** `dateFormat.format(new Date(date))` (`frontend/src/results.tsx:8`) kastar ett `RangeError` när datumet inte går att tolka. Appen saknar en felgräns (error boundary), så felet stänger ner hela React-appen i stället för bara rutan med datumet.
  - **Testet fångade inte felet.** Det befintliga testet (`frontend/checks/detail.test.jsx`) provar bara ett giltigt datum.

#### F6: Resultatkortet går inte att öppna med tangentbordet

- **Vad händer:** Kortet i översikten går bara att öppna med ett musklick. Kortet är ett listelement med en klickhanterare, inte en länk eller knapp, så det går inte att nå med Tab. Den som navigerar med tangentbordet kommer bara åt **Mina kursresultat** i sidhuvudet och **Logga ut**. En skärmläsare läser upp kortet som en vanlig listpunkt och säger inte att det går att öppna. Kortet går inte heller att öppna i en ny flik. [TODO: Prova med tangentbordet och en skärmläsare, till exempel VoiceOver, och skriv vad du såg.]
- **Förväntat:** Kortet går att nå med Tab och öppna med Enter, och en skärmläsare läser upp det som en länk. Det är ett krav i WCAG 2.1, kriterium 2.1.1 Tangentbord, på nivå A.
- **Så återskapar du det:**
  1. Starta appen enligt avsnitt 3.1 och logga in som `deltagare01@example.test` i Chrome eller Firefox.
  2. Klicka i adressfältet och tryck Tab flera gånger. Fokus går till **Mina kursresultat** och **Logga ut**, men aldrig till kortet **Gräva guld**.
- **Vem påverkas och när det spelar roll:** Studenter som använder tangentbord eller skärmläsare, till exempel på grund av en motorisk funktionsnedsättning eller en synnedsättning. För dem går appens huvudfunktion inte att använda alls, varje gång. Den enda vägen till resultatet är att skriva in adressen själv, och den känner de inte till. Om skolan är en offentlig aktör gäller också lagen om tillgänglighet till digital offentlig service, som kräver nivå AA.
- **Orsak i koden:**
  - **Kortet är ingen länk.** `frontend/src/results.tsx:24` använder `<li className="summary-card" onClick={openResult}>`. Elementet är varken `<Link>` eller `<button>`, har inget `tabIndex` och hanterar inga tangenttryck.
  - **Utseendet säger något annat.** `cursor: pointer` (`frontend/src/style.css:116`) och pilen på kortet gör att det ser klickbart ut för den som använder mus.

## 2. Prioritering och förbättringar

### 2.1 Ordning och motivering

Jag vägde tre saker mot varandra: hur allvarlig konsekvensen är för studenten, hur stor nyttan av åtgärden är och hur mycket arbete och risk ändringen kräver.

| Ordning | Fynd | Konsekvens | Nytta | Arbete | Motivering |
|---------|------|------------|-------|--------|------------|
| 1 | [TODO] | [TODO] | [TODO] | [TODO] | [TODO] |
| 2 | [TODO] | [TODO] | [TODO] | [TODO] | [TODO] |

### 2.2 Det jag låter vänta

[TODO: Minst en brist. Varför den kan vänta, till exempel lägre konsekvens, större ingrepp eller att beslutet ligger hos någon annan. Vad teamet bör göra med den senare.]

### 2.3 Genomförda ändringar

| Ändring | Löser | Filer |
|---------|-------|-------|
| Ägarkontroll i detaljanropet och `404` för andras och saknade resultat | F1, F8 | `api/src/results.ts`, `api/src/app.ts` |
| Appens uppbyggnad flyttad till `createApp`, så att API:t går att testa | F1, F8 | `api/src/app.ts`, `api/src/server.ts` |
| Regressionstest för API:t | F1, F8 | `api/checks/`, `api/package.json`, `api/Dockerfile`, `compose.yaml`, `README.md` |
| Detaljvyn visar betyget från API:t utan att byta IG mot G | F2 | `frontend/src/results.tsx` |
| Regressionstest för betyget i detaljvyn | F2 | `frontend/checks/detail.test.jsx` |
| Ny felsökningsrutin: testkonton, rensning före delning och bara godkända AI-verktyg | F4 | `ARBETSSATT.md`, `.gitignore` |
| Rensningssteget `rensaUnderlag` som rutinen pekar på | F4 | `api/src/underlag.ts` |
| Regressionstest för rensningen | F4 | `api/checks/underlag.test.js`, `api/checks/support.js` |
| [TODO] | F[?] | [TODO] |

**Ägarkontrollen och `404` (F1, F8).** `getResult` söker nu på både id och ägare, på samma sätt som översikten redan gjorde, och routen skickar med den inloggade studentens id. När inget resultat hittas svarar routen `404`. Ett resultat som tillhör någon annan och ett som inte finns går genom samma gren och får samma svar, så svaret avslöjar inte vilka id:n som finns. Frontenden behövde inte ändras, eftersom den redan visar "Resultatet finns inte." vid `404`. [TODO: Varför jag valde just den här lösningen.]

**Testet (F1, F8).** Omstruktureringen ändrar inget beteende. Den gör att testet kan bygga appen utan att servern startar och utan Dex. Regressionstestet provar alla 25 kombinationer av student och resultat och ett resultat som inte finns. Före ändringen misslyckades 61 av 73 testfall, och efter ändringen går alla igenom.

**Betyget i detaljvyn (F2).** `Detail` skickar nu betyget oförändrat till `Grade`, på samma sätt som översikten redan gjorde. Ändringen är en rad i `frontend/src/results.tsx`. När IG inte längre byts ut sätter `Grade` klassen `grade--ig` igen, så IG ser likadant ut i översikten och detaljvyn. API:t och översikten behövde inte ändras, eftersom de redan visade rätt betyg. [TODO: Varför jag valde just den här lösningen.]

**Testet (F2).** Det befintliga testet står kvar oförändrat. Tre nya testfall visar detaljvyn med betygen IG, G och VG. De kontrollerar att fältet Betyg visar exakt det betyg som vyn fick och att bara IG har klassen `grade--ig`. Före ändringen misslyckades testfallet för IG, och efter ändringen går alla fyra testfall igenom.

**Rutinen och rensningen (F4).** Rutinen i `ARBETSSATT.md` säger inte längre att alla fält ska behållas. Den kräver fyra saker:
- Felet återskapas med ett testkonto.
- Det råa underlaget sparas utanför projektmappen och rensas med `rensaUnderlag` innan det delas.
- Den som skickar underlaget läser igenom det först.
- Bara ett AI-verktyg som teamet har godkänt används. Finns inget godkänt verktyg skickas inget underlag.

`rensaUnderlag` maskerar `Authorization`, `Cookie`, `Set-Cookie` och signerade JWT. Den byter ut resultat-id och alla värden i svaret utom kursnamn, datum och meddelanden. Fältnamn, metod och status behålls, så att underlaget fortfarande går att felsöka med. `underlag.json` ligger i `.gitignore`. Ingen befintlig produktionsfil ändrades, och servern använder inte rensningssteget. [TODO: Varför jag valde just den här lösningen, och vilket AI-verktyg teamet godkänner.]

**Testet (F4).** Regressionstestet bygger underlag från riktiga API-svar, så som den gamla rutinen beskrev, och kör dem genom rensningen. Det provar fyra anrop som ger 200, 200, 404 och 401. För varje anrop kontrollerar det tre saker: att ingen del av token finns kvar, att inga personuppgifter finns kvar och att underlaget fortfarande går att felsöka med. Två testfall till prövar de två skydden för token var för sig. Före ändringen misslyckades 6 av 12 testfall, och efter ändringen går alla 14 igenom.

[TODO: 1–3 meningar per ändring om hur den löser problemet och varför jag valde just den lösningen.]

## 3. Verifiering

### 3.1 Förutsättningar

Starta appen enligt README:

```sh
docker-compose up --build -d --wait
```

Testkontona är `deltagare01@example.test` till `deltagare05@example.test` med lösenordet `Kursdemo2026!`. Frontendtestet, med regressionstestet för F2, körs med:

```sh
docker-compose run --rm --build frontend-checks
```

API:ts regressionstester för F1, F8 och F4 körs med:

```sh
docker-compose run --rm --build api-checks
```

### 3.2 Före och efter

#### Kontroll av F1 och F8

- **Steg:**
  1. Starta appen enligt avsnitt 3.1 och logga in som `deltagare01@example.test`.
  2. Öppna nätverksvyn. Gå till `/resultat/resultat-02` och sedan till `/resultat/resultat-03`, `/resultat/resultat-04` och `/resultat/resultat-05`.
  3. Gå till `/resultat/resultat-99` (F8) och jämför svaret med svaret för `resultat-02`.
  4. Kör API:ts regressionstest med `docker-compose run --rm --build api-checks`.
- **Före ändringen:** Inloggad som deltagare 01 gav adressen `/resultat/resultat-02` deltagare 02:s resultat, med betyget G och återkopplingen "Du fick bort grus och ljus sand …". Sidhuvudet visade fortfarande Deltagare 01. `GET /api/results/resultat-02` svarade `200 OK`. Kontrollen gjordes den 12 december 2026 på commit `13e5d53`. Skärmbilderna finns i bilaga B.

  ![Inloggad som deltagare 01 visar detaljvyn deltagare 02:s resultat](underlag/F1/03-deltagare01-ser-resultat-02.png)

  - **F8 före ändringen:** `/resultat/resultat-99` gav en tom sida och `RangeError: Invalid time value` i konsolen. `GET /api/results/resultat-99` svarade `200` med `{"message":"Resultatet finns inte."}`. Kontrollerat den 13 december 2026.
  - **Regressionstestet före ändringen:** 73 testfall, 12 godkända och 61 misslyckade. De 61 är de 60 kontrollerna av andras resultat och kontrollen att `resultat-99` ger `404`. Se `underlag/F1/red-api-tester-2026-12-13.log`.
- **Efter ändringen:** Koden är densamma som i commit `8bc61c1`. Kontrollerna gjordes den 13 december 2026.
  - **Regressionstestet:** 73 testfall, 73 godkända och 0 misslyckade. Det är samma testfall i samma ordning som före ändringen, och förväntningarna ändrades inte. Se `underlag/F1/green-api-tester-2026-12-13.log`.
  - **I webbläsaren:** Inloggad som deltagare 01 gav både `/resultat/resultat-02` och `/resultat/resultat-99` sidan "Resultatet finns inte." med länken tillbaka till översikten. Båda anropen gav `404`. Sidhuvudet med Deltagare 01 och **Logga ut** fanns kvar, och konsolen visade inget `RangeError`. AI-assistenten (Claude Code) gjorde kontrollen med Playwright. Inga skärmbilder sparades.
  - **Svaren går inte att skilja åt:** Ett resultat som tillhör någon annan och ett som inte finns gav samma status, samma svarshuvuden och samma svar. Det kontrollerades med testtokens mot den byggda API-koden.
  - **Testet fångar felen:** När ägarkontrollen eller statuskoden `404` togs bort i en kopia av koden, eller när ägaren togs från fel fält i token, misslyckades testet. Se avsnittet Mutationskontroll i `underlag/F1/testplan-regressionstest.md`.
  - **Min egen kontroll:** Den 13 december 2026 loggade jag in i Chrome som deltagare 01. Mitt eget `resultat-01` visades med betyget VG, och `GET /api/results/resultat-01` gav `200`. Adressen `/resultat/resultat-02` gav sidan "Resultatet finns inte." med länken tillbaka till översikten, och `GET /api/results/resultat-02` gav `404`. Adressen `/resultat/resultat-99` gav samma sida och också `404`. Sidhuvudet med Deltagare 01 och **Logga ut** fanns kvar. Skärmbilderna finns i bilaga B. [TODO: Vad konsolen visade, och om jag provade `resultat-03`–`05`.]

    ![Inloggad som deltagare 01 ger resultat-02 sidan "Resultatet finns inte." och status 404](underlag/F1/05-deltagare01-resultat-02-404.png)

    ![Inloggad som deltagare 01 ger resultat-99 samma sida och status 404](underlag/F1/06-deltagare01-resultat-99-404.png)

#### Kontroll av F2

- **Steg:**
  1. Starta appen enligt avsnitt 3.1 och logga in som `deltagare05@example.test`.
  2. Läs betyget i översikten och klicka sedan på kortet **Gräva guld**.
  3. Jämför betyget och dess färg i detaljvyn med översikten. Läs `grade` i svaret på `GET /api/results/resultat-05` i nätverksvyn.
  4. Kör frontendtestet med `docker-compose run --rm --build frontend-checks`.
- **Före ändringen:** Kontrollen gjordes den 13 december 2026. Frontenden var oförändrad sedan commit `13e5d53`. API:t innehöll ändringen för F1, som inte rör betyget. AI-assistenten (Claude Code) gjorde anropen och renderingen åt mig.
  - **API:t skickar IG.** Inloggad som deltagare 05 svarade både `GET /api/results` och `GET /api/results/resultat-05` med status 200 och `"grade": "IG"`.
  - **Detaljvyn visar G.** `Detail` renderades med betyget IG i en tillfällig container från `frontend-checks`, utan att koden ändrades. Resultatet blev `<span class="grade ">G</span>`. Klassen `grade--ig` saknas, så betyget får samma utseende som G. Med betygen G och VG visades betyget oförändrat.
  - **Det befintliga testet går igenom.** `docker-compose run --rm --build frontend-checks` gav 1 godkänt och 0 underkända.
  - **Regressionstestet före ändringen:** 4 testfall, 3 godkända och 1 misslyckat. Testfallet `betyget IG visas som IG` misslyckades med `'G' !== 'IG'`. Se `underlag/F2/red-frontend-tester-2026-12-13.log`.
  - **Det kontrollerades inte.** Sidan i webbläsaren kontrollerades inte vid det här tillfället. Iakttagelsen i webbläsaren beskrivs i avsnitt 1.3.
- **Efter ändringen:** Koden är commit `b8743a8` plus ändringen för F2, som inte var commitad när kontrollerna gjordes. Kontrollerna gjordes den 13 december 2026.
  - **Regressionstestet:** 4 testfall, 4 godkända och 0 misslyckade. Det är samma testfall i samma ordning som före ändringen, och testfilen ändrades inte. Se `underlag/F2/green-frontend-tester-2026-12-13.log`.
  - **I webbläsaren:** Efter `docker-compose up --build -d --wait` visade både översikten och detaljvyn betyget IG för deltagare 05, med klassen `grade--ig` och samma färger. `GET /api/results/resultat-05` gav `200` med `"grade": "IG"`. AI-assistenten (Claude Code) gjorde kontrollen med Playwright.
  - **Typkontrollen och API-testet:** `tsc --noEmit` gav inga fel, och API-testet gav 73 godkända av 73.
  - **Testet fångar felet:** När IG gjordes om till G igen, när `grade--ig` togs bort eller när detaljvyn alltid visade G, i en kopia av koden, misslyckades testet. Se avsnittet Mutationskontroll i `underlag/F2/testplan-regressionstest.md`.
  - **Min egen kontroll:** Jag loggade in i Chrome som deltagare 05. Både översikten och detaljvyn visade betyget IG. I nätverksvyn innehöll svaren på `GET /api/results` och `GET /api/results/resultat-05` `"grade": "IG"`. Jag såg inga avvikelser. Skärmbilderna finns i bilaga B.

    ![Inloggad som deltagare 05 visar detaljvyn betyget IG, och svaret från API:t innehåller "grade": "IG"](underlag/F2/02-detalj-deltagare05.png)

#### Kontroll av F4

- **Steg:**
  1. Läs rutinen före ändringen med `git show efcca10:ARBETSSATT.md` och efter ändringen i `ARBETSSATT.md`.
  2. Starta appen enligt avsnitt 3.1, logga in som `deltagare05@example.test`, öppna resultatet och välj `GET /api/results/resultat-05` i nätverksvyn.
  3. Skriv anropet i `~/underlag.json` och kör kommandot i rutinen. Sök efter token, `resultat-05`, betyget och återkopplingen i `underlag-rensat.json`.
  4. Kör API:ts regressionstest med `docker-compose run --rm --build api-checks`.
- **Före ändringen:** Kontrollen gjordes den 13 december 2026 på commit `efcca10`. AI-assistenten (Claude Code) gjorde den med Playwright och maskerade token innan något visades.
  - **Nätverksvyn:** inloggad som deltagare 01 hade alla tre API-anropen `Authorization: Bearer eyJ…`, en token på 865 tecken. Översikten svarade med `id`, `courseName`, `grade`, `publishedOn`, `ownerId` och `feedback`. Detaljen svarade med samma fält utom `ownerId`.
  - **Token:** den innehöll `name: "Deltagare 01"` och `federated_claims.user_id: "deltagare-01"` och gällde i 1 800 sekunder.
  - **Vad token räckte till:** utanför webbläsaren gav den `200` för översikten och `resultat-01`, även efter **Logga ut**. `resultat-02` gav `404`.
  - **Regressionstestet:** 12 testfall, 6 godkända och 6 misslyckade. Kontrollen av token misslyckades i alla fyra fallen. Kontrollen av personuppgifter misslyckades för översikten och detaljen. Alla fel var testets egna kontroller, inga bygg- eller konfigurationsfel. Se `underlag/F4/red-api-tester-isolerad-2026-12-13.log`.
- **Efter ändringen:** Koden är densamma som i commit `615b8b8`. Kontrollerna gjordes den 13 december 2026.
  - **Regressionstestet:** 14 testfall, 14 godkända och 0 misslyckade. De 12 första testfallen är desamma som före ändringen, och förväntningarna ändrades inte. Se `underlag/F4/green-api-tester-isolerad-efter-granskning-2026-12-13.log`.
  - **I appen:** AI-assistenten hämtade en riktig token för deltagare 05 från Dex och körde ett riktigt anrop till `resultat-05` genom kommandot i rutinen. Token, `resultat-05`, betyget och återkopplingen fanns före rensningen och saknades efter. Kursnamn, datum och status fanns kvar. Det råa underlaget raderades. Se `underlag/F4/rensat-underlag-prov-i-appen-2026-12-13.json`.
  - **Testet fångar felen:** testet misslyckades när ett av skydden för token togs bort i en kopia av koden, och när betyg och återkoppling tilläts. Se mutationsloggarna i `underlag/F4/`.
  - **Min egen kontroll:** [TODO: Vad jag gjorde och såg, och skärmbildernas filnamn.]

### 3.3 Det befintliga flödet fungerar fortfarande

Efter ändringen för F1 och F8, den 13 december 2026:

- **Inloggning, översikt, eget resultat och utloggning:** AI-assistenten loggade in som deltagare 01 med Playwright. Översikten visade Gräva guld med betyget VG. Det egna `resultat-01` gav `200` och visades som förut, och **Logga ut** ledde tillbaka till inloggningssidan.
- **API-testet:** De 11 testfallen för beteende som inte ska ändras gick igenom: `401` utan token, översikten för alla fem konton och alla fem kontons egna resultat.
- **Frontendtestet:** `docker-compose run --rm --build frontend-checks` gav 1 godkänt och 0 underkända.
- **Min egen kontroll:** Efter ändringarna för F1, F8 och F2 loggade jag in i Chrome som deltagare 01 och som deltagare 02. Båda såg sina betyg, och utloggningen fungerade. Jag såg inga avvikelser. Den här kontrollen har ingen skärmbild.

Efter ändringen för F2, den 13 december 2026:

- **Alla fem konton:** AI-assistenten loggade in med varje konto, öppnade översikten och resultatet och loggade ut med Playwright. Deltagare 01, 02 och 04 såg VG, G respektive VG i båda vyerna, med samma utseende som före ändringen. Utloggningen fungerade för alla, och nästa inloggning gick via Dex.
- **Deltagare 03:** Detaljvyn är fortfarande tom på grund av F5. Det var samma sak före ändringen, så det är ingen regression.
- **Frontendtestet:** 4 godkända och 0 underkända, varav det befintliga testet och de tre nya testfallen för F2.
- **API-testet:** 73 godkända av 73.

Efter ändringen för F4, den 13 december 2026 klockan 21:14:

- **Alla tester:** Frontendtestet gav 4 godkända av 4. API-testet gav 116 godkända och 3 misslyckade. Alla 94 tester från före F4 gick igenom. De 3 misslyckade var regressionstestet för F5, som ännu inte var åtgärdat då.
- **Commitens innehåll:** `HEAD` plus bara F4-filerna, utan arbetet med F5, gav 104 godkända av 104 i API-testet och 4 av 4 i frontendtestet.
- **Min egen kontroll:** [TODO: Inloggning, översikt, eget resultat och utloggning efter ändringen för F4.]

### 3.4 Det kontrollerna inte visar

För F1 och F8:

- API-testet använder egna testtokens och inte riktiga tokens från Dex. Inloggningen via Dex kontrollerades bara i webbläsaren.
- Att frontenden visar "Resultatet finns inte." vid `404` är inte automattestat.
- Testet jämför status och svar, men inte svarshuvudena.
- Testet kontrollerar inte publiceringsdatumet. Det går igenom för deltagare 03:s eget resultat, fast F5 finns kvar.

För F2:

- Testet renderar bara detaljvyn. Att översikten visar rätt betyg är inte automattestat, så ett fel som bara gäller översikten skulle inte märkas.
- Hela vägen från API:t till skärmen kontrollerades bara i webbläsaren.
- Testet kontrollerar klassen `grade--ig` men inte vilka färger den ger. Färgerna kontrollerades bara i webbläsaren.
- Testet använder ett giltigt datum. Detaljvyn kraschar fortfarande när datumet är ogiltigt (F5).

För F4:

- Att teamet följer rutinen går inte att testa automatiskt. Det gäller till exempel att ingen klistrar in "Copy as cURL" direkt i ett AI-verktyg.
- Rensningen maskerar inte allt. Följande finns kvar:
  - id i frontendens adresser och i `referer`
  - osignerade JWT
  - användarnamn och lösenord i en adress
  - personuppgifter i fältnamn
  - andra hemliga huvuden, till exempel en API-nyckel

  Rutinen säger därför att underlaget ska läsas igenom innan det skickas.
- Skärmbilder och fritext täcks inte av rensningen.
- Testet använder egna testtokens. Rensningen av en riktig token från Dex kontrollerades bara i provet i appen.
- Rutinen namnger inget godkänt AI-verktyg.

[TODO: Vad som skulle behövas för att täcka det.]

## 4. AI och ansvar

### 4.1 Ett tillfälle då AI hjälpte mig

- **Situation:** Jag hade upptäckt manuellt att jag som deltagare 01 kunde se deltagare 02:s resultat genom att ändra adressen till `/resultat/resultat-02`. Jag skrev ner det som två fel: att adressen är olika för olika deltagare och att deltagarna kan se varandras resultat. Sedan bad jag AI-assistenten (Claude Code) om hjälp att beskriva fynden.
- **AI:s förslag:**
  - **Fyndet var större än jag hade sett.** AI anropade API:t med deltagare 01:s inloggning och visade att alla fem resultaten kom tillbaka med status 200, även deltagare 05:s IG med lärarens återkoppling.
  - **Orsaken finns i API:t.** AI pekade ut var i koden felet uppstår: detaljanropet kontrollerar inte vem resultatet tillhör (`api/src/server.ts:26–31`), fast översikten gör det.
  - **Mina två fel är ett fynd.** Adressen är inte felet. Slumpmässiga id:n skulle bara göra adresserna svårare att gissa, och en adress som sprids skulle fortfarande fungera.
  - **Ett närliggande fel.** AI såg också att ett resultat som inte finns (`resultat-99`) gav status 200 och en tom sida. AI beskrev det som nära kopplat till F1 och frågade om det skulle stå under F1 eller bli ett eget fynd.
- **Hur jag bedömde förslaget:** Jag litade inte bara på AI:s beskrivning. Jag öppnade nätverksvyn själv och såg samma sak: API:t lämnade ut resultat som tillhörde andra deltagare.
- **Mitt beslut:**
  - **Jag slog ihop mina två fel till F1.** Jag höll med om att problemet ska lösas med en kontroll i API:t och inte med adresser som är svårare att gissa.
  - **Jag gjorde `resultat-99` till ett eget fynd, F8.** F1 handlar om vem som får se ett resultat, och F8 handlar om hur appen hanterar ett resultat som inte finns. Att båda rättas på samma ställe i koden gör dem inte till samma fel.
  - **AI gjorde fyndet allvarligare, men klassningen var min.** AI:s kontroll ändrade mitt fynd från "jag kan se en annan deltagares resultat" till "API:t lämnar ut allas resultat", och därför fick det allvaret Kritisk. Hur fynden skulle beskrivas och delas upp bestämde jag.

### 4.2 Förslag på ändrat arbetssätt

- **Förändring:** [TODO]
- **Varför:** [TODO]
- **Så följer teamet upp om det gör skillnad:** [TODO: något som går att räkna eller kontrollera]

### 4.3 Datahantering och ansvar med riktiga kursresultat

[TODO: Vilken fråga teamet måste reda ut innan det använder ett externt AI-verktyg, och varför.]

## Bilaga A: Övriga fynd

Här beskrivs fynden med allvaret Medel och Låg. Översikten över alla fynd finns i avsnitt 1.2.

### Fynd med allvaret Medel

#### F7: Lärarens återkoppling kapas på mobilen

- **Vad händer:** På smala skärmar visas bara de fyra första raderna av lärarens återkoppling, och resten ersätts av "…". Det finns ingen knapp för att visa hela texten. Deltagare 04 har den längsta återkopplingen och förlorar mest. Hur mycket som försvinner beror på skärmens bredd. [TODO: Prova och skriv in hur mycket som syns för deltagare 04 och 05.]
- **Förväntat:** Hela återkopplingen visas på alla skärmstorlekar. Detaljvyn är den enda platsen där återkopplingen finns.
- **Så återskapar du det:**
  1. Starta appen enligt avsnitt 3.1 och logga in som `deltagare04@example.test`.
  2. Öppna utvecklarverktygen och slå på mobilläget (Toggle device toolbar). Välj bredden 390 px, ungefär som en vanlig mobil.
  3. Klicka på kortet **Gräva guld**. Återkopplingen slutar efter fyra rader med "…".
  4. Gör fönstret bredare än 544 px. Hela texten visas.
- **Vem påverkas och när det spelar roll:** Alla studenter som läser sitt resultat på mobilen och har en återkoppling som är längre än fyra rader, varje gång. Texten slutar med "…", men det finns inget att klicka på för att läsa resten. För en student med IG kan det som försvinner vara just beskrivningen av vad som ska kompletteras.
- **Orsak i koden:** `frontend/src/style.css:174–185` begränsar texten till fyra rader med `-webkit-line-clamp: 4` och `overflow: hidden` när skärmen är högst 34rem bred, alltså 544 px.

#### F8: Ett resultat som inte finns ger en tom sida

- **Vad händer:** När en inloggad student öppnar en adress till ett resultat som inte finns, till exempel `/resultat/resultat-99`, blir hela sidan tom. Sidhuvudet med **Logga ut** försvinner, och konsolen visar samma `RangeError: Invalid time value` som i F5. API:t svarar `GET /api/results/resultat-99` med status 200 och `{"message": "Resultatet finns inte."}`.
- **Förväntat:** API:t svarar `404`, och sidan visar "Resultatet finns inte." med en länk tillbaka till översikten. Frontenden har redan stöd för det här. Den visar meddelandet när den får `404` (`frontend/src/results.tsx:82` och `:108`), men API:t svarar aldrig `404`, så grenen nås inte för ett resultat som saknas. Däremot nås den felaktigt vid `503`, se F9.
- **Så återskapar du det:**
  1. Starta appen enligt avsnitt 3.1 och öppna <http://localhost:5173>.
  2. Logga in med valfritt testkonto, till exempel `deltagare01@example.test`.
  3. Gå till <http://localhost:5173/resultat/resultat-99>. Sidan blir tom.
  4. I nätverksvyn ger `GET /api/results/resultat-99` status 200 med `"message": "Resultatet finns inte."`.
- **Vem påverkas och när det spelar roll:** Felet drabbar studenter som öppnar en felaktig eller gammal länk, till exempel ett bokmärke, en felskriven adress eller ett resultat som har dragits tillbaka. Det är mindre allvarligt än F1, F2 och F5. Inga uppgifter läcker, och det kräver en adress som inte stämmer. Men när det händer får studenten en tom sida och ingen väg tillbaka, och kan tro att resultatet har försvunnit.
- **Orsak i koden:**
  - **API:t svarar 200 när resultatet saknas.** `api/src/server.ts:28` svarar `c.json({ message: 'Resultatet finns inte.' })` utan statuskod, och då blir statusen 200.
  - **Frontenden tolkar svaret som ett resultat.** Frontenden kastar bara ett fel när svaret inte är ok (`frontend/src/api.ts:21`), så meddelandet visas i detaljvyn som om det vore ett resultat. Datumet saknas, och datumformateringen (`frontend/src/results.tsx:8`) kraschar på samma sätt som i F5.
- **Koppling till F1:** Båda fynden åtgärdas på samma ställe i API:t. När F1 rättas ska ett resultat som tillhör någon annan få exakt samma svar som ett resultat som inte finns, alltså `404`. Annars kan en student fortfarande ta reda på vilka id:n som finns genom att jämföra svaren.

#### F9: Ett tillfälligt fel visas som att resultatet inte finns

- **Vad händer:** När API:t inte kan kontrollera inloggningen svarar det `503` med meddelandet "Inloggningen kan inte kontrolleras just nu. Försök igen." Det händer när API:t behöver hämta Dex signeringsnycklar och Dex inte går att nå eller inte svarar inom 2,5 sekunder. API:t sparar nycklarna i högst 10 minuter och hämtar dem sedan på nytt. Felet uppstår därför efter en omstart av API:t, och när Dex är nere och nycklarna är äldre än 10 minuter. Detaljvyn visar då "Resultatet finns inte." utan knapp för att försöka igen. I översikten ger samma fel i stället "Det gick inte att hämta kursresultatet." och knappen **Försök igen**. [TODO: Prova stegen och skriv vad du såg.]
- **Förväntat:** Ett tillfälligt fel visas som ett tillfälligt fel, med knappen **Försök igen**, både i översikten och i detaljvyn. "Resultatet finns inte." visas bara vid `404`.
- **Så återskapar du det:**
  1. Starta appen enligt avsnitt 3.1 och logga in som `deltagare01@example.test`.
  2. Stoppa Dex och starta om API:t, så att API:t inte har några sparade nycklar: `docker-compose stop dex` och sedan `docker-compose restart api`.
  3. Öppna <http://localhost:5173/resultat/resultat-01> i samma flik. Sidan visar "Resultatet finns inte." I nätverksvyn ger `GET /api/results/resultat-01` status 503.
  4. Starta Dex igen med `docker-compose start dex`.
- **Vem påverkas och när det spelar roll:** Alla studenter som öppnar ett resultat medan Dex är nere eller långsamt. Studenten får beskedet att resultatet inte finns, fast det finns, och kan tro att det har dragits tillbaka. Utan knapp för att försöka igen ser ett tillfälligt fel ut som ett permanent.
- **Orsak i koden:**
  - **Frontenden behandlar 503 som 404 i detaljvyn.** `frontend/src/results.tsx:81–83` sätter läget `missing` vid `404`, och i detaljvyn även vid `503`.
  - **API:t skiljer redan på felen.** `api/src/auth.ts:41–44` svarar `503` med ett eget meddelande, men frontenden läser aldrig meddelandet.
  - **401 hanteras också fel.** Om API:t svarar `401`, till exempel för att Dex har fått nya signeringsnycklar, visar appen **Försök igen**. Det kan aldrig lyckas, eftersom samma token skickas igen. Studenten behöver i stället logga in på nytt.

#### F10: Översikten säger att det inte finns några resultat medan den laddar

- **Vad händer:** När översikten öppnas visas "Du har inga publicerade resultat än." direkt, innan API:t har svarat. När svaret kommer byts texten mot kortet. Det händer också när studenten går tillbaka från detaljvyn. På en snabb uppkoppling syns texten knappt, men på en långsam uppkoppling kan den stå kvar i upp till 8 sekunder, tills anropet ger svar eller avbryts. [TODO: Prova med strypt nätverk och skriv vad du såg.]
- **Förväntat:** Medan resultaten hämtas visar sidan "Hämtar kursresultat …", som detaljvyn redan gör.
- **Så återskapar du det:**
  1. Starta appen enligt avsnitt 3.1 och logga in som `deltagare01@example.test`.
  2. Öppna nätverksvyn och välj en strypt uppkoppling, till exempel 3G.
  3. Ladda om översikten. Först står "Du har inga publicerade resultat än.", och sedan visas kortet **Gräva guld**.
- **Vem påverkas och när det spelar roll:** Alla studenter, varje gång översikten laddas. Det märks mest på mobilnät. En student som ser beskedet och stänger sidan tror att resultatet inte är publicerat och kan höra av sig till läraren i onödan.
- **Orsak i koden:** Översikten startar i läget `{ status: 'list', results: [] }` i stället för `{ status: 'loading' }` (`frontend/src/results.tsx:66–68`). En tom lista ger texten om att inga resultat finns (rad 115–121). Knappen **Försök igen** sätter rätt läge (rad 91–94), så felet gäller bara första laddningen.

#### F11: Testet går igenom fast felen finns

- **Vad händer:** Projektet har ett enda automatiskt test, `frontend/checks/detail.test.jsx`. Det går igenom på originalkoden, fast F2 och F5 finns i just den vy som testet provar. API:t har inga tester alls. `api/package.json` innehåller bara typkontroll och bygge.
- **Förväntat:** Testerna ska fånga fel i det som appen lovar: att varje student bara ser sina egna resultat, att rätt betyg visas och att vyn klarar oväntade data.
- **Så återskapar du det:**
  1. Kör `docker-compose run --rm --build frontend-checks` på originalkoden (commit `13e5d53`).
  2. Testet går igenom med 1 godkänt och 0 underkända.
  3. Läs testet. Det visar detaljvyn med `grade: 'IG'` (`frontend/checks/detail.test.jsx:10`), men kontrollerar bara att kursnamnet och återkopplingen finns i sidan (rad 17–18). Att vyn visar G i stället för IG märks inte.
- **Vem påverkas och när det spelar roll:** Testet påverkar teamet direkt och alla studenter indirekt. README och `AGENTS.md` pekar ut just det här testet som kontroll efter en ändring. `AGENTS.md` säger till exempel: "Kör frontendtestet enligt README.md efter en ändring. Sammanfatta kort vad du ändrade och hur testet gick." Både utvecklare och AI-agenter kan alltså rapportera att testet gick igenom medan appens viktigaste funktioner är trasiga. Problemet uppstår varje gång någon ändrar koden och litar på testet. Det gäller särskilt AI-genererade ändringar, där agentens egen rapport om att testet gick igenom lätt blir det enda belägget.
- **Orsak:** Testet kontrollerar att text finns på sidan, inte att uppgifterna stämmer. Det provar bara ett fall där allt fungerar. Tabellen visar vilket test som hade fångat varje fynd:

  | Fynd | Test som hade fångat det | Finns i dag? |
  |------|--------------------------|--------------|
  | F1 | API-test: student A begär student B:s resultat och ska få `404` | Nej, API:t saknar tester |
  | F2 | Kontroll av betyget i detaljvyn | Nej. Testet har ett IG i sina data men kontrollerar inte betyget |
  | F5 | Detaljvyn med ett ogiltigt datum | Nej |
  | F8 | API-test: ett id som inte finns ska ge `404` | Nej, API:t saknar tester |

### Fynd med allvaret Låg

De här fynden beskrivs kortare. Inget av dem hindrar en student från att se sitt resultat, men de bör åtgärdas när de allvarligare felen är rättade.

#### F12: Utloggningen gäller bara den aktuella fliken

- **Vad händer:** **Logga ut** tar bort token ur den aktuella flikens `sessionStorage`. Om studenten har appen inloggad i flera flikar, till exempel efter att ha duplicerat fliken, är de andra flikarna fortfarande inloggade. Token återkallas inte heller, utan gäller i upp till 30 minuter efter inloggningen.
- **Orsak:** `signOut` (`frontend/src/main.tsx:90–99`) anropar bara `auth.removeUser()`, och sessionen sparas per flik (`frontend/src/auth.ts:12`). Token gäller i 30 minuter (`dex/config.yaml:21–22`).
- **Varför det spelar roll:** På en delad dator, till exempel i ett bibliotek, kan nästa person använda en flik som fortfarande är inloggad. En token som har hamnat i loggen (F3) fungerar också efter utloggningen. Beteendet är beskrivet i README, så det är ett känt val. En ändring, till exempel kortare livslängd för token, kräver ett beslut om Dex-konfigurationen.

#### F13: Översikten får mer data än den visar

- **Vad händer:** Svaret på `GET /api/results` innehåller `ownerId` och hela `feedback` för varje resultat, men översikten visar bara kurs, betyg och datum. För deltagare 01 innehåller svaret `"ownerId": "deltagare-01"` och hela återkopplingen på 188 tecken.
- **Orsak:** `listResultsFor` väljer ut fälten i `api/src/results.ts:59–60`. Frontendens typ `ResultSummary` (`frontend/src/api.ts:1–6`) saknar fälten, så de används aldrig.
- **Varför det spelar roll:** API:t bör bara skicka det som vyn behöver (dataminimering). Annars hamnar återkopplingen i fler svar och i underlag som kopieras enligt F4. `ownerId` visar dessutom hur id:na är uppbyggda.

#### F14: Varje klick på ett kort ger två likadana anrop

- **Vad händer:** När studenten klickar på ett kort skickar appen `GET /api/results/:id` två gånger. API-loggen visar till exempel två anrop till `resultat-02` med 9 millisekunders mellanrum, klockan 11:29:31.429 och 11:29:31.438 (UTC) den 11 december 2026.
- **Orsak:** `openResult` (`frontend/src/results.tsx:18–21`) hämtar resultatet och kastar svaret. Sedan hämtar detaljvyn samma resultat igen (rad 71–89).
- **Varför det spelar roll:** Belastningen på API:t fördubblas, och varje token hamnar två gånger i loggen (F3).

#### F15: Appens svar saknar säkerhetshuvuden

- **Vad händer:** `curl -s -D - -o /dev/null http://localhost:5173/` visar att appen av de vanliga säkerhetshuvudena bara skickar `Referrer-Policy: no-referrer`. `Content-Security-Policy`, `X-Frame-Options` och `X-Content-Type-Options` saknas.
- **Orsak:** `frontend/nginx.conf:10–13` lägger bara till `Referrer-Policy`.
- **Varför det spelar roll:** Utan `frame-ancestors` eller `X-Frame-Options` kan en annan webbplats bädda in appen i en ram och lura studenten att klicka (clickjacking). Utan `Content-Security-Policy` finns inget extra skydd om appen någon gång får en XSS-brist, och då kan ett främmande skript läsa token i `sessionStorage`. Allvaret är lågt, eftersom React skyddar text i vyerna automatiskt och appen har få åtgärder att lura fram.

#### F16: Publiceringsdatumet kan visas en dag för tidigt

- **Vad händer:** Ett datum som `2026-11-13` tolkas som midnatt i UTC och visas sedan i webbläsarens lokala tidszon. För en student väster om UTC, till exempel i New York, blir det "12 november 2026". Jag kontrollerade det med samma formatering som appen använder, i Node med två tidszoner. Med `TZ=Europe/Stockholm` blev resultatet "13 november 2026" och med `TZ=America/New_York` "12 november 2026".
- **Orsak:** `new Date(date)` och `Intl.DateTimeFormat` utan angiven tidszon (`frontend/src/results.tsx:5–8`).
- **Varför det spelar roll:** Studenter som är utomlands, till exempel på utbyte, ser fel publiceringsdatum. Datumet är bara information, så allvaret är lågt.

## Bilaga B: Underlag

Skärmbilderna finns i mappen `underlag/` i zip-filen.

### F1: Studenter kan läsa varandras kursresultat

Jag bad AI-assistenten (Claude Code) att återskapa F1 och ta skärmbilder av problemet. Den styrde Chrome med Playwright, loggade in som deltagare 01 och ändrade adressen enligt stegen i avsnitt 1.3. Det gjordes den 12 december 2026 på originalkoden (commit `13e5d53`), utan några kodändringar. Fönstret var 1280 × 800 pixlar. Bilderna visar bara sidan och inte adressfältet, så adressen står i tabellen.

| Bild | Adress | Inloggad som | Visar |
|------|--------|--------------|-------|
| [01-oversikt-deltagare01.png](underlag/F1/01-oversikt-deltagare01.png) | `/` | Deltagare 01 | Översikten har ett resultat: Gräva guld, betyg VG. |
| [02-eget-resultat-01.png](underlag/F1/02-eget-resultat-01.png) | `/resultat/resultat-01` | Deltagare 01 | Det egna resultatet: betyg VG och återkopplingen "Du jämförde lika stora grusprov …". |
| [03-deltagare01-ser-resultat-02.png](underlag/F1/03-deltagare01-ser-resultat-02.png) | `/resultat/resultat-02` | Deltagare 01 | Felet. Sidhuvudet visar Deltagare 01, men sidan visar deltagare 02:s resultat: betyg G och återkopplingen "Du fick bort grus och ljus sand …". Anropet `GET /api/results/resultat-02` gav `200 OK`. |

Testdatat visar att resultatet tillhör deltagare 02. `resultat-02` har `ownerId: 'deltagare-02'`, betyget G och samma återkoppling som i bild 03 (`api/src/results.ts:22–27`).

### F1 och F8: tester och loggar

| Fil | Innehåll |
|------|----------|
| [testplan-regressionstest.md](underlag/F1/testplan-regressionstest.md) | Testplanen, resultaten före och efter ändringen och mutationskontrollen |
| [red-api-tester-2026-12-13.log](underlag/F1/red-api-tester-2026-12-13.log) | Utdata från API-testet före ändringen: 12 godkända och 61 misslyckade |
| [green-api-tester-2026-12-13.log](underlag/F1/green-api-tester-2026-12-13.log) | Utdata från API-testet efter ändringen: 73 godkända |
| [dokumentationsunderlag-F1-F8.md](underlag/F1/dokumentationsunderlag-F1-F8.md) | Sammanställning av fynden, ändringen och kontrollerna |

**Skärmbilder från min egen kontroll efter ändringen.** Jag tog bilderna i Chrome som deltagare 01 den 13 december 2026. De visar adressfältet, sidan och utvecklarverktygens nätverksvy. Fliken Headers, som visar token, är inte öppen på bilderna.

| Bild | Adress | Inloggad som | Visar |
|------|--------|--------------|-------|
| [04-deltagare01-eget-resultat-01.png](underlag/F1/04-deltagare01-eget-resultat-01.png) | `/resultat/resultat-01` | Deltagare 01 | Det egna resultatet: Gräva guld, betyg VG och återkopplingen "Du jämförde lika stora grusprov …". I fliken Preview innehåller svaret `id: "resultat-01"` och `grade: "VG"`. |
| [05-deltagare01-resultat-02-404.png](underlag/F1/05-deltagare01-resultat-02-404.png) | `/resultat/resultat-02` | Deltagare 01 | Sidan "Resultatet finns inte." med länken tillbaka till översikten. Sidhuvudet visar Deltagare 01 och **Logga ut**. I nätverksvyn ger `resultat-01` `200` och `resultat-02` `404`. |
| [06-deltagare01-resultat-99-404.png](underlag/F1/06-deltagare01-resultat-99-404.png) | `/resultat/resultat-99` | Deltagare 01 | Samma sida som för `resultat-02`. I nätverksvyn ger `resultat-02` och tre anrop till `resultat-99` `404`, och alla fyra svaren är 0,2 kB. |

### F2: tester och loggar

| Fil | Innehåll |
|------|----------|
| [testplan-regressionstest.md](underlag/F2/testplan-regressionstest.md) | Testplanen, resultaten före och efter ändringen, den manuella kontrollen och mutationskontrollen |
| [red-frontend-tester-2026-12-13.log](underlag/F2/red-frontend-tester-2026-12-13.log) | Utdata från frontendtestet före ändringen: 3 godkända och 1 misslyckat |
| [green-frontend-tester-2026-12-13.log](underlag/F2/green-frontend-tester-2026-12-13.log) | Utdata från frontendtestet efter ändringen: 4 godkända |
| [dokumentationsunderlag-F2.md](underlag/F2/dokumentationsunderlag-F2.md) | Sammanställning av fyndet, ändringen och kontrollerna |

**Skärmbilder från min egen kontroll efter ändringen.** Jag tog bilderna i Chrome som deltagare 05. De visar sidan och fliken Preview i utvecklarverktygens nätverksvy, men inte adressfältet, så adressen står i tabellen. Fliken Headers, som visar token, är inte öppen på bilderna.

| Bild | Adress | Inloggad som | Visar |
|------|--------|--------------|-------|
| [01-oversikt-deltagare05.png](underlag/F2/01-oversikt-deltagare05.png) | `/` | Deltagare 05 | Översikten: Gräva guld, betyg IG, publicerat 14 november 2026. I nätverksvyn innehåller svaret på `GET /api/results` `grade: "IG"`. |
| [02-detalj-deltagare05.png](underlag/F2/02-detalj-deltagare05.png) | `/resultat/resultat-05` | Deltagare 05 | Detaljvyn: betyg IG med samma utseende som i översikten och återkopplingen "Du visade hur du förberedde grusprovet …". I nätverksvyn innehåller svaret på `GET /api/results/resultat-05` `grade: "IG"`. |

### F4: tester och loggar

Alla loggar är maskerade. De innehåller inga token, inga lösenord och inget rått underlag.

| Fil | Innehåll |
|------|----------|
| [dokumentationsunderlag-F4.md](underlag/F4/dokumentationsunderlag-F4.md) | Sammanställning av fyndet, ändringen och kontrollerna, med en förteckning över alla loggar |
| [red-api-tester-isolerad-2026-12-13.log](underlag/F4/red-api-tester-isolerad-2026-12-13.log) | Regressionstestet före ändringen: 6 godkända och 6 misslyckade |
| [green-api-tester-isolerad-efter-granskning-2026-12-13.log](underlag/F4/green-api-tester-isolerad-efter-granskning-2026-12-13.log) | Regressionstestet efter ändringen: 14 godkända |
| [slutkorning-api-tester-2026-12-13.log](underlag/F4/slutkorning-api-tester-2026-12-13.log) | Alla API-tester efter ändringen: 116 godkända, och 3 misslyckade för F5 |
| [rensat-underlag-prov-i-appen-2026-12-13.json](underlag/F4/rensat-underlag-prov-i-appen-2026-12-13.json) | Det rensade underlaget från provet i appen |

[TODO: Skärmbilder från min egen kontroll av F4.]

[TODO: Lägg till underlag för övriga fynd, om det finns med i zip-filen.]
