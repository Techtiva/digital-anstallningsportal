import assert from 'node:assert/strict';
import { test } from 'node:test';
import { codesFrom, matchAccounts, normalizePhone, phoneFrom, selectFields, type GraphUser } from '../map';

const anna: GraphUser = {
  id: 'aaaa-1111',
  mail: 'Anna@Example.org',
  userPrincipalName: 'anna@example.onmicrosoft.com',
  businessPhones: ['  08-123 456  '],
  mobilePhone: '070-111 22 33',
  department: '4000;IT-avdelningen',
  onPremisesExtensionAttributes: { extensionAttribute1: '4000;IT,4100;Support' },
  // Katalogutökningar heter så i Graph
  // eslint-disable-next-line @typescript-eslint/naming-convention
  extension_abc_ansvarskoder: ['2000;Utbildning', '3000'],
};

void test('$select: id, e-post och attributens översta nivå', () => {
  assert.deepEqual(selectFields({ phone: 'mobilePhone', codes: 'onPremisesExtensionAttributes.extensionAttribute1' }), [
    'id',
    'mail',
    'userPrincipalName',
    'otherMails',
    'mobilePhone',
    'onPremisesExtensionAttributes',
  ]);
});

void test('telefonnummer från businessPhones eller mobilePhone', () => {
  assert.equal(phoneFrom(anna, 'businessPhones'), '08-123 456');
  assert.equal(phoneFrom(anna, 'mobilePhone'), '070-111 22 33');
  assert.equal(phoneFrom({ id: 'x', businessPhones: [] }, 'businessPhones'), null);
  assert.equal(normalizePhone('   '), null);
});

void test('ansvarskoder från sträng, nästlat attribut och lista', () => {
  assert.deepEqual(codesFrom(anna, { attribute: 'department', listSeparator: ',', separator: ';' }), [
    { code: '4000', name: 'IT-avdelningen', description: 'IT-avdelningen' },
  ]);
  assert.deepEqual(
    codesFrom(anna, { attribute: 'onPremisesExtensionAttributes.extensionAttribute1', listSeparator: ',', separator: ';' }).map((c) => c.code),
    ['4000', '4100']
  );
  assert.deepEqual(
    codesFrom(anna, { attribute: 'extension_abc_ansvarskoder', listSeparator: ',', separator: ';' }).map((c) => c.code),
    ['2000', '3000']
  );
  assert.deepEqual(codesFrom(anna, { attribute: 'saknas', listSeparator: ',', separator: ';' }), []);
});

void test('matchning: Entra-objekt-id före e-post, skiftlägesokänsligt, ett konto en gång', () => {
  const accounts = [
    { id: 'u1', email: 'annan@example.org', azureId: 'aaaa-1111' },
    { id: 'u2', email: 'anna@example.org', azureId: null },
    { id: 'u3', email: 'bo@example.onmicrosoft.com', azureId: null },
  ];
  const bo: GraphUser = { id: 'bbbb-2222', mail: null, userPrincipalName: 'BO@example.onmicrosoft.com' };
  const matched = matchAccounts([anna, bo, { id: 'cccc', mail: 'okand@example.org' }], accounts);
  assert.equal(matched.get('u1')?.id, 'aaaa-1111');
  assert.equal(matched.has('u2'), false);
  assert.equal(matched.get('u3')?.id, 'bbbb-2222');
  assert.equal(matched.size, 2);
});
