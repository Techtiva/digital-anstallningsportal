import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatDate, formatDateTime } from '../format-date';

void test('datum som ÅÅÅÅ-MM-DD i svensk tid', () => {
  assert.equal(formatDate('2026-11-02'), '2026-11-02');
  assert.equal(formatDate(new Date('2026-11-02T12:00:00Z')), '2026-11-02');
  // Midnatt svensk tid lagrad som UTC föregående dag
  assert.equal(formatDate('2026-11-01T23:00:00.000Z'), '2026-11-02');
  assert.equal(formatDate(''), '');
  assert.equal(formatDate(null, '—'), '—');
  assert.equal(formatDate('inte ett datum', '—'), '—');
});

void test('tid som ÅÅÅÅ-MM-DD TT:MM i svensk tid (vinter- och sommartid)', () => {
  assert.equal(formatDateTime('2026-10-30T16:18:00.000Z'), '2026-10-30 17:18');
  assert.equal(formatDateTime('2026-07-01T06:05:00Z'), '2026-07-01 08:05');
  assert.equal(formatDateTime('2026-01-01T23:30:00Z'), '2026-01-02 00:30');
  assert.equal(formatDateTime(undefined, '–'), '–');
});
