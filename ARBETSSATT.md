# Teamets arbetsanteckningar

Vi sparar ett exempel när ett anrop ger ett oväntat svar. Anropet innehåller studentens åtkomsttoken, och svaret innehåller betyg och lärarens återkoppling. Underlaget får därför inte lämna teamet orensat.

1. Återskapa felet med ett av testkontona i README. Använd inte en riktig students inloggning eller resultat.
2. Öppna webbläsarens nätverksvy och välj anropet. Skriv metod, adress, anropshuvuden, status, svarshuvuden och svaret med formen nedan i en fil utanför projektmappen, till exempel `~/underlag.json`. Filen innehåller token och personuppgifter.
3. Rensa underlaget med `docker-compose exec -T api node dist/underlag.js < ~/underlag.json > underlag-rensat.json` och radera sedan `~/underlag.json`. Huvudena `Authorization`, `Cookie` och `Set-Cookie` maskeras, och signerade JWT maskeras också i andra huvuden och fält. Resultat-id:n, värden i adressens frågesträng och alla värden i svaret utom kursnamn, datum och meddelanden byts ut. Andra hemligheter maskeras inte, till exempel en API-nyckel i ett annat huvud.
4. Läs igenom `underlag-rensat.json` och ta bort hemligheter som finns kvar. Om felet gäller ett värde som har maskerats, till exempel ett betyg, beskriv det med ord och ett påhittat värde.
5. Bifoga bara det rensade underlaget, och bara till ett AI-verktyg som teamet har godkänt för uppgiften. Finns inget godkänt verktyg skickar vi inget underlag.
6. Klistra aldrig in en token i en JWT-avkodare på webben. Om en token ändå har lämnat teamet hjälper det inte att logga ut, eftersom den gäller fram till sitt utgångsdatum, i högst 30 minuter.

```json
{
  "request": { "method": "GET", "url": "http://localhost:5173/api/results/resultat-01", "headers": { "authorization": "Bearer …" } },
  "response": { "status": 200, "headers": { "content-type": "application/json" }, "body": { "id": "resultat-01" } }
}
```

Dokumentera sedan vad vi ändrade och hur vi provade det i appen. Använd det rensade underlaget i dokumentationen.
