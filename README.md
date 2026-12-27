# Digital anställningsportal

En webbtjänst för anställningsavtal. Rekryteraren fyller i ett formulär i fem steg. Chefen och arbetstagaren signerar sedan med BankID, och avtalet sparas som PDF. Det mesta av innehållet går att ändra under Administration utan kodändringar: titlar, anställningsformer, kollektivavtal och regelverk, och dessutom inloggning, användarkatalog, utseende och integrationer.

## Flödet

1. **Ny anställning:** rekryterare, arbetstagare, anställningsuppgifter, lön och kontering, och granskning.
2. **Chefen signerar** med BankID. Ärendet kan också få en andra chef som signerar i stället.
3. **Arbetstagaren signerar** via en engångslänk som skickas med e-post. Hen behöver inget konto, bara BankID på det egna personnumret.
4. **Klart:** ärendet får status Avslutat och ett PDF-avtal med båda signaturerna och historiken.

## Teknik

| Del                             | Används till                                                             |
| ------------------------------- | ------------------------------------------------------------------------ |
| Next.js 16, React 19, MUI 7     | Webbapp och API                                                          |
| next-auth                       | Inloggning: lokala konton (testläge), Microsoft Entra ID, SAML 2.0, OIDC |
| MariaDB                         | Data; schemat versioneras med Flyway (`db/migration`)                    |
| Redis                           | Delad cache, rate limiting och inloggningsdata mellan instanser          |
| Gotenberg                       | PDF-generering                                                           |
| BankID RP API v6                | Signering (testmiljön som standard)                                      |
| Skatteverket (Navet)            | Valfritt uppslag av namn och adress på personnummer                      |
| LDAP, SCIM 2.0, Microsoft Graph | Användare, roller, telefonnummer och ansvarskoder från katalogen         |
| Caddy                           | Lastbalanserare framför flera app- och PDF-instanser                     |

## Kom igång

### Krav

- Docker med Compose
- Node.js 24, om appen ska köras utanför Docker
- MariaDB 11. Alternativt används den medföljande databasen i Docker, se nedan.

### 1. Miljövariabler

Kopiera exemplet och fyll i värdena:

```sh
cp .env.example .env.local
```

Det här behövs minst:

- `MARIADB_HOST`, `MARIADB_USERNAME`, `MARIADB_PASSWORD`, `MARIADB_DATABASE`
- `NEXTAUTH_SECRET` och `NEXTAUTH_URL`
- `SETTINGS_ENCRYPTION_KEY`, minst 32 tecken. Utan den går det inte att spara hemligheter under Systeminställningar, till exempel SMTP-lösenord och klienthemligheter.

Generera hemligheter med till exempel `openssl rand -base64 32`. Alla variabler och deras standardvärden finns i [lib/env.ts](lib/env.ts). `.env.local` byggs aldrig in i Docker-imagen, utan läses när containrarna startar.

### 2a. Allt i Docker, med egen databas (enklast)

```sh
docker compose -f docker-compose.yml -f docker-compose.localdb.yml --profile dev up -d --build
```

Det startar MariaDB, Flyway (schemat), appen, Redis, Gotenberg, lastbalanseraren och, via profilen `dev`, Mailpit och OpenLDAP.

| Tjänst                    | Adress                |
| ------------------------- | --------------------- |
| Appen                     | http://localhost:3000 |
| Mailpit (utskickade mejl) | http://localhost:8025 |
| MariaDB från värden       | localhost:3307        |

Börja om med en tom databas:

```sh
docker compose -f docker-compose.yml -f docker-compose.localdb.yml down -v
```

### 2b. Databas på värden

Utan `docker-compose.localdb.yml` ansluter containrarna till MariaDB på värden. Adressen är `host.docker.internal` och kan ändras med `DOCKER_MARIADB_HOST`.

```sh
docker compose up -d --build
docker compose up -d --scale app=4 --scale gotenberg=4   # fler instanser
```

Appen ansluter alltid till port 3306.

### 2c. Utvecklingsserver

`next dev` behöver Redis på `localhost:6379` och PDF-tjänsten på `localhost:3002`. Compose publicerar inte Redis, och lastbalanseraren som publicerar PDF-tjänsten startar även appen i Docker. Flytta därför den till en annan port:

```sh
docker run -d --name redis-dev -p 127.0.0.1:6379:6379 redis:7.4-alpine
APP_PORT=3100 docker compose up -d lb     # PDF-tjänsten på localhost:3002, Docker-appen på 3100
docker compose run --rm flyway            # databasschemat
npm install
npm run dev                               # http://localhost:3000
```

### 3. Installationsguiden

Första gången appen startar mot en tom databas skrivs en **installationskod** till loggen:

```sh
docker compose logs app
```

Öppna appen och ange koden. Guiden skapar den första SystemAdmin och låter dig välja miljö:

- **Testläge:** inloggning med e-post och lösenord. Användare kan skapas manuellt, och testdata kan läggas in för att prova hela flödet.
- **Produktion:** inloggning endast via SSO (Entra, SAML eller OIDC). Lokala konton stängs av.

Läget kan bytas senare under Administration › Miljö.

## Konfiguration i tjänsten

Det mesta ställs in under **Administration** av en SystemAdmin. Ändringarna gäller direkt i alla instanser, utan omstart.

- **Register:** titlar, anställningsformer, löneformer, regelverk, kollektivavtal, heltidsmått, semester/ferie, tidsbegränsade former, lönetillägg, arbetstidstyper och rekryteringsvägar. Kopplingar mellan registren styr vad som går att välja i formuläret.
- **Systeminställningar:** miljö, utseende (namn och färger), inloggning, användarkatalog (LDAP/SCIM), roller och grupper, telefonnummer, ansvarskoder, användare, folkbokföring, signering (BankID-texter), e-post (SMTP) och loggning.

Inloggningsvariablerna i env (`AUTH_PROVIDER`, `AZURE_*`, `SAML_*`, `OIDC_*`) är bara startvärden tills något har sparats i GUI:t. Om en felkonfigurerad inloggning låser ute alla, sätt `AUTH_SETTINGS_SOURCE=env` för att tillfälligt läsa inloggningen från env.

## BankID

Som standard används BankID:s testmiljö med testcertifikaten i `certs/bankid-test/`. I Docker sätts sökvägarna automatiskt. Med `npm run dev` anges de i `.env.local` (`BANKID_CERT_PATH`, `BANKID_KEY_PATH`, `BANKID_CA_PATH`). För att signera i testmiljön behövs ett test-BankID, som skapas på demo.bankid.com.

För produktion byter du `BANKID_API_URL` och certifikaten mot era egna.

## Kodstruktur

| Katalog              | Innehåll                                                                  |
| -------------------- | ------------------------------------------------------------------------- |
| `app/`               | Sidor och API-routes (App Router)                                         |
| `components/`        | React-komponenter; gemensamma delar i `components/common`                 |
| `lib/`               | Affärslogik, databas, inloggning, BankID, PDF, katalogsynk, inställningar |
| `db/migration/`      | Flyway-migreringar (`V1__…`, `V2__…`)                                     |
| `docker/`            | Caddyfile och OpenLDAP-testdata                                           |
| `certs/bankid-test/` | BankID:s publika testcertifikat                                           |

Bekräftelsefrågor till användaren visas med `useConfirm()` från `components/common`, aldrig med webbläsarens `confirm()`/`alert()`. Lint-regeln `no-alert` stoppar dem.

## Kommandon

```sh
npm run dev          # utvecklingsserver
npm run build        # produktionsbygge
npm run lint         # ESLint
npm run type-check   # TypeScript
npm run test:unit    # enhetstester (lib/**/__tests__)
npm run format       # Prettier
```

## Databasändringar

Lägg till en ny fil i `db/migration` med nästa versionsnummer, till exempel `V9__beskrivning.sql`. Ändra aldrig en migrering som redan har körts. Flyway kör nya migreringar automatiskt innan appen startar i Docker.

## Bidra

Se [CONTRIBUTING.md](CONTRIBUTING.md). Säkerhetsproblem rapporteras enligt [SECURITY.md](SECURITY.md), inte som publika issues.

## Licens

Copyright © 2026 Martin Thollander

Licensierat enligt EUPL, version 1.2 (EUPL-1.2). Se [LICENSE](LICENSE) för den svenska licenstexten. Alla språkversioner som Europeiska kommissionen har godkänt är likvärdiga och finns på [joinup.ec.europa.eu](https://joinup.ec.europa.eu/collection/eupl/eupl-text-eupl-12).

BankID:s testcertifikat i `certs/bankid-test/` kommer från BankID och omfattas inte av licensen.
