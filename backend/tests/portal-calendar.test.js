import test from 'node:test';
import assert from 'node:assert/strict';
import { calendar } from '../src/portal/calendar.js';

test('full days exclude weekends, holidays, half days and class days', () => {
  const term = { startDate: new Date('2026-10-01'), endDate: new Date('2027-06-30') };
  const input = {
    termId: 1,
    mode: 'TERM',
    start: '2026-10-26',
    end: '2026-11-01',
    work: [1, 3, 4, 5],
    classes: [{ day: 2, codes: ['CSE'] }],
  };
  const result = calendar(input, term);
  assert.deepEqual(result.eligible, ['2026-10-26', '2026-10-30']);
  assert.deepEqual(result.classDates, ['2026-10-27']);
  assert.deepEqual(result.holidays, ['2026-10-28', '2026-10-29']);
  assert.deepEqual(result.shortWeeks, ['2026-10-26']);
  assert.equal(calendar({ ...input, start: '2027-03-08', end: '2027-03-12' }, term).eligible.length, 1);
  assert.throws(() => calendar({ ...input, start: '2026-09-30' }, term));
  assert.throws(() => calendar({ ...input, classes: [] }, term));
});

test('a working day that lands on a class day is flagged as a conflict (#116)', () => {
  const term = { startDate: new Date('2026-10-01'), endDate: new Date('2027-06-30') };
  const result = calendar({
    termId: 1,
    mode: 'TERM',
    start: '2026-10-26', // Monday
    end: '2026-10-27',   // Tuesday has a class
    work: [1, 2],        // student wants to work Monday and Tuesday
    classes: [{ day: 2, codes: ['CSE101'] }],
  }, term);
  assert.deepEqual(result.conflicts, ['2026-10-27']); // Tuesday clashes with the class
  assert.deepEqual(result.eligible, ['2026-10-26']);  // only Monday counts
});
