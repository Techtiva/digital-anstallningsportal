import assert from 'node:assert/strict';
import { test } from 'node:test';
import { submitEmploymentSchema } from '../employment';

const base = {
  employee: { personalNumber: '198704012395', firstName: 'Anna', lastName: 'Andersson' },
  employmentDetails: {},
  salaryInfo: { sections: [{ percentage: 100, responsibilityCode: '4000' }] },
};

void test('värden som lästs från databasen (0/1 och NULL) godkänns, t.ex. från en mall', () => {
  const parsed = submitEmploymentSchema.safeParse({
    ...base,
    employmentDetails: {
      secondaryOccupation: 0,
      repeatedTemporaryEmployment: 1,
      exemptFromOvertimeCompensation: 0,
      partTimeApplication: 0,
      adjustmentDueToSicknessBenefit: 0,
      requiresCriminalRecord: 'true',
    },
    salaryInfo: {
      sections: [{ percentage: 100, responsibilityCode: '4000', project: null, counterpart: null, description: null }],
    },
  });
  assert.ok(parsed.success, JSON.stringify(parsed.error?.issues));
  const d = parsed.data.employmentDetails;
  assert.equal(d.secondaryOccupation, false);
  assert.equal(d.repeatedTemporaryEmployment, true);
  assert.equal(d.requiresCriminalRecord, true);
  assert.equal(parsed.data.salaryInfo?.sections?.[0].project, undefined);
});

void test('flaggor från formuläret blir boolean', () => {
  const parsed = submitEmploymentSchema.safeParse({
    ...base,
    employmentDetails: { partTimeApplication: 'false', exemptFromOvertimeCompensation: true },
  });
  assert.ok(parsed.success);
  assert.equal(parsed.data.employmentDetails.partTimeApplication, false);
  assert.equal(parsed.data.employmentDetails.exemptFromOvertimeCompensation, true);
});

void test('ogiltiga värden avvisas fortfarande', () => {
  const parsed = submitEmploymentSchema.safeParse({
    ...base,
    employmentDetails: { secondaryOccupation: 'kanske' },
  });
  assert.equal(parsed.success, false);
});

void test('personnumret måste vara giltigt och lagras som 12 siffror', () => {
  const ok = submitEmploymentSchema.safeParse({ ...base, employee: { ...base.employee, personalNumber: '870401-2395' } });
  assert.ok(ok.success);
  assert.equal(ok.data.employee.personalNumber, '198704012395');
  const bad = submitEmploymentSchema.safeParse({ ...base, employee: { ...base.employee, personalNumber: '198704012396' } });
  assert.equal(bad.success, false);
});
