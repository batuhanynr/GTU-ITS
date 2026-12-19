import test from 'node:test';
import assert from 'node:assert/strict';
import { petitionBuffer } from '../src/portal/petition.js';

test('builds a valid .docx petition for a 30-day term-time internship (#125)', async () => {
  const buffer = await petitionBuffer({
    name: 'Ayşe Yılmaz',
    number: '210104001',
    department: 'Bilgisayar Mühendisliği',
    company: 'Antsis Elektronik',
    order: 'STAJ1',
    termName: '2026-2027 Güz',
    start: '2026-10-05',
    end: '2026-12-18',
    days: 30,
  });
  assert.ok(Buffer.isBuffer(buffer));
  assert.ok(buffer.length > 500);
  assert.equal(buffer.subarray(0, 2).toString(), 'PK'); // a .docx is a zip archive
});
