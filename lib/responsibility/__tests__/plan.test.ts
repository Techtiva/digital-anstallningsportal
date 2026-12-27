import assert from 'node:assert/strict';
import { test } from 'node:test';
import { apiPageSchema, collectApiManagers, parseLdapCodes, planCodes, type ExistingCode } from '../plan';

void test('LDAP-värden med och utan namn; dubbletter och tomma hoppas över', () => {
  assert.deepEqual(parseLdapCodes(['4000;IT-avdelningen', '4100', ' 4000;Annat ', '', ';Namn'], ';'), [
    { code: '4000', name: 'IT-avdelningen', description: 'IT-avdelningen' },
    { code: '4100', name: '4100', description: null },
  ]);
  assert.deepEqual(parseLdapCodes(['4000 - IT'], ' - '), [{ code: '4000', name: 'IT', description: 'IT' }]);
});

void test('API-svaret valideras och chefer matchas på personnummer i valfritt format', () => {
  const page = apiPageSchema.parse({
    managers: [
      { personalNumber: '19870401-2395', responsibilityCodes: [{ code: '4000', name: 'IT' }] },
      { personalNumber: '198704012395', responsibilityCodes: [{ code: '4100', name: 'Support', description: 'Kundtjänst' }] },
      { personalNumber: 'ogiltigt', responsibilityCodes: [{ code: '1', name: 'X' }] },
    ],
    next: null,
  });
  const result = collectApiManagers([page]);
  assert.equal(result.invalidPersonalNumbers, 1);
  assert.deepEqual(result.byPersonalNumber.get('198704012395'), [
    { code: '4000', name: 'IT', description: 'IT' },
    { code: '4100', name: 'Support', description: 'Kundtjänst' },
  ]);
  assert.equal(apiPageSchema.safeParse({ managers: [{ personalNumber: 'x', responsibilityCodes: [{ code: '', name: 'X' }] }] }).success, false);
});

const row = (over: Partial<ExistingCode>): ExistingCode => ({
  id: 1,
  userId: 'anna',
  code: '4000',
  name: 'IT',
  description: 'IT',
  active: true,
  source: 'api',
  ...over,
});

void test('planen: lägg till, uppdatera, återaktivera, ta över manuell och inaktivera borttagna', () => {
  const existing = [
    row({ id: 1 }), // oförändrad
    row({ id: 2, code: '4100', name: 'Gammalt namn', description: 'Gammalt namn' }), // nytt namn
    row({ id: 3, code: '4200', active: false }), // återkommer
    row({ id: 4, code: '4300', source: 'manual' }), // tas över av synken
    row({ id: 5, code: '4400' }), // borta ur källan
    row({ id: 6, code: '9000', source: 'manual' }), // manuell, rörs inte
    row({ id: 7, userId: 'bo', code: '5000' }), // chef som inte finns i källan längre
  ];
  const desired = new Map([
    [
      'anna',
      [
        { code: '4000', name: 'IT', description: 'IT' },
        { code: '4100', name: 'Support', description: 'Support' },
        { code: '4200', name: 'IT', description: 'IT' },
        { code: '4300', name: 'IT', description: 'IT' },
        { code: '4500', name: 'Ny', description: 'Ny' },
      ],
    ],
  ]);
  const plan = planCodes(existing, desired, 'api');
  assert.deepEqual(plan.insert, [{ userId: 'anna', entry: { code: '4500', name: 'Ny', description: 'Ny' } }]);
  assert.deepEqual(plan.update.map((u) => u.id).sort(), [2, 3, 4]);
  assert.deepEqual(plan.deactivate.map((d) => d.id).sort(), [5, 7]);
});
