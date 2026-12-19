import test from 'node:test';
import assert from 'node:assert/strict';
import { checkReport } from '../src/portal/report.js';

const signed = ['2026-10-05', '2026-10-06', '2026-10-07'].map(date => ({ date, signed: true }));

test('a valid report (right count, all signed) passes (#123)', () => {
  const result = checkReport(signed, 3);
  assert.equal(result.valid, true);
  assert.equal(result.countMatches, true);
  assert.deepEqual(result.unsignedDays, []);
});

test('a missing company signature fails and is listed (#123)', () => {
  const days = [...signed.slice(0, 2), { date: '2026-10-07', signed: false }];
  const result = checkReport(days, 3);
  assert.equal(result.valid, false);
  assert.equal(result.countMatches, true);
  assert.deepEqual(result.unsignedDays, ['2026-10-07']);
});

test('an incorrect day count fails (#123)', () => {
  const result = checkReport(signed, 5);
  assert.equal(result.valid, false);
  assert.equal(result.countMatches, false);
  assert.equal(result.actualDays, 3);
  assert.equal(result.expectedDays, 5);
});
