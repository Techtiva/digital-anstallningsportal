import assert from 'node:assert/strict';
import { test } from 'node:test';
import { titleCase, toLookupResult, type Folkbokforingspost } from '../map';

const pnr = '198103312388';

const post = (extra: Partial<Folkbokforingspost> = {}): Folkbokforingspost => ({
  identitet: { identitetsbeteckning: pnr },
  skyddAvPersonuppgifter: 'SAKNAS',
  namn: { fornamn: { namn: 'Anna Maria' }, mellannamn: { namn: 'Berg' }, efternamn: { namn: 'Andersson' } },
  folkbokforing: { adress: { gatuadress: 'STORGATAN 1', postnummer: '11122', postort: 'STOCKHOLM' } },
  ...extra,
});

void test('namn och folkbokföringsadress fylls i', () => {
  const r = toLookupResult({ folkbokforingsposter: [post()] }, pnr);
  assert.equal(r.outcome, 'found');
  assert.deepEqual(r.person, {
    firstName: 'Anna Maria',
    lastName: 'Berg Andersson',
    address: 'STORGATAN 1',
    postalCode: '111 22',
    city: 'Stockholm',
  });
});

void test('särskild postadress (kontaktadress) går före folkbokföringsadressen', () => {
  const r = toLookupResult(
    {
      folkbokforingsposter: [
        post({
          kontaktadress: {
            sverige: { careOf: 'Svensson', gatuadress: 'Box 12', adressfortsattning: 'Plan 3', postnummer: '17200', postort: 'UPPLANDS VÄSBY' },
          },
        }),
      ],
    },
    pnr
  );
  assert.equal(r.person?.address, 'c/o Svensson, Box 12, Plan 3');
  assert.equal(r.person?.city, 'Upplands Väsby');
});

void test('skyddade, avregistrerade (t.ex. avlidna) och saknade personer ger ingen träff och inga uppgifter', () => {
  const cases: [string, Parameters<typeof toLookupResult>[0], string][] = [
    ['skyddad folkbokföring', { folkbokforingsposter: [post({ skyddAvPersonuppgifter: 'SKYDDAD_FOLKBOKFORING' })] }, 'protected'],
    ['sekretessmarkering', { folkbokforingsposter: [post({ skyddAvPersonuppgifter: 'SEKRETESSMARKERING' })] }, 'protected'],
    [
      'avliden',
      {
        folkbokforingsposter: [
          post({ avregistrering: { orsakskod: 'AV', orsakskodsbeskrivning: 'Avliden', avregistreringsdatum: '20200101' } }),
        ],
      },
      'deregistered',
    ],
    [
      'saknas',
      { folkbokforingsposter: [], fel: [{ id: pnr, orsakskod: 404, orsakskodsbeskrivning: 'Personen saknas i registret' }] },
      'not_found',
    ],
  ];
  for (const [label, response, outcome] of cases) {
    const r = toLookupResult(response, pnr);
    assert.equal(r.person, null, label);
    // Utfallet finns bara för serverns logg; det som når användaren är detsamma för alla
    assert.equal(r.outcome, outcome, label);
    assert.deepEqual(Object.keys(r).sort(), ['outcome', 'person'], label);
  }
});

void test('titleCase hanterar bindestreck och svenska tecken', () => {
  assert.equal(titleCase('SKÄRHOLMEN'), 'Skärholmen');
  assert.equal(titleCase('KÅGE-ÖSTERBY'), 'Kåge-Österby');
});
