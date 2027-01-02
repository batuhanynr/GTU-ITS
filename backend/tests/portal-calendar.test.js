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

test('the 2028 and 2029 holiday calendars are defined so later terms can plan', () => {
  const term = { startDate: new Date('2028-01-01'), endDate: new Date('2029-12-31') };
  const base = { termId: 1, mode: 'BREAK', work: [1, 2, 3, 4, 5], classes: [] };
  // A 2028 summer break used to throw "bu yılın tatil takvimi tanımlı değil"; now it plans.
  assert.doesNotThrow(() => calendar({ ...base, start: '2028-07-03', end: '2028-07-14' }, term));
  assert.doesNotThrow(() => calendar({ ...base, start: '2029-02-12', end: '2029-02-16' }, term));
  // Kurban Bayramı 2028 days are never eligible work days, and at least one lands on a weekday.
  const kurban = calendar({ ...base, start: '2028-05-01', end: '2028-05-12' }, term);
  const days = ['2028-05-04', '2028-05-05', '2028-05-06', '2028-05-07', '2028-05-08'];
  for (const day of days) assert.ok(!kurban.eligible.includes(day), day + ' should not be eligible');
  assert.ok(days.some(day => kurban.holidays.includes(day)), 'expected a Kurban holiday weekday');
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
