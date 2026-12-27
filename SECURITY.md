# Säkerhet

Tjänsten hanterar personnummer, anställningsavtal och BankID-signaturer. Vi tar därför säkerhetsproblem på stort allvar.

## Rapportera en sårbarhet

Rapportera **inte** sårbarheter som publika issues eller pull requests.

Använd i stället GitHubs privata rapportering: fliken **Security** › **Report a vulnerability** i repot. Beskriv gärna:

- vilken del som påverkas (sida, API-route, version eller commit)
- hur problemet kan återskapas
- vilken effekt det kan få, till exempel åtkomst till andras ärenden eller personuppgifter

Du får en bekräftelse inom några arbetsdagar. När problemet är åtgärdat publicerar vi en säkerhetsrådgivning och nämner dig om du vill.

## Omfattning

Rapporter är välkomna om bland annat:

- inloggning och behörigheter (lokala konton, Entra ID, SAML, OIDC, roller)
- signeringsflödet med BankID och engångslänkarna till arbetstagare
- SCIM- och LDAP-synk
- hantering av personuppgifter och hemligheter i systeminställningarna

BankID:s testcertifikat i `certs/bankid-test/` är publika och avsiktligt med i repot. De är ingen sårbarhet.

## Versioner som stöds

Säkerhetsrättningar görs i den senaste versionen på `main`.
