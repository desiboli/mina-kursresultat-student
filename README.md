# Mina kursresultat

Projekt för delkurs 2. Appen är till för att deltagare ska kunna logga in, se sitt eget publicerade kursresultat, läsa lärarens återkoppling och logga ut. Alla konton och kursresultat är fiktiva.

## Starta appen

Starta Docker Desktop eller motsvarande Docker-miljö. Öppna en terminal i projektmappen och kör följande. Docker hämtar byggavbilder och paket första gången. Node.js körs i Docker.

```sh
docker-compose up --build -d --wait
```

Öppna [Mina kursresultat](http://localhost:5173) och välj **Logga in**. Använd adressen med `localhost`, som är registrerad hos Dex. Appen använder port 5173 och Dex använder port 5556.

Testkontonas e-postadresser är `deltagare01@example.test` till `deltagare05@example.test`.

Testlösenordet för alla fem konton är `Kursdemo2026!`.

Välj **Logga ut** för att rensa appens session i den aktuella fliken. Nästa inloggning går via Dex. En redan utfärdad åtkomsttoken gäller fram till sitt utgångsdatum, i högst 30 minuter.

Stoppa appen med `docker-compose down`. Visa status med `docker-compose ps` och läs loggarna med `docker-compose logs`.

## Var finns koden?

| Mapp | Ansvar |
| --- | --- |
| [`frontend/`](frontend/) | React, TypeScript och Vite. Webbservern levererar den byggda appen och skickar `/api/` vidare till API:t på samma adress som appen. |
| [`api/`](api/) | Hono på Node.js och TypeScript. De fem skrivskyddade testresultaten finns i [`results.ts`](api/src/results.ts). |
| [`dex/`](dex/) | Officiella Dex-avbilden med lokal konfiguration och fem konton, vars lösenord är bcrypt-hashade. Dex lagrar bland annat signeringsnycklar i SQLite i Docker-volymen `dex-data`. |

Webbappen använder `oidc-client-ts` för inloggning med OpenID Connect och auktoriseringskod med PKCE. API:t använder `jose` för att kontrollera åtkomsttoken med Dex signeringsnycklar. [Dex dokumentation om lokala konton](https://dexidp.io/docs/connectors/local/) · [Dex 2.46.1 och dess tokenformat](https://github.com/dexidp/dex/blob/v2.46.1/server/tokens/issuer.go)

Teamets rutin för felsökning finns i [arbetsanteckningarna](ARBETSSATT.md).

## Prova appen

- Logga in som deltagare 01. Översikten ska ha ett resultat. Öppna det och kontrollera kursnamn, betyg, publiceringsdatum och återkoppling.
- Logga ut och logga in som en annan deltagare. Öppna kursresultatet för det kontot.
- Visa nätverksanropen i webbläsarens utvecklarverktyg. `GET /api/results` hämtar översikten och `GET /api/results/:id` hämtar detaljerna. Ett anrop utan giltig åtkomsttoken ger `401`.

```sh
curl -i http://localhost:5173/api/results
```

Kör frontendens detaljtest med Docker.

```sh
docker-compose run --rm --build frontend-checks
```

Kör API:ts tester med Docker.

```sh
docker-compose run --rm --build api-checks
```
