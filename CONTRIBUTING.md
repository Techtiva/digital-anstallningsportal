# Bidra

Tack för att du vill bidra! Felrapporter, förbättringsförslag och pull requests är välkomna.

## Licens för bidrag

Projektet är licensierat enligt [EUPL-1.2](LICENSE). Genom att skicka ett bidrag godkänner du att det licensieras under samma licens.

Varje commit ska vara signerad enligt [Developer Certificate of Origin](https://developercertificate.org/) (DCO). Signeringen intygar att du har rätt att lämna bidraget. Lägg till raden med `-s`:

```sh
git commit -s -m "Beskrivning av ändringen"
```

Det ger raden `Signed-off-by: Ditt Namn <din@epost>` i commit-meddelandet.

## Komma igång

Se [README.md](README.md) för hur tjänsten startas lokalt. Använd testläget och testdata. Använd bara [Skatteverkets testpersonnummer](https://skatteverket.entryscape.net/rowstore/dataset/b4de7df7-63c0-4e7e-bb59-1f156a591763), aldrig riktiga personnummer eller personuppgifter, varken i kod, tester, skärmbilder eller issues.

## Innan du skickar en pull request

```sh
npm run lint
npm run type-check
npm run test:unit
```

Alla tre ska gå igenom. CI kör samma kontroller.

## Riktlinjer

- **En sak per pull request.** Beskriv vad som ändras och varför.
- **Databasändringar** görs som en ny Flyway-migrering i `db/migration` (`V<nästa nummer>__beskrivning.sql`). Ändra aldrig en befintlig migrering.
- **Användargränssnittet** är på svenska. Bekräftelsefrågor visas med `useConfirm()` från `components/common`, aldrig med `alert()`/`confirm()`/`prompt()`.
- **Inställningar** som administratörer ska kunna ändra hör hemma i Systeminställningar, inte i miljövariabler.
- **Hemligheter** får aldrig committas. `.env.local` och riktiga certifikat ska stanna lokalt.

## Säkerhetsproblem

Rapportera dem privat enligt [SECURITY.md](SECURITY.md), inte som issues.
