import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { UiCase } from '@/types/case-detail';
import { buildSigningDocument, signingVisibleText } from '../case-document';

const texts = {
  managerText: 'Jag godkänner som arbetsgivarens företrädare anställningen av *{namn}* som {befattning} enligt villkoren nedan.',
  employeeText: 'Jag, *{namn}*, accepterar anställningen som {befattning} på {enhet}.',
};

const uiCase = {
  id: '10',
  employee: { firstName: 'Ny', lastName: 'Anst*älld', personalNumber: '199001011234', address: 'Gatan 1' },
  employmentDetails: {
    jobTitle: 'Handläggare',
    department: '1000 - Kommunledning',
    employmentType: 'Tillsvidareanställning',
    employmentSubtype: '',
    startDate: '2026-10-26',
    endDate: '',
    employmentLevel: 100,
    workplace: 'Stadshuset',
    collectiveAgreement: 'AB',
    regulation: 'Kommunalt regelverk',
    leaveSalaryOption: 'Semesterdagar',
    workingHours: '',
    fullTimeStandard: '40 timmar/vecka',
    workingTimeCondition: '',
    secondaryOccupation: false,
    secondaryOccupationDescription: '',
    repeatedTemporaryEmployment: false,
    overtimeExemption: true,
    partTimeApplication: false,
    adjustmentDueToSicknessBenefit: false,
  },
  salaryInfo: { salaryType: 'Månadslön', monthlySalary: 45000, hourlySalary: 0, sections: [] },
  // Databasens kolumnnamn
  // eslint-disable-next-line @typescript-eslint/naming-convention
  salarySupplements: [{ supplement_name: 'OB-tillägg', amount: 1500, valid_from: '2026-11-01', valid_until: null }],
} as unknown as UiCase;

void test('chef och arbetstagare får var sin inledning, villkoren är desamma', () => {
  const doc = buildSigningDocument(uiCase);
  const manager = signingVisibleText(uiCase, 'manager', texts, doc.hash);
  const employee = signingVisibleText(uiCase, 'employee', texts, doc.hash);

  assert.match(manager, /^# Anställningsavtal, ärende #10/);
  assert.match(manager, /arbetsgivarens företrädare anställningen av \*Ny Anställd\* som Handläggare/);
  assert.match(employee, /Jag, \*Ny Anställd\*, accepterar anställningen som Handläggare på 1000 - Kommunledning\./);
  // Allt efter inledningen är identiskt
  const tail = (t: string) => t.slice(t.indexOf('## Arbetstagare'));
  assert.equal(tail(manager), tail(employee));
});

void test('villkoren: tomma fält utelämnas, tills vidare, tillägg och kontrollsumma', () => {
  const doc = buildSigningDocument(uiCase);
  const text = signingVisibleText(uiCase, 'manager', texts, doc.hash);
  assert.match(text, /\*Personnummer:\* 19900101-XXXX/);
  assert.match(text, /\*Enhet:\* 1000 - Kommunledning/);
  assert.match(text, /\*Tillträde:\* 2026-10-26\n\*Till och med:\* Tills vidare/);
  assert.match(text, /\*Månadslön:\* 45\s000\skr/);
  assert.match(text, /\*Lönetillägg:\* OB-tillägg 1\s500\skr \(2026-11-01\)/);
  assert.match(text, /\*Undantagen från övertidsersättning:\* Ja/);
  assert.match(text, /\*Bisyssla:\* Nej/);
  assert.doesNotMatch(text, /Arbetstid:|Timlön:|Upprepad/);
  assert.ok(text.endsWith(`Dokumentets kontrollsumma: ${doc.hash.slice(0, 16)}`));
});

void test('texten påverkar inte det som signeras (hashen)', () => {
  const before = buildSigningDocument(uiCase).hash;
  signingVisibleText(uiCase, 'employee', { managerText: 'x', employeeText: 'y' }, before);
  assert.equal(buildSigningDocument(uiCase).hash, before);
});
