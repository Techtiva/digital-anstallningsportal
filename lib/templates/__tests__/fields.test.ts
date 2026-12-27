import assert from 'node:assert/strict';
import { test } from 'node:test';
import { applyTemplateData, pickTemplateData, TEMPLATE_GROUPS } from '../fields';

const caseForm = {
  recruiter: { responsibilityCode: '52410' },
  employee: {
    personalNumber: '19900101-1234',
    firstName: 'Anna',
    lastName: 'Andersson',
    recruitmentPath: 'Intern',
    email: 'anna@example.org',
    phone: '070-1234567',
    address: 'Gatan 1',
    postalCode: '17200',
    city: 'Stad',
    registerExtracts: [{ extractTypeCode: 'BR', issuedDate: '2026-01-01' }],
  },
  employmentDetails: {
    jobTitle: 'Undersköterska',
    employmentType: 2,
    startDate: '2026-01-01',
    endDate: '2026-06-30',
    collectiveAgreement: 1,
    salaryType: 1,
    requiresCriminalRecord: 'true',
  },
  salaryInfo: {
    monthlySalary: 29500,
    salaryType: 1,
    sections: [{ percentage: 100, responsibilityCode: '52410', operation: '5200' }],
  },
};

void test('pickTemplateData tar bara med valda grupper', () => {
  const picked = pickTemplateData(caseForm, ['person', 'position']);
  assert.deepEqual(picked, {
    employee: {
      personalNumber: '19900101-1234',
      firstName: 'Anna',
      lastName: 'Andersson',
      recruitmentPath: 'Intern',
    },
    employmentDetails: { jobTitle: 'Undersköterska', employmentType: 2 },
  });
});

void test('pickTemplateData utan perioden tar inte med datum', () => {
  const picked = pickTemplateData(caseForm, ['terms', 'salary', 'accounting']);
  assert.equal(picked.employmentDetails?.startDate, undefined);
  assert.equal(picked.employmentDetails?.endDate, undefined);
  assert.equal(picked.employmentDetails?.collectiveAgreement, 1);
  assert.equal(picked.salaryInfo?.monthlySalary, 29500);
  assert.equal(picked.recruiter, undefined);
});

void test('applyTemplateData behåller formulärets övriga fält', () => {
  const current = {
    recruiter: { responsibilityCode: '1300' },
    employee: { firstName: '', lastName: '', email: 'ifyllt@example.org' },
  };
  const applied = applyTemplateData(current, { employee: { firstName: 'Anna', lastName: 'Andersson' } });
  assert.deepEqual(applied, {
    employee: { firstName: 'Anna', lastName: 'Andersson', email: 'ifyllt@example.org' },
  });
});

void test('varje fält hör till högst en grupp', () => {
  const seen = new Set<string>();
  for (const group of TEMPLATE_GROUPS) {
    for (const [section, fields] of Object.entries(group.fields)) {
      for (const field of fields) {
        const key = `${section}.${field}`;
        assert.ok(!seen.has(key), `${key} finns i flera grupper`);
        seen.add(key);
      }
    }
  }
});
