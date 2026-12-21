import test from 'node:test';
import assert from 'node:assert/strict';
import { reviewJournal } from '../src/portal/report.js';

test('journal distinguishes missing, printed and unreadable signatures', () => {
  const dates = ['2026-10-01', '2026-10-02', '2026-10-05'];
  const text = 'Çalışma günü 1\nFirma imza: Var\nÇalışma günü 2\nİmza: Yok\nÇalışma günü 3\nİmza:';
  assert.deepEqual(reviewJournal(text, dates), {
    kind: 'report', actual: 3, expected: 3, invalidNumber: false, missing: [2], unknown: 1,
    dates: { conflicts: [], outsidePlan: [], repeated: [], unreadable: 3 },
  });
  assert.equal(reviewJournal('Staj özeti', dates).unreadable, true);
  assert.equal(reviewJournal('Çalışma günü 1\nÇalışma günü 1', dates).invalidNumber, true);
});

test('journal dates are checked independently of the number of headings', () => {
  const text = ['16.11.2026', '2026-11-17', '17/11/2026', '31.11.2026', '12.12.2026']
    .map((date, i) => `Çalışma günü ${i + 1}\nTarih: ${date}\nŞirket imzası: ${i === 2 ? 'Yok' : 'Var'}`).join('\n');
  const review = reviewJournal(text, ['2026-11-17'], ['2026-11-16']);
  assert.deepEqual(review.dates, {
    conflicts: ['2026-11-16'], outsidePlan: ['2026-12-12'], repeated: ['2026-11-17'], unreadable: 1,
  });
  assert.deepEqual(review.missing, [3]);
});
