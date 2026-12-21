import test from 'node:test';
import assert from 'node:assert/strict';
import { reviewJournal } from '../src/portal/report.js';

test('journal distinguishes missing, printed and unreadable signatures', () => {
  const dates = ['2026-10-01', '2026-10-02', '2026-10-05'];
  const text = 'Çalışma günü 1\nFirma imza: Var\nÇalışma günü 2\nİmza: Yok\nÇalışma günü 3\nİmza:';
  assert.deepEqual(reviewJournal(text, dates), {
    kind: 'report', actual: 3, expected: 3, invalidNumber: false, missing: [2], unknown: 1,
  });
  assert.equal(reviewJournal('Staj özeti', dates).unreadable, true);
  assert.equal(reviewJournal('Çalışma günü 1\nÇalışma günü 1', dates).invalidNumber, true);
});
