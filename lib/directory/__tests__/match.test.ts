import assert from 'node:assert/strict';
import { test } from 'node:test';
import { groupList, pickRole, type RoleMapping } from '../match';

const roles: RoleMapping[] = [
  { id: 1, name: 'SystemAdmin', priority: 50, groups: ['cn=IT-Admins,ou=Groups,dc=example,dc=org'] },
  { id: 10, name: 'HR', priority: 40, groups: ['HR', '0f8fad5b-d9cb-469f-a165-70867728950e'] },
  { id: 2, name: 'Chef', priority: 30, groups: ['Chefer'] },
  { id: 4, name: 'Medarbetare', priority: 10, groups: [] },
];

void test('groupList delar på ; och radbrytning men inte på komma i DN', () => {
  assert.deepEqual(groupList('cn=HR,ou=Groups,dc=x;Chefer\n  app-admin  \n'), ['cn=HR,ou=Groups,dc=x', 'Chefer', 'app-admin']);
  assert.deepEqual(groupList(null), []);
});

void test('matchar gruppnamn skiftlägesokänsligt', () => {
  assert.equal(pickRole(['chefer'], roles)?.name, 'Chef');
});

void test('ett namn i rollen matchar CN i användarens grupp-DN', () => {
  assert.equal(pickRole(['cn=HR,ou=Groups,dc=example,dc=org'], roles)?.name, 'HR');
});

void test('ett DN i rollen matchar samma CN i ett annat DN-format', () => {
  assert.equal(pickRole(['CN=IT-Admins, OU=Groups, DC=example, DC=org'], roles)?.name, 'SystemAdmin');
});

void test('objekt-id från Entra matchar', () => {
  assert.equal(pickRole(['0F8FAD5B-D9CB-469F-A165-70867728950E'], roles)?.name, 'HR');
});

void test('högst prioritet vinner vid flera matchningar', () => {
  assert.equal(pickRole(['Chefer', 'HR'], roles)?.name, 'HR');
});

void test('ingen matchning ger null', () => {
  assert.equal(pickRole(['Okänd'], roles), null);
  assert.equal(pickRole([], roles), null);
});
