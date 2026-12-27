import assert from 'node:assert/strict';
import { test } from 'node:test';
import { planSync, type Account, type PlanInput } from '../plan';
import type { RoleMapping } from '../match';

const roles: RoleMapping[] = [
  { id: 10, name: 'HR', priority: 40, groups: ['HR'] },
  { id: 2, name: 'Chef', priority: 30, groups: ['Chefer'] },
  { id: 4, name: 'Medarbetare', priority: 10, groups: [] },
];
const now = new Date('2026-10-30T12:00:00Z');
const daysAgo = (n: number) => new Date(now.getTime() - n * 86_400_000);

function account(over: Partial<Account>): Account {
  return {
    id: 'a1',
    email: 'anna@example.org',
    name: 'Anna',
    externalId: 'uuid-anna',
    ldapDn: 'uid=anna,ou=People,dc=example,dc=org',
    personalNumber: null,
    phone: null,
    source: 'ldap',
    roleId: 4,
    roleSource: 'groups',
    disabled: false,
    disabledBySync: false,
    missingSince: null,
    ...over,
  };
}

const anna = { externalId: 'uuid-anna', dn: 'uid=anna,ou=People,dc=example,dc=org', username: 'anna', email: 'anna@example.org', name: 'Anna', groups: ['HR'] };
const other = { externalId: 'uuid-bo', dn: 'uid=bo,ou=People,dc=example,dc=org', username: 'bo', email: 'bo@example.org', name: 'Bo', groups: [] };

const input = (over: Partial<PlanInput>): PlanInput => ({
  existing: [],
  found: [],
  policy: { action: 'disable', graceDays: 7, now },
  roles,
  defaultRoleId: 4,
  ...over,
});

void test('nya användare skapas med roll från grupper, annars standardroll', () => {
  const plan = planSync(input({ found: [anna, other] }));
  assert.deepEqual(plan.create.map((c) => [c.user.email, c.roleId]), [['anna@example.org', 10], ['bo@example.org', 4]]);
});

void test('utan grupper på någon roll får nya konton standardroll och befintliga roller rörs inte', () => {
  const noMapping = roles.map((r) => ({ ...r, groups: [] }));
  const plan = planSync(input({ found: [anna], existing: [account({ roleId: 2 })], roles: noMapping }));
  assert.equal(plan.update.length, 0);
});

void test('rollen uppdateras från grupper, men inte för manuellt satta roller', () => {
  assert.deepEqual(planSync(input({ found: [anna], existing: [account({})] })).update[0].changes, { roleId: 10 });
  assert.equal(planSync(input({ found: [anna], existing: [account({ roleSource: 'manual' })] })).update.length, 0);
});

void test('befintligt konto kopplas via e-post och får externt id och DN', () => {
  const plan = planSync(input({ found: [anna], existing: [account({ source: 'idp', externalId: null, ldapDn: null, roleId: 10 })] }));
  assert.deepEqual(plan.update[0].changes, { externalId: 'uuid-anna', ldapDn: anna.dn });
  assert.equal(plan.create.length, 0);
});

void test('saknat synkat konto markeras först, inaktiveras efter grace-perioden', () => {
  const fresh = planSync(input({ found: [other], existing: [account({})] }));
  assert.deepEqual(fresh.markMissing.map((m) => m.id), ['a1']);
  assert.equal(fresh.disable.length, 0);

  const within = planSync(input({ found: [other], existing: [account({ missingSince: daysAgo(3) })] }));
  assert.equal(within.disable.length, 0);

  const after = planSync(input({ found: [other], existing: [account({ missingSince: daysAgo(8) })] }));
  assert.deepEqual(after.disable.map((d) => d.id), ['a1']);
});

void test('grace 0 och borttagning hanteras direkt', () => {
  const plan = planSync(input({ found: [other], existing: [account({})], policy: { action: 'delete', graceDays: 0, now } }));
  assert.deepEqual(plan.markMissing.map((m) => m.id), ['a1']);
  assert.deepEqual(plan.remove.map((r) => r.id), ['a1']);
});

void test('konton som inte skapats av synken inaktiveras aldrig', () => {
  const plan = planSync(input({ found: [other], existing: [account({ source: 'idp', missingSince: daysAgo(30) })] }));
  assert.equal(plan.markMissing.length + plan.disable.length + plan.remove.length, 0);
});

void test('ett tomt katalogsvar gör inga konton saknade (troligen ett fel)', () => {
  const plan = planSync(input({ found: [], existing: [account({ missingSince: daysAgo(30) })] }));
  assert.equal(plan.disable.length + plan.markMissing.length, 0);
});

void test('konto som kommer tillbaka aktiveras om synken inaktiverade det', () => {
  const plan = planSync(input({ found: [anna], existing: [account({ missingSince: daysAgo(10), disabled: true, disabledBySync: true, roleId: 10 })] }));
  assert.deepEqual(plan.returned, [{ id: 'a1', email: 'anna@example.org', enable: true }]);
});

void test('personnummer synkas bara när attributet är inställt', () => {
  const existing = [account({ roleId: 10 })];
  // Inte inställt (undefined): ingen ändring
  assert.equal(planSync(input({ found: [anna], existing })).update.length, 0);
  // Inställt: sätts, och ett saknat värde i katalogen tömmer det
  const set = planSync(input({ found: [{ ...anna, personalNumber: '198704012395' }], existing }));
  assert.deepEqual(set.update[0].changes, { personalNumber: '198704012395' });
  const cleared = planSync(
    input({ found: [{ ...anna, personalNumber: null }], existing: [account({ roleId: 10, personalNumber: '198704012395' })] })
  );
  assert.deepEqual(cleared.update[0].changes, { personalNumber: null });
});

void test('telefonnummer synkas bara när attributet är inställt', () => {
  const existing = [account({ roleId: 10, phone: '08-1' })];
  assert.equal(planSync(input({ found: [anna], existing })).update.length, 0);
  assert.deepEqual(planSync(input({ found: [{ ...anna, phone: '08-2' }], existing })).update[0].changes, { phone: '08-2' });
  assert.deepEqual(planSync(input({ found: [{ ...anna, phone: null }], existing })).update[0].changes, { phone: null });
});
