import assert from 'node:assert/strict';
import { test } from 'node:test';
import { maskPersonnummer, parsePersonnummer, personnummerError } from '../personnummer';

const today = new Date('2026-10-31');

void test('12 siffror med eller utan bindestreck', () => {
  assert.equal(parsePersonnummer('198704012395', today), '198704012395');
  assert.equal(parsePersonnummer('19870401-2395', today), '198704012395');
});

void test('10 siffror får sekel efter dagens datum, + betyder 100 år eller äldre', () => {
  assert.equal(parsePersonnummer('870401-2395', today), '198704012395');
  assert.equal(parsePersonnummer('8704012395', today), '198704012395');
  assert.equal(parsePersonnummer('121212-1212', today), '201212121212');
  assert.equal(parsePersonnummer('121212+1212', today), '191212121212');
});

void test('samordningsnummer (dag + 60) godtas', () => {
  const samordning = `19900172123${checkDigit('900172123')}`;
  assert.equal(parsePersonnummer(samordning, today), samordning);
});

void test('fel kontrollsiffra, ogiltigt datum och skräp avvisas', () => {
  assert.equal(parsePersonnummer('198704012396', today), null);
  assert.equal(parsePersonnummer('198713012395', today), null);
  assert.equal(parsePersonnummer('abc', today), null);
  assert.equal(parsePersonnummer('', today), null);
  assert.equal(parsePersonnummer(null, today), null);
});

void test('felmeddelanden och maskning', () => {
  assert.equal(personnummerError('198704012395'), null);
  assert.match(personnummerError('1987040123') ?? '', /inte giltigt/);
  assert.match(personnummerError('12345') ?? '', /12 siffror/);
  assert.equal(maskPersonnummer('198704012395'), '19870401-XXXX');
});

/** Kontrollsiffran för nio siffror (Luhn), för att bygga testnummer */
function checkDigit(nine: string): string {
  let sum = 0;
  for (let i = 0; i < 9; i++) {
    let d = Number(nine[i]) * (i % 2 === 0 ? 2 : 1);
    if (d > 9) d -= 9;
    sum += d;
  }
  return String((10 - (sum % 10)) % 10);
}
